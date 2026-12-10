import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  Landmark,
  Printer,
  ShoppingCart,
  Smartphone,
  Truck,
  Wallet,
} from 'lucide-react';
import { formatBDT, formatDateDDMMYYYY, formatQty, isDateOverdue, t, todayISO } from '../lib/i18n';
import {
  DIRECT_METHOD_LABELS,
  type AccountWallet,
  type AppLanguage,
  type BusinessProfile,
  type CourierShipment,
  type LedgerEntry,
  type NavSection,
  type Product,
  type SaleMemo,
  type StockReceive,
} from '../types/business';

interface DashboardViewProps {
  lang: AppLanguage;
  business: BusinessProfile;
  accounts: AccountWallet[];
  products: Product[];
  sales: SaleMemo[];
  receives: StockReceive[];
  ledgerEntries: LedgerEntry[];
  couriers: CourierShipment[];
  onNavigate: (sec: NavSection) => void;
  onPrintSale: (sale: SaleMemo) => void;
}

export function DashboardView({
  lang,
  accounts,
  products,
  sales,
  receives,
  ledgerEntries,
  couriers,
  onNavigate,
  onPrintSale,
}: DashboardViewProps) {
  const today = todayISO();
  const currentMonth = today.slice(0, 7);
  const currentYear = today.slice(0, 4);

  const metrics = useMemo(() => {
    const validSales = sales.filter((s) => !s.isReturned && s.paymentStatus !== 'returned');
    const totalSales = validSales.reduce((a, s) => a + s.totalAmount, 0);
    const totalReceivables = validSales.reduce((a, s) => a + s.dueAmount, 0);
    const totalPayables = receives.reduce((a, r) => a + r.dueAmount, 0);
    const totalStockValue = products.reduce(
      (a, p) => a + Math.max(0, p.stockQty) * (p.purchasePrice || 0),
      0,
    );

    const totalIncome = ledgerEntries
      .filter((l) => l.type === 'income')
      .reduce((a, l) => a + l.amount, 0);
    const totalExpenses = ledgerEntries
      .filter((l) => l.type === 'expense')
      .reduce((a, l) => a + l.amount, 0);

    const cashBalance = accounts
      .filter((a) => a.accountType === 'cash')
      .reduce((s, a) => s + a.balance, 0);
    const bankBalance = accounts
      .filter((a) => a.accountType === 'bank')
      .reduce((s, a) => s + a.balance, 0);
    const mfsBalance = accounts
      .filter((a) => a.accountType === 'bkash' || a.accountType === 'nagad' || a.accountType === 'rocket')
      .reduce((s, a) => s + a.balance, 0);

    const courierCodReceivable = couriers
      .filter((c) => !c.isSettled && c.status !== 'RETURNED' && c.status !== 'FAILED')
      .reduce((s, c) => s + Math.max(0, c.expectedSettlement), 0);

    const computePL = (prefix: string) => {
      const inc = ledgerEntries
        .filter((l) => l.type === 'income' && l.entryDate.startsWith(prefix))
        .reduce((s, l) => s + l.amount, 0);
      const exp = ledgerEntries
        .filter((l) => l.type === 'expense' && l.entryDate.startsWith(prefix))
        .reduce((s, l) => s + l.amount, 0);
      return { inc, exp, net: inc - exp };
    };

    const dailyPL = computePL(today);
    const monthlyPL = computePL(currentMonth);
    const yearlyPL = computePL(currentYear);

    const overdueSales = validSales.filter(
      (s) => s.dueAmount > 0 && isDateOverdue(s.dueDate, s.dueAmount),
    );
    const dueSales = validSales.filter((s) => s.dueAmount > 0);
    const lowStock = products.filter((p) => p.stockQty <= p.reorderLevel);

    // 7-day bar chart
    const chartDays: { date: string; label: string; income: number; expense: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const inc = ledgerEntries
        .filter((l) => l.type === 'income' && l.entryDate === iso)
        .reduce((s, l) => s + l.amount, 0);
      const exp = ledgerEntries
        .filter((l) => l.type === 'expense' && l.entryDate === iso)
        .reduce((s, l) => s + l.amount, 0);
      chartDays.push({
        date: iso,
        label: iso.slice(8, 10) + '/' + iso.slice(5, 7),
        income: inc,
        expense: exp,
      });
    }
    const maxChartVal = Math.max(100, ...chartDays.map((c) => Math.max(c.income, c.expense)));

    return {
      totalSales,
      totalReceivables,
      totalPayables,
      totalStockValue,
      totalIncome,
      totalExpenses,
      cashBalance,
      bankBalance,
      mfsBalance,
      courierCodReceivable,
      dailyPL,
      monthlyPL,
      yearlyPL,
      overdueSales,
      dueSales,
      lowStock,
      chartDays,
      maxChartVal,
    };
  }, [accounts, couriers, currentMonth, currentYear, ledgerEntries, products, receives, sales, today]);

  return (
    <div className="space-y-6">
      {/* Row 1: Primary Business KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t(lang, 'মোট আয়', 'Total Income')}</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5">
            {formatBDT(metrics.totalIncome, lang)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t(lang, 'মোট ব্যয়', 'Total Expenses')}</span>
            <ArrowDownRight className="w-4 h-4 text-red-600" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-red-700 mt-1.5">
            {formatBDT(metrics.totalExpenses, lang)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t(lang, 'মোট বিক্রয়', 'Total Sales')}</span>
            <ShoppingCart className="w-4 h-4 text-cyan-700" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {formatBDT(metrics.totalSales, lang)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t(lang, 'মোট স্টক মূল্য', 'Stock Value')}</span>
            <Boxes className="w-4 h-4 text-cyan-700" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-cyan-800 mt-1.5">
            {formatBDT(metrics.totalStockValue, lang)}
          </p>
        </div>
      </div>

      {/* Row 2: Liquidity Wallets & Receivables/Payables */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('wallets')}
          className="bg-white border border-slate-200 hover:border-cyan-400 rounded-xl p-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Wallet className="w-3.5 h-3.5 text-cyan-700" />
            <span>{t(lang, 'নগদ ক্যাশ', 'Cash Balance')}</span>
          </div>
          <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatBDT(metrics.cashBalance, lang)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('wallets')}
          className="bg-white border border-slate-200 hover:border-cyan-400 rounded-xl p-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Landmark className="w-3.5 h-3.5 text-cyan-700" />
            <span>{t(lang, 'ব্যাংক ব্যালেন্স', 'Bank Balance')}</span>
          </div>
          <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatBDT(metrics.bankBalance, lang)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('wallets')}
          className="bg-white border border-slate-200 hover:border-cyan-400 rounded-xl p-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Smartphone className="w-3.5 h-3.5 text-cyan-700" />
            <span>{t(lang, 'বিকাশ / নগদ / রকেট', 'Mobile Banking')}</span>
          </div>
          <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatBDT(metrics.mfsBalance, lang)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sales')}
          className="bg-white border border-slate-200 hover:border-cyan-400 rounded-xl p-4 text-left cursor-pointer"
        >
          <p className="text-xs text-slate-500">{t(lang, 'গ্রাহক বাকি (পাওনা)', 'Receivables')}</p>
          <p className="text-base font-bold font-mono tabular-nums text-amber-700 mt-1">
            {formatBDT(metrics.totalReceivables, lang)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('payments')}
          className="bg-white border border-slate-200 hover:border-cyan-400 rounded-xl p-4 text-left cursor-pointer"
        >
          <p className="text-xs text-slate-500">{t(lang, 'সাপ্লায়ার দেনা', 'Payables')}</p>
          <p className="text-base font-bold font-mono tabular-nums text-red-700 mt-1">
            {formatBDT(metrics.totalPayables, lang)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('couriers')}
          className="bg-white border border-slate-200 hover:border-cyan-400 rounded-xl p-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Truck className="w-3.5 h-3.5 text-cyan-700" />
            <span>{t(lang, 'কুরিয়ার COD পাওনা', 'Courier COD')}</span>
          </div>
          <p className="text-base font-bold font-mono tabular-nums text-cyan-800 mt-1">
            {formatBDT(metrics.courierCodReceivable, lang)}
          </p>
        </button>
      </div>

      {/* Row 3: Daily, Monthly, Yearly Profit/Loss */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: t(lang, 'আজকের লাভ / ক্ষতি', 'Daily Profit / Loss'), data: metrics.dailyPL },
          { label: t(lang, 'চলতি মাসের লাভ / ক্ষতি', 'Monthly Profit / Loss'), data: metrics.monthlyPL },
          { label: t(lang, 'চলতি বছরের লাভ / ক্ষতি', 'Yearly Profit / Loss'), data: metrics.yearlyPL },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">{card.label}</p>
              <p
                className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                  card.data.net >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {card.data.net >= 0 ? '+' : ''}
                {formatBDT(card.data.net, lang)}
              </p>
            </div>
            <div className="text-right text-xs font-mono tabular-nums text-slate-500 space-y-0.5">
              <div className="text-emerald-700">+{formatBDT(card.data.inc, lang)}</div>
              <div className="text-red-600">-{formatBDT(card.data.exp, lang)}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Row 4: 7-day cashflow chart & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              {t(lang, 'গত ৭ দিনের আয় বনাম ব্যয়', 'Last 7 Days Income vs Expense')}
            </h3>
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                {t(lang, 'আয়', 'Income')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-cyan-700" />
                {t(lang, 'ব্যয়', 'Expense')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
            {metrics.chartDays.map((day) => {
              const incH = Math.round((day.income / metrics.maxChartVal) * 100);
              const expH = Math.round((day.expense / metrics.maxChartVal) * 100);
              return (
                <div key={day.date} className="flex flex-col items-center gap-2 h-full justify-end">
                  <div className="flex items-end gap-1 h-32 w-full justify-center">
                    <div
                      className="w-3 bg-emerald-500 rounded-t-sm transition-all"
                      style={{ height: `${Math.max(day.income > 0 ? 6 : 2, incH)}%` }}
                      title={`${formatBDT(day.income, lang)}`}
                    />
                    <div
                      className="w-3 bg-cyan-700 rounded-t-sm transition-all"
                      style={{ height: `${Math.max(day.expense > 0 ? 6 : 2, expH)}%` }}
                      title={`${formatBDT(day.expense, lang)}`}
                    />
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Due Payment & Low Stock Alerts */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>{t(lang, 'বকেয়া ও স্টক সতর্কতা', 'Due & Low Stock Alerts')}</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="text-xs font-medium text-cyan-700 hover:underline cursor-pointer"
            >
              {t(lang, 'সব দেখুন', 'View all')}
            </button>
          </div>

          {metrics.dueSales.length === 0 && metrics.lowStock.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              {t(lang, 'সব হিসাব ও স্টক স্বাভাবিক আছে।', 'No overdue payments or low stock alerts.')}
            </p>
          ) : (
            <div className="space-y-2.5 max-h-48 overflow-y-auto">
              {metrics.dueSales.slice(0, 4).map((s) => {
                const overdue = isDateOverdue(s.dueDate, s.dueAmount);
                return (
                  <div key={s.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {s.customerName} · {s.memoNo}
                      </p>
                      <p className={overdue ? 'text-red-600 font-medium' : 'text-slate-500'}>
                        {overdue ? t(lang, 'মেয়াদ উত্তীর্ণ', 'OVERDUE') : t(lang, 'বকেয়া', 'Due')}{' '}
                        {s.dueDate ? `(${formatDateDDMMYYYY(s.dueDate)})` : ''}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-amber-700 shrink-0">
                      {formatBDT(s.dueAmount, lang)}
                    </span>
                  </div>
                );
              })}

              {metrics.lowStock.slice(0, 3).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100">
                  <span className="font-medium text-slate-800 truncate">
                    {t(lang, 'কম স্টক:', 'Low stock:')} {p.name}
                  </span>
                  <span className="font-mono font-semibold text-red-700 shrink-0">
                    {formatQty(p.stockQty, lang)} {p.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 5: Recent Sales & Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {t(lang, 'সাম্প্রতিক বিক্রয় মেমো', 'Recent Invoices')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="text-xs font-medium text-cyan-700 hover:underline cursor-pointer"
            >
              {t(lang, 'তালিকা', 'All')}
            </button>
          </div>
          {sales.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              {t(lang, 'এখনো কোনো বিক্রয় হয়নি।', 'No invoices yet.')}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {sales.slice(0, 5).map((s) => (
                <div key={s.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {s.customerName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {s.memoNo} · {s.tokenNo} · {formatDateDDMMYYYY(s.saleDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                      {formatBDT(s.totalAmount, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPrintSale(s)}
                      className="p-1.5 text-slate-400 hover:text-cyan-700 cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {t(lang, 'সাম্প্রতিক আয়-ব্যয় লেনদেন', 'Recent Transactions')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="text-xs font-medium text-cyan-700 hover:underline cursor-pointer"
            >
              {t(lang, 'হিসাব খাতা', 'Ledger')}
            </button>
          </div>
          {ledgerEntries.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              {t(lang, 'কোনো লেনদেন নেই।', 'No transactions yet.')}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {ledgerEntries.slice(0, 5).map((l) => (
                <div key={l.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{l.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {l.category} · {l.accountName || DIRECT_METHOD_LABELS[l.method]?.[lang]} · {formatDateDDMMYYYY(l.entryDate)}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                      l.type === 'income' ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {l.type === 'income' ? '+' : '-'} {formatBDT(l.amount, lang)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
