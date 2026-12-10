import { useMemo, useState } from 'react';
import { BarChart3, Download, Printer } from 'lucide-react';
import { formatBDT, formatDateDDMMYYYY, isDateOverdue, t, todayISO } from '../lib/i18n';
import type {
  AccountWallet,
  AppLanguage,
  BusinessProfile,
  CourierShipment,
  LedgerEntry,
  ManufacturingBatch,
  Product,
  SaleMemo,
  StockReceive,
} from '../types/business';

interface ReportsViewProps {
  lang: AppLanguage;
  business: BusinessProfile;
  accounts: AccountWallet[];
  products: Product[];
  sales: SaleMemo[];
  receives: StockReceive[];
  ledgerEntries: LedgerEntry[];
  couriers: CourierShipment[];
  batches: ManufacturingBatch[];
}

type PeriodType = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all';

export function ReportsView({
  lang,
  business,
  accounts,
  products,
  sales,
  receives,
  ledgerEntries,
  couriers,
  batches,
}: ReportsViewProps) {
  const [period, setPeriod] = useState<PeriodType>('monthly');
  const today = todayISO();

  const inRange = (dateStr: string): boolean => {
    if (!dateStr) return false;
    if (period === 'all') return true;
    if (period === 'daily') return dateStr === today;
    if (period === 'monthly') return dateStr.startsWith(today.slice(0, 7));
    if (period === 'yearly') return dateStr.startsWith(today.slice(0, 4));
    // weekly: last 7 days
    const d = new Date(today);
    d.setDate(d.getDate() - 6);
    const minIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return dateStr >= minIso && dateStr <= today;
  };

  const report = useMemo(() => {
    const pSales = sales.filter((s) => !s.isReturned && s.paymentStatus !== 'returned' && inRange(s.saleDate));
    const pReceives = receives.filter((r) => inRange(r.receivedDate));
    const pLedger = ledgerEntries.filter((l) => inRange(l.entryDate));
    const pCouriers = couriers.filter((c) => inRange(c.bookingDate));
    const pBatches = batches.filter((b) => inRange(b.productionDate));

    const totalSales = pSales.reduce((s, x) => s + x.totalAmount, 0);
    const totalCogs = pSales.reduce((s, x) => s + (x.cogsTotal || 0), 0);
    const grossProfit = totalSales - totalCogs;

    const totalIncome = pLedger.filter((l) => l.type === 'income').reduce((s, x) => s + x.amount, 0);
    const totalExpenses = pLedger.filter((l) => l.type === 'expense').reduce((s, x) => s + x.amount, 0);
    const netCashflow = totalIncome - totalExpenses;

    const totalPurchases = pReceives.reduce((s, r) => s + r.totalCost, 0);

    const receivables = sales
      .filter((s) => !s.isReturned && s.dueAmount > 0)
      .reduce((s, x) => s + x.dueAmount, 0);
    const overdueReceivables = sales
      .filter((s) => !s.isReturned && isDateOverdue(s.dueDate, s.dueAmount))
      .reduce((s, x) => s + x.dueAmount, 0);
    const payables = receives.reduce((s, r) => s + r.dueAmount, 0);

    const courierCodPending = pCouriers
      .filter((c) => !c.isSettled && c.status !== 'RETURNED' && c.status !== 'FAILED')
      .reduce((s, c) => s + Math.max(0, c.expectedSettlement), 0);
    const courierSettled = pCouriers.reduce((s, c) => s + c.actualReceived, 0);
    const courierFees = pCouriers.reduce((s, c) => s + c.deliveryCharge + c.codCharge, 0);

    const mfgTotalCost = pBatches.reduce((s, b) => s + b.totalCost, 0);
    const mfgEstValue = pBatches.reduce((s, b) => s + b.estimatedSaleValue, 0);

    const stockCostValue = products.reduce((s, p) => s + Math.max(0, p.stockQty) * p.purchasePrice, 0);
    const stockRetailValue = products.reduce((s, p) => s + Math.max(0, p.stockQty) * p.salePrice, 0);

    const productMargins = [...products]
      .map((p) => ({
        id: p.id,
        name: p.name,
        unitProfit: p.salePrice - p.purchasePrice,
        marginPct: p.salePrice > 0 ? ((p.salePrice - p.purchasePrice) / p.salePrice) * 100 : 0,
        stockValue: p.stockQty * p.purchasePrice,
      }))
      .sort((a, b) => b.unitProfit - a.unitProfit)
      .slice(0, 8);

    const expenseByCat = new Map<string, number>();
    for (const l of pLedger.filter((x) => x.type === 'expense')) {
      expenseByCat.set(l.category, (expenseByCat.get(l.category) || 0) + l.amount);
    }

    return {
      totalSales,
      totalCogs,
      grossProfit,
      totalIncome,
      totalExpenses,
      netCashflow,
      totalPurchases,
      receivables,
      overdueReceivables,
      payables,
      courierCodPending,
      courierSettled,
      courierFees,
      mfgTotalCost,
      mfgEstValue,
      stockCostValue,
      stockRetailValue,
      productMargins,
      expenseByCat: Array.from(expenseByCat.entries()).sort((a, b) => b[1] - a[1]),
      salesCount: pSales.length,
      receiveCount: pReceives.length,
    };
  }, [batches, couriers, ledgerEntries, period, products, receives, sales, today]);

  const handleExportCSV = () => {
    const rows: string[][] = [
      ['Smart Hisab Report', business.shopName, `Period: ${period}`, `Generated: ${formatDateDDMMYYYY(today)}`],
      [],
      ['Metric', 'Amount (BDT)'],
      ['Total Sales', String(report.totalSales)],
      ['Cost of Goods Sold (COGS)', String(report.totalCogs)],
      ['Gross Profit', String(report.grossProfit)],
      ['Total Cash Income', String(report.totalIncome)],
      ['Total Cash Expenses', String(report.totalExpenses)],
      ['Net Cash Flow', String(report.netCashflow)],
      ['Total Purchases', String(report.totalPurchases)],
      ['Customer Receivables', String(report.receivables)],
      ['Overdue Receivables', String(report.overdueReceivables)],
      ['Supplier Payables', String(report.payables)],
      ['Courier Pending COD', String(report.courierCodPending)],
      ['Courier Settled', String(report.courierSettled)],
      ['Courier Charges', String(report.courierFees)],
      ['Inventory Cost Value', String(report.stockCostValue)],
      ['Manufacturing Total Cost', String(report.mfgTotalCost)],
      [],
      ['Wallet Balances', 'Balance (BDT)'],
      ...accounts.map((a) => [a.name, String(a.balance)]),
      [],
      ['Date (DD-MM-YYYY)', 'Type', 'Category', 'Title', 'Method', 'Amount (BDT)'],
      ...ledgerEntries
        .filter((l) => inRange(l.entryDate))
        .map((l) => [
          formatDateDDMMYYYY(l.entryDate),
          l.type,
          l.category,
          l.title,
          l.method,
          String(l.amount),
        ]),
    ];

    const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-hisab-report-${period}-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['daily', t(lang, 'আজকের', 'Daily')],
            ['weekly', t(lang, 'সাপ্তাহিক (৭ দিন)', 'Weekly')],
            ['monthly', t(lang, 'মাসিক', 'Monthly')],
            ['yearly', t(lang, 'বার্ষিক', 'Yearly')],
            ['all', t(lang, 'সর্বমোট', 'All Time')],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                period === key ? 'bg-cyan-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t(lang, 'Excel / CSV ডাউনলোড', 'Export Excel (CSV)')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t(lang, 'PDF প্রিন্ট', 'Export PDF')}</span>
          </button>
        </div>
      </div>

      <div id="printable-report-root" className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-cyan-700" />
              <span>{business.shopName} — {t(lang, 'আর্থিক ও ব্যবসায়িক রিপোর্ট', 'Financial & Business Report')}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(lang, 'সময়কাল:', 'Period:')} {period.toUpperCase()} · {t(lang, 'তারিখ:', 'Date:')} {formatDateDDMMYYYY(today)}
            </p>
          </div>
        </div>

        {/* P&L and Cash Flow */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5 text-sm">
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-2">
              {t(lang, 'লাভ ও ক্ষতি বিবরণী (Profit & Loss)', 'Profit & Loss Statement')}
            </h3>
            <div className="flex justify-between">
              <span className="text-slate-600">{t(lang, 'মোট বিক্রয় (Sales)', 'Total Sales')}</span>
              <span className="font-mono font-semibold">{formatBDT(report.totalSales, lang)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">{t(lang, 'বিক্রিত পণ্যের ক্রয়মূল্য (COGS)', 'Cost of Goods Sold')}</span>
              <span className="font-mono text-red-700">-{formatBDT(report.totalCogs, lang)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2 font-bold">
              <span>{t(lang, 'মোট গ্রস প্রফিট', 'Gross Profit')}</span>
              <span className={`font-mono ${report.grossProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {formatBDT(report.grossProfit, lang)}
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5 text-sm">
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-2">
              {t(lang, 'ক্যাশ ফ্লো বিবরণী (Cash Flow)', 'Cash Flow Summary')}
            </h3>
            <div className="flex justify-between">
              <span className="text-slate-600">{t(lang, 'নগদ আয় (Cash Inflow)', 'Total Cash In')}</span>
              <span className="font-mono text-emerald-700 font-semibold">+{formatBDT(report.totalIncome, lang)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">{t(lang, 'নগদ ব্যয় (Cash Outflow)', 'Total Cash Out')}</span>
              <span className="font-mono text-red-700">-{formatBDT(report.totalExpenses, lang)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2 font-bold">
              <span>{t(lang, 'নিট ক্যাশ ফ্লো', 'Net Cash Flow')}</span>
              <span className={`font-mono ${report.netCashflow >= 0 ? 'text-cyan-800' : 'text-red-700'}`}>
                {formatBDT(report.netCashflow, lang)}
              </span>
            </div>
          </div>
        </div>

        {/* Receivables, Payables, Courier, Inventory, Manufacturing */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 text-xs">
            <h4 className="font-bold text-sm text-slate-900 mb-2">{t(lang, 'বাকি ও দেনা', 'Receivables & Payables')}</h4>
            <div className="flex justify-between"><span>{t(lang, 'গ্রাহক পাওনা', 'Receivables')}</span><strong className="font-mono text-amber-700">{formatBDT(report.receivables, lang)}</strong></div>
            <div className="flex justify-between"><span>{t(lang, 'মেয়াদ উত্তীর্ণ', 'Overdue')}</span><strong className="font-mono text-red-700">{formatBDT(report.overdueReceivables, lang)}</strong></div>
            <div className="flex justify-between"><span>{t(lang, 'সাপ্লায়ার দেনা', 'Supplier Payables')}</span><strong className="font-mono text-slate-900">{formatBDT(report.payables, lang)}</strong></div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 text-xs">
            <h4 className="font-bold text-sm text-slate-900 mb-2">{t(lang, 'কুরিয়ার ও স্টক', 'Courier & Stock')}</h4>
            <div className="flex justify-between"><span>{t(lang, 'কুরিয়ার COD বাকি', 'Pending COD')}</span><strong className="font-mono text-cyan-800">{formatBDT(report.courierCodPending, lang)}</strong></div>
            <div className="flex justify-between"><span>{t(lang, 'কুরিয়ার প্রাপ্তি', 'Settled COD')}</span><strong className="font-mono text-emerald-700">{formatBDT(report.courierSettled, lang)}</strong></div>
            <div className="flex justify-between"><span>{t(lang, 'স্টক মূল্য (ক্রয়)', 'Stock Value')}</span><strong className="font-mono text-slate-900">{formatBDT(report.stockCostValue, lang)}</strong></div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 text-xs">
            <h4 className="font-bold text-sm text-slate-900 mb-2">{t(lang, 'ক্রয় ও উৎপাদন', 'Purchases & Production')}</h4>
            <div className="flex justify-between"><span>{t(lang, 'মোট স্টক ক্রয়', 'Total Purchases')}</span><strong className="font-mono">{formatBDT(report.totalPurchases, lang)}</strong></div>
            <div className="flex justify-between"><span>{t(lang, 'উৎপাদন ব্যয়', 'Mfg Cost')}</span><strong className="font-mono">{formatBDT(report.mfgTotalCost, lang)}</strong></div>
            <div className="flex justify-between"><span>{t(lang, 'উৎপাদন মূল্য', 'Mfg Value')}</span><strong className="font-mono text-emerald-700">{formatBDT(report.mfgEstValue, lang)}</strong></div>
          </div>
        </div>

        {/* Product Profitability & Expense Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h4 className="text-sm font-bold text-slate-900 mb-3">
              {t(lang, 'শীর্ষ লাভজনক পণ্য (Product Profitability)', 'Product Profitability')}
            </h4>
            {report.productMargins.length === 0 ? (
              <p className="text-xs text-slate-500">{t(lang, 'কোনো পণ্য নেই।', 'No products.')}</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {report.productMargins.map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 truncate">{p.name}</span>
                    <span className="font-mono text-emerald-700 font-semibold shrink-0">
                      +{formatBDT(p.unitProfit, lang)} ({p.marginPct.toFixed(1)}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h4 className="text-sm font-bold text-slate-900 mb-3">
              {t(lang, 'খাতভিত্তিক ব্যয় বিশ্লেষণ', 'Expense Breakdown by Category')}
            </h4>
            {report.expenseByCat.length === 0 ? (
              <p className="text-xs text-slate-500">{t(lang, 'এই সময়ে কোনো ব্যয় নেই।', 'No expenses in this period.')}</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {report.expenseByCat.map(([cat, amt]) => (
                  <div key={cat} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 truncate">{cat}</span>
                    <span className="font-mono text-red-700 font-semibold shrink-0">
                      {formatBDT(amt, lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
