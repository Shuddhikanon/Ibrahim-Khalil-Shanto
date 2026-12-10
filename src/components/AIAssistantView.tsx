import React, { useState } from 'react';
import { Check, FileImage, Loader2, Sparkles, TrendingUp } from 'lucide-react';
import {
  createLedgerEntry,
  resolveAccountByMethodOrId,
  type ActorContext,
} from '../lib/accountingService';
import { getAuthHeaders } from '../lib/firebase';
import { formatBDT, nowTimeHHMM, t, todayISO } from '../lib/i18n';
import {
  DIRECT_METHOD_LABELS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type AccountWallet,
  type AppLanguage,
  type CourierShipment,
  type DirectPaymentMethod,
  type LedgerEntry,
  type LedgerType,
  type Product,
  type SaleMemo,
} from '../types/business';

interface AIAssistantViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  accounts: AccountWallet[];
  products: Product[];
  sales: SaleMemo[];
  ledgerEntries: LedgerEntry[];
  couriers: CourierShipment[];
}

interface ParsedDraft {
  type: LedgerType;
  amount: number;
  category: string;
  accountName: string;
  entryDate: string;
  description: string;
  note: string;
}

interface AIInsights {
  monthlyOverview: string;
  dueCustomerSummary: string;
  expenseAnalysis: string;
  profitabilityInsights: string;
  recommendations: string[];
}

export function AIAssistantView({
  uid,
  lang,
  actor,
  accounts,
  products,
  sales,
  ledgerEntries,
  couriers,
}: AIAssistantViewProps) {
  const [naturalText, setNaturalText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [draft, setDraft] = useState<ParsedDraft | null>(null);
  const [draftMethod, setDraftMethod] = useState<DirectPaymentMethod>('cash');
  const [draftAccountId, setDraftAccountId] = useState(accounts[0]?.id || '');
  const [savingDraft, setSavingDraft] = useState(false);

  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insights, setInsights] = useState<AIInsights | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const matchWalletFromName = (hint: string) => {
    const lower = (hint || '').toLowerCase();
    let method: DirectPaymentMethod = 'cash';
    if (lower.includes('bkash') || lower.includes('বিকাশ')) method = 'bkash';
    else if (lower.includes('nagad') || lower.includes('নগদ')) method = 'nagad';
    else if (lower.includes('rocket') || lower.includes('রকেট')) method = 'rocket';
    else if (lower.includes('bank') || lower.includes('ব্যাংক')) method = 'bank';
    setDraftMethod(method);
    const acc = resolveAccountByMethodOrId(accounts, method);
    if (acc) setDraftAccountId(acc.id);
  };

  const handleParseNatural = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!naturalText.trim()) return;
    setParsing(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/ai/parse-transaction', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text: naturalText,
          lang,
          categories: [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES],
          accounts: accounts.map((a) => a.name),
          today: todayISO(),
        }),
      });
      const json = (await res.json()) as { draft?: ParsedDraft; error?: string };
      if (!res.ok || !json.draft) {
        throw new Error(json.error || 'Failed to parse transaction');
      }
      setDraft({
        type: json.draft.type === 'income' ? 'income' : 'expense',
        amount: Number(json.draft.amount) || 0,
        category: json.draft.category || EXPENSE_CATEGORIES[0],
        accountName: json.draft.accountName || 'Cash',
        entryDate: json.draft.entryDate || todayISO(),
        description: json.draft.description || naturalText.slice(0, 80),
        note: json.draft.note || '',
      });
      matchWalletFromName(json.draft.accountName || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI parsing failed');
    } finally {
      setParsing(false);
    }
  };

  const handleReceiptOCR = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const comma = result.indexOf(',');
          resolve(comma >= 0 ? result.slice(comma + 1) : result);
        };
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });

      const headers = await getAuthHeaders();
      const res = await fetch('/api/ai/receipt-ocr', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type || 'image/jpeg',
          lang,
          today: todayISO(),
        }),
      });
      const json = (await res.json()) as {
        draft?: {
          type?: string;
          merchant?: string;
          amount?: number;
          category?: string;
          entryDate?: string;
          description?: string;
          itemsSummary?: string;
        };
        error?: string;
      };
      if (!res.ok || !json.draft) {
        throw new Error(json.error || 'Receipt OCR failed');
      }
      setDraft({
        type: json.draft.type === 'income' ? 'income' : 'expense',
        amount: Number(json.draft.amount) || 0,
        category: json.draft.category || EXPENSE_CATEGORIES[0],
        accountName: 'Cash',
        entryDate: json.draft.entryDate || todayISO(),
        description: `${json.draft.merchant ? json.draft.merchant + ' — ' : ''}${json.draft.description || 'Receipt'}`,
        note: json.draft.itemsSummary || '',
      });
      matchWalletFromName('cash');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Receipt OCR failed');
    } finally {
      setOcrLoading(false);
      e.target.value = '';
    }
  };

  const handleConfirmSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !(draft.amount > 0)) return;
    setSavingDraft(true);
    setErrorMsg('');
    try {
      await createLedgerEntry(
        uid,
        accounts,
        {
          type: draft.type,
          category: draft.category,
          title: draft.description,
          amount: draft.amount,
          method: draftMethod,
          accountId: draftAccountId || undefined,
          entryDate: draft.entryDate || todayISO(),
          entryTime: nowTimeHHMM(),
          referenceNo: 'AI-ENTRY',
          receiptRef: '',
          note: draft.note,
        },
        actor,
      );
      setDraft(null);
      setNaturalText('');
      setSuccessMsg(t(lang, 'নিশ্চিতকৃত এন্ট্রি হিসাব খাতায় সংরক্ষিত হয়েছে।', 'Confirmed entry saved to ledger.'));
    } finally {
      setSavingDraft(false);
    }
  };

  const handleGenerateInsights = async () => {
    setInsightsLoading(true);
    setErrorMsg('');
    try {
      const thisMonth = todayISO().slice(0, 7);
      const monthlyIncome = ledgerEntries
        .filter((l) => l.type === 'income' && l.entryDate.startsWith(thisMonth))
        .reduce((s, l) => s + l.amount, 0);
      const monthlyExpense = ledgerEntries
        .filter((l) => l.type === 'expense' && l.entryDate.startsWith(thisMonth))
        .reduce((s, l) => s + l.amount, 0);

      const dueCustomers = sales
        .filter((s) => !s.isReturned && s.dueAmount > 0)
        .slice(0, 15)
        .map((s) => ({
          customer: s.customerName,
          memo: s.memoNo,
          dueAmount: s.dueAmount,
          dueDate: s.dueDate || '',
        }));

      const expenseByCategory: Record<string, number> = {};
      for (const l of ledgerEntries.filter((x) => x.type === 'expense')) {
        expenseByCategory[l.category] = (expenseByCategory[l.category] || 0) + l.amount;
      }

      const topProducts = products.slice(0, 15).map((p) => ({
        name: p.name,
        cost: p.purchasePrice,
        retail: p.salePrice,
        stock: p.stockQty,
      }));

      const pendingCod = couriers
        .filter((c) => !c.isSettled && c.status !== 'RETURNED')
        .reduce((s, c) => s + c.expectedSettlement, 0);

      const headers = await getAuthHeaders();
      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          lang,
          summaryData: {
            month: thisMonth,
            monthlyIncome,
            monthlyExpense,
            netCashflow: monthlyIncome - monthlyExpense,
            totalReceivables: dueCustomers.reduce((s, d) => s + d.dueAmount, 0),
            dueCustomers,
            expenseByCategory,
            topProducts,
            pendingCourierCodReceivable: pendingCod,
            walletTotal: accounts.reduce((s, a) => s + a.balance, 0),
          },
        }),
      });
      const json = (await res.json()) as { insights?: AIInsights; error?: string };
      if (!res.ok || !json.insights) {
        throw new Error(json.error || 'Could not generate insights');
      }
      setInsights(json.insights);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI Insights failed');
    } finally {
      setInsightsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-sm px-4 py-3 rounded-xl">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm px-4 py-3 rounded-xl">
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Natural Language & Receipt OCR */}
        <div className="lg:col-span-6 space-y-4">
          <form onSubmit={handleParseNatural} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-700" />
              <span>{t(lang, 'সহজ ভাষায় হিসাব এন্ট্রি (AI)', 'Natural Language Entry')}</span>
            </h3>
            <p className="text-xs text-slate-500">
              {t(
                lang,
                'উদাহরণ: "আজ দোকান ভাড়া ১২০০০ টাকা ব্যাংক থেকে পরিশোধ" অথবা "বিকাশে ২৫০০ টাকা বাকি আদায়"। সেভ করার আগে আপনি যাচাই করতে পারবেন।',
                'Example: "Paid 12000 BDT shop rent from Bank today". You review & confirm before saving.',
              )}
            </p>
            <textarea
              rows={3}
              value={naturalText}
              onChange={(e) => setNaturalText(e.target.value)}
              placeholder={t(lang, 'এখানে বাংলা বা ইংরেজিতে লিখুন...', 'Type transaction details...')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-cyan-700"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={parsing || !naturalText.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 disabled:opacity-50 cursor-pointer"
              >
                {parsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{t(lang, 'বিশ্লেষণ করুন', 'Parse Entry')}</span>
              </button>

              <label className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 bg-white text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer">
                {ocrLoading ? <Loader2 className="w-4 h-4 animate-spin text-cyan-700" /> : <FileImage className="w-4 h-4 text-cyan-700" />}
                <span>{t(lang, 'রিসিট / মেমো ছবি স্ক্যান (OCR)', 'Scan Receipt Image (OCR)')}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleReceiptOCR} className="hidden" />
              </label>
            </div>
          </form>

          {/* Editable Confirmation Card */}
          {draft && (
            <form onSubmit={handleConfirmSaveDraft} className="bg-emerald-50/50 border border-emerald-300 rounded-xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-emerald-900">
                  {t(lang, 'যাচাই ও নিশ্চিত করুন (Confirm Before Saving)', 'Review & Confirm Draft')}
                </h4>
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  {t(lang, 'বাতিল', 'Discard')}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <select
                  value={draft.type}
                  onChange={(e) => setDraft({ ...draft, type: e.target.value as LedgerType })}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="expense">{t(lang, 'ব্যয় (Expense)', 'Expense')}</option>
                  <option value="income">{t(lang, 'আয় (Income)', 'Income')}</option>
                </select>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={draft.amount}
                  onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) || 0 })}
                  className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <input
                type="text"
                required
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                  className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <select
                  value={draftMethod}
                  onChange={(e) => {
                    const m = e.target.value as DirectPaymentMethod;
                    setDraftMethod(m);
                    const acc = resolveAccountByMethodOrId(accounts, m);
                    if (acc) setDraftAccountId(acc.id);
                  }}
                  className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {(Object.keys(DIRECT_METHOD_LABELS) as DirectPaymentMethod[]).map((m) => (
                    <option key={m} value={m}>{DIRECT_METHOD_LABELS[m][lang]}</option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={draft.entryDate}
                  onChange={(e) => setDraft({ ...draft, entryDate: e.target.value })}
                  className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <select
                value={draftAccountId}
                onChange={(e) => setDraftAccountId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({formatBDT(a.balance, lang)})</option>
                ))}
              </select>

              <button
                type="submit"
                disabled={savingDraft}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{t(lang, 'নিশ্চিত করে হিসাব খাতায় সেভ করুন', 'Confirm & Save to Ledger')}</span>
              </button>
            </form>
          )}
        </div>

        {/* AI Financial Insights */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
              <span>{t(lang, 'স্মার্ট আর্থিক বিশ্লেষণ (AI Insights)', 'AI Business Financial Advisor')}</span>
            </h3>
            <button
              type="button"
              onClick={() => void handleGenerateInsights()}
              disabled={insightsLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 disabled:opacity-50 cursor-pointer"
            >
              {insightsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{t(lang, 'রিপোর্ট বিশ্লেষণ', 'Analyze My Data')}</span>
            </button>
          </div>

          {!insights ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              {t(
                lang,
                'মাসিক আয়-ব্যয়, বাকি কাস্টমার ঝুঁকি, খরচ কমানোর উপায় ও পণ্যের লাভজনকতা বিশ্লেষণ দেখতে উপরের বাটনে ক্লিক করুন।',
                'Click "Analyze My Data" for monthly overview, due customer risk summary, expense analysis, and profitability insights.',
              )}
            </p>
          ) : (
            <div className="space-y-3 text-sm">
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-xs font-bold text-cyan-800 mb-1">{t(lang, 'মাসিক আর্থিক সারসংক্ষেপ', 'Monthly Financial Overview')}</p>
                <p className="text-slate-700 text-xs leading-relaxed">{insights.monthlyOverview}</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-xs font-bold text-amber-800 mb-1">{t(lang, 'বাকি গ্রাহক বিশ্লেষণ', 'Due Customer Summary')}</p>
                <p className="text-slate-700 text-xs leading-relaxed">{insights.dueCustomerSummary}</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-xs font-bold text-red-800 mb-1">{t(lang, 'ব্যয় বিশ্লেষণ', 'Expense Analysis')}</p>
                <p className="text-slate-700 text-xs leading-relaxed">{insights.expenseAnalysis}</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-xs font-bold text-emerald-800 mb-1">{t(lang, 'পণ্যের লাভজনকতা', 'Product Profitability')}</p>
                <p className="text-slate-700 text-xs leading-relaxed">{insights.profitabilityInsights}</p>
              </div>
              {insights.recommendations?.length > 0 && (
                <div className="bg-cyan-50/60 border border-cyan-200 rounded-lg p-3">
                  <p className="text-xs font-bold text-cyan-900 mb-1.5">{t(lang, 'করণীয় পরামর্শ', 'Recommendations')}</p>
                  <ul className="list-disc list-inside space-y-1 text-xs text-slate-700">
                    {insights.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
