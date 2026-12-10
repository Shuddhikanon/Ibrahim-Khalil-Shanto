import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface FirebaseConfig {
  apiKey: string;
  projectId: string;
}

function loadFirebaseConfig(): FirebaseConfig {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf-8');
  return JSON.parse(raw) as FirebaseConfig;
}

const firebaseConfig = loadFirebaseConfig();

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    emailVerified: boolean;
  };
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );

    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Session expired or invalid token.' });
      return;
    }

    const data = (await verifyRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) {
      res.status(401).json({ error: 'Unauthorized user account.' });
      return;
    }

    req.authUser = {
      uid: user.localId,
      email: user.email || '',
      emailVerified: Boolean(user.emailVerified),
    };
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(502).json({ error: 'Unable to verify authentication session.' });
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractErrorStatus(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 503, message: msg };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return { status: 429, message: 'AI quota reached. Please try again later or check Settings > Secrets.' };
  }
  if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'Please verify GEMINI_API_KEY in Settings > Secrets.' };
  }
  return { status: 500, message: msg || 'AI request failed.' };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, app: 'Smart Hisab' });
  });

  app.post(
    '/api/ai/parse-transaction',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const body = req.body as {
          text?: string;
          lang?: string;
          categories?: string[];
          accounts?: string[];
          today?: string;
        };
        const text = typeof body.text === 'string' ? body.text.trim() : '';
        if (!text || text.length > 1000) {
          res.status(400).json({ error: 'Please provide valid transaction text (1-1000 chars).' });
          return;
        }

        const ai = getGeminiClient();
        const langLabel = body.lang === 'en' ? 'English' : 'Bengali';
        const categoriesHint = Array.isArray(body.categories) ? body.categories.slice(0, 20).join(', ') : '';
        const accountsHint = Array.isArray(body.accounts) ? body.accounts.slice(0, 15).join(', ') : '';

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Parse this business/personal accounting note into a structured transaction for Smart Hisab (Bangladesh BDT ৳).
Today's date (YYYY-MM-DD): ${body.today || new Date().toISOString().slice(0, 10)}
Available categories: ${categoriesHint || 'পণ্য বিক্রয়, দোকান ভাড়া, পরিবহন ও কুরিয়ার, কর্মচারী বেতন, অন্যান্য ব্যয়, অন্যান্য আয়'}
Available accounts: ${accountsHint || 'Cash, bKash, Nagad, Rocket, Bank'}
Respond in ${langLabel} for description and explanation.
User input: "${text}"`,
          config: {
            systemInstruction:
              'You are a careful Bangladeshi accounting assistant. Extract accurate BDT amounts, transaction type (income or expense), matching category, wallet/account name, YYYY-MM-DD date, and concise description. Never invent unsupported numbers.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, description: 'Must be "income" or "expense".' },
                amount: { type: Type.NUMBER, description: 'Numeric BDT amount > 0.' },
                category: { type: Type.STRING, description: 'Best matching category name.' },
                accountName: { type: Type.STRING, description: 'Best matching wallet/account name.' },
                entryDate: { type: Type.STRING, description: 'Date in YYYY-MM-DD format.' },
                description: { type: Type.STRING, description: 'Concise transaction title.' },
                note: { type: Type.STRING, description: 'Any extra context or party name.' },
              },
              required: ['type', 'amount', 'category', 'accountName', 'entryDate', 'description', 'note'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        res.json({ draft: parsed });
      } catch (err) {
        const { status, message } = extractErrorStatus(err);
        res.status(status).json({ error: message });
      }
    },
  );

  app.post(
    '/api/ai/receipt-ocr',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const body = req.body as {
          imageBase64?: string;
          mimeType?: string;
          lang?: string;
          today?: string;
        };

        const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
        const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
        if (!allowedMimes.includes(mimeType)) {
          res.status(400).json({ error: 'Only JPEG, PNG, or WebP receipt images are supported.' });
          return;
        }

        const base64Data = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
        if (!base64Data || base64Data.length > 8_000_000) {
          res.status(400).json({ error: 'Receipt image payload is missing or too large.' });
          return;
        }

        const ai = getGeminiClient();
        const langLabel = body.lang === 'en' ? 'English' : 'Bengali';

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
              {
                text: `Extract receipt / cash memo accounting data from this image. Default date if unclear: ${
                  body.today || new Date().toISOString().slice(0, 10)
                }. Write merchant, description, and items summary in ${langLabel}.`,
              },
            ],
          },
          config: {
            systemInstruction:
              'You are a receipt OCR accountant for Bangladesh businesses. Extract total amount in BDT, merchant/shop name, date (YYYY-MM-DD), expense/income type, category, and itemized summary.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, description: '"expense" or "income"' },
                merchant: { type: Type.STRING },
                amount: { type: Type.NUMBER },
                category: { type: Type.STRING },
                entryDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
                description: { type: Type.STRING },
                itemsSummary: { type: Type.STRING },
              },
              required: ['type', 'merchant', 'amount', 'category', 'entryDate', 'description', 'itemsSummary'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        res.json({ draft: parsed });
      } catch (err) {
        const { status, message } = extractErrorStatus(err);
        res.status(status).json({ error: message });
      }
    },
  );

  app.post(
    '/api/ai/insights',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const body = req.body as {
          lang?: string;
          summaryData?: Record<string, unknown>;
        };
        if (!body.summaryData || typeof body.summaryData !== 'object') {
          res.status(400).json({ error: 'Financial summary data is required.' });
          return;
        }

        const ai = getGeminiClient();
        const langLabel = body.lang === 'en' ? 'English' : 'Bengali';

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Analyze these real business accounting figures (all currency in BDT ৳) and respond strictly in ${langLabel}:
${JSON.stringify(body.summaryData).slice(0, 12000)}`,
          config: {
            systemInstruction:
              'You are a practical business financial advisor for Smart Hisab. Provide clear, concrete analysis grounded strictly in the provided figures: monthly financial overview, due customer risk summary, expense optimization, and product profitability insights.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                monthlyOverview: { type: Type.STRING },
                dueCustomerSummary: { type: Type.STRING },
                expenseAnalysis: { type: Type.STRING },
                profitabilityInsights: { type: Type.STRING },
                recommendations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'monthlyOverview',
                'dueCustomerSummary',
                'expenseAnalysis',
                'profitabilityInsights',
                'recommendations',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        res.json({ insights: parsed });
      } catch (err) {
        const { status, message } = extractErrorStatus(err);
        res.status(status).json({ error: message });
      }
    },
  );

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Hisab server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
