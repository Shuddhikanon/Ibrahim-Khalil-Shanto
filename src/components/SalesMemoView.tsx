import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Printer,
  RotateCcw,
  Search,
  Share2,
  Wallet,
  X,
} from 'lucide-react';
import {
  collectSaleDuePayment,
  resolveAccountByMethodOrId,
  returnSaleMemo,
  updateTokenStatus,
  type ActorContext,
} from '../lib/accountingService';
import { formatBDT, formatDateDDMMYYYY, isDateOverdue, t, todayISO } from '../lib/i18n';
import {
  DIRECT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  TOKEN_STATUS_LABELS,
  type AccountWallet,
  type AppLanguage,
  type DirectPaymentMethod,
  type PaymentRecord,
  type SaleMemo,
  type TokenStatus,
} from '../types/business';

interface SalesMemoViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  accounts: AccountWallet[];
  sales: SaleMemo[];
  payments: PaymentRecord[];
  onPrintSale: (sale: SaleMemo) => void;
  onGoToPos: () => void;
}

export function SalesMemoView({
  uid,
  lang,
  actor,
  accounts,
  sales,
  payments,
  onPrintSale,
  onGoToPos,
}: SalesMemoViewProps) {
  const [filter, setFilter] = useState<'all' | 'due' | 'overdue' | 'paid' | 'returned'>('all');
  const [search, setSearch] = useState('');
  const [collectingSale, setCollectingSale] = useState<SaleMemo | null>(null);
  const [collectAmt, setCollectAmt] = useState('');
  const [collectMethod, setCollectMethod] = useState<DirectPaymentMethod>('cash');
  const [collectAccId, setCollectAccId] = useState('');
  const [collectDate, setCollectDate] = useState(todayISO());
  const [collectNote, setCollectNote] = useState('');
  const [busy, setBusy] = useState(false);

  const [returningSale, setReturningSale] = useState<SaleMemo | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [toast, setToast] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      const returned = Boolean(s.isReturned || s.paymentStatus === 'returned');
      const overdue = !returned && isDateOverdue(s.dueDate, s.dueAmount);
      if (filter === 'due' && (returned || s.dueAmount <= 0)) return false;
      if (filter === 'overdue' && !overdue) return false;
      if (filter === 'paid' && (returned || s.dueAmount > 0)) return false;
      if (filter === 'returned' && !returned) return false;
      if (!q) return true;
      return (
        s.customerName.toLowerCase().includes(q) ||
        s.customerPhone.toLowerCase().includes(q) ||
        s.memoNo.toLowerCase().includes(q) ||
        s.tokenNo.toLowerCase().includes(q)
      );
    });
  }, [sales, filter, search]);

  const openCollect = (sale: SaleMemo) => {
    setCollectingSale(sale);
    setCollectAmt(String(sale.dueAmount));
    setCollectMethod('cash');
    const acc = resolveAccountByMethodOrId(accounts, 'cash');
    setCollectAccId(acc?.id || '');
    setCollectDate(todayISO());
    setCollectNote('');
  };

  const handleCollectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingSale) return;
    const amt = Number(collectAmt);
    if (!(amt > 0)) return;
    setBusy(true);
    try {
      await collectSaleDuePayment(
        uid,
        collectingSale,
        accounts,
        amt,
        collectMethod,
        collectAccId || undefined,
        collectDate,
        collectNote,
        actor,
      );
      setCollectingSale(null);
      setToast(t(lang, 'বাকি টাকা আদায় হয়েছে।', 'Due payment collected.'));
    } finally {
      setBusy(false);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningSale) return;
    setBusy(true);
    try {
      await returnSaleMemo(uid, returningSale, accounts, returnReason, actor);
      setReturningSale(null);
      setReturnReason('');
      setToast(t(lang, 'সেল রিটার্ন ও স্টক সমন্বয় সম্পন্ন হয়েছে।', 'Invoice returned & stock restored.'));
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async (sale: SaleMemo) => {
    const summary = `Smart Hisab Invoice ${sale.memoNo} (${sale.tokenNo})\nCustomer: ${sale.customerName}\nDate: ${formatDateDDMMYYYY(sale.saleDate)}\nItems: ${sale.itemsSummary}\nTotal: ${formatBDT(sale.totalAmount, lang)}\nPaid: ${formatBDT(sale.paidAmount, lang)}\nDue: ${formatBDT(sale.dueAmount, lang)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: sale.memoNo, text: summary });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(summary);
    setToast(t(lang, 'মেমোর বিবরণ কপি করা হয়েছে।', 'Invoice summary copied to clipboard.'));
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium px-4 py-2.5 rounded-lg flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['all', t(lang, 'সব মেমো', 'All')],
            ['due', t(lang, 'বাকি আছে', 'Due / Partial')],
            ['overdue', t(lang, 'মেয়াদ উত্তীর্ণ', 'Overdue')],
            ['paid', t(lang, 'পরিশোধিত', 'Paid')],
            ['returned', t(lang, 'রিটার্ন / বাতিল', 'Returned')],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                filter === key ? 'bg-cyan-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'গ্রাহক, ফোন বা মেমো...', 'Search invoice...')}
              className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={onGoToPos}
            className="px-3.5 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            + {t(lang, 'নতুন সেল', 'New Sale')}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            {t(lang, 'কোনো মেমো পাওয়া যায়নি।', 'No invoices match this filter.')}
          </div>
        ) : (
          filtered.map((sale) => {
            const returned = Boolean(sale.isReturned || sale.paymentStatus === 'returned');
            const overdue = !returned && isDateOverdue(sale.dueDate, sale.dueAmount);
            const partialHistory = payments.filter((p) => p.referenceType === 'sale' && p.referenceId === sale.id);

            return (
              <div key={sale.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900">{sale.customerName}</span>
                      {sale.customerPhone && (
                        <span className="text-xs text-slate-500 font-mono">{sale.customerPhone}</span>
                      )}
                      <span className="text-slate-300">·</span>
                      <span className="text-xs font-mono font-semibold text-cyan-800">{sale.memoNo}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-xs font-mono text-slate-600">{sale.tokenNo}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-xs font-mono text-slate-500">
                        {formatDateDDMMYYYY(sale.saleDate)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{sale.itemsSummary}</p>
                    <div className="flex items-center gap-3 text-xs flex-wrap pt-0.5">
                      <span
                        className={`font-semibold ${
                          returned
                            ? 'text-slate-500'
                            : overdue
                              ? 'text-red-700'
                              : sale.dueAmount > 0
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                        }`}
                      >
                        {overdue
                          ? t(lang, 'মেয়াদ উত্তীর্ণ (OVERDUE)', 'OVERDUE')
                          : PAYMENT_STATUS_LABELS[sale.paymentStatus]?.[lang]}
                      </span>
                      {sale.dueDate && sale.dueAmount > 0 && !returned && (
                        <span className="text-slate-500">
                          {t(lang, 'আদায়ের তারিখ:', 'Due Date:')} {formatDateDDMMYYYY(sale.dueDate)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right font-mono tabular-nums space-y-0.5 shrink-0">
                    <div className="text-base font-bold text-slate-900">
                      {formatBDT(sale.totalAmount, lang)}
                    </div>
                    <div className="text-xs text-emerald-700">
                      {t(lang, 'জমা:', 'Paid:')} {formatBDT(sale.paidAmount, lang)}
                    </div>
                    {sale.dueAmount > 0 && !returned && (
                      <div className="text-xs font-semibold text-red-700">
                        {t(lang, 'বাকি:', 'Due:')} {formatBDT(sale.dueAmount, lang)}
                      </div>
                    )}
                  </div>
                </div>

                {partialHistory.length > 0 && (
                  <div className="bg-slate-50 rounded-lg px-3 py-2 text-xs text-slate-600 space-y-1">
                    <p className="font-semibold text-slate-700">
                      {t(lang, 'পেমেন্ট ইতিহাস:', 'Payment History:')}
                    </p>
                    {partialHistory.map((p) => (
                      <div key={p.id} className="flex justify-between font-mono">
                        <span>
                          {formatDateDDMMYYYY(p.paymentDate)} · {DIRECT_METHOD_LABELS[p.method]?.[lang]}
                        </span>
                        <span className="font-semibold text-emerald-700">
                          {p.direction === 'out' ? '-' : '+'} {formatBDT(p.amount, lang)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <select
                      disabled={returned || sale.tokenStatus === 'delivered' || sale.tokenStatus === 'cancelled'}
                      value={sale.tokenStatus}
                      onChange={(e) => void updateTokenStatus(sale.id, e.target.value as TokenStatus)}
                      className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white disabled:bg-slate-100"
                    >
                      {(Object.keys(TOKEN_STATUS_LABELS) as TokenStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {TOKEN_STATUS_LABELS[st][lang]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {sale.dueAmount > 0 && !returned && (
                      <button
                        type="button"
                        onClick={() => openCollect(sale)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>{t(lang, 'বাকি আদায়', 'Collect Due')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleShare(sale)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{t(lang, 'শেয়ার', 'Share')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPrintSale(sale)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-cyan-200 bg-cyan-50 text-cyan-800 text-xs font-semibold rounded-lg hover:bg-cyan-100 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{t(lang, 'PDF / প্রিন্ট', 'Print PDF')}</span>
                    </button>

                    {!returned && (
                      <button
                        type="button"
                        onClick={() => setReturningSale(sale)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-700 text-xs font-medium rounded-lg hover:bg-red-50 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t(lang, 'রিটার্ন / বাতিল', 'Return')}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Collect Due Modal */}
      {collectingSale && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCollectSubmit} className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {t(lang, 'বাকি আদায়', 'Collect Due Payment')} · {collectingSale.memoNo}
              </h3>
              <button type="button" onClick={() => setCollectingSale(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {collectingSale.customerName} — {t(lang, 'মোট বাকি:', 'Outstanding:')}{' '}
              <strong className="font-mono text-red-700">{formatBDT(collectingSale.dueAmount, lang)}</strong>
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t(lang, 'আদায়ের পরিমাণ (৳)', 'Amount (৳)')}
                </label>
                <input
                  type="number"
                  min="0.01"
                  max={collectingSale.dueAmount}
                  step="0.01"
                  required
                  value={collectAmt}
                  onChange={(e) => setCollectAmt(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t(lang, 'তারিখ', 'Date')}
                </label>
                <input
                  type="date"
                  required
                  value={collectDate}
                  onChange={(e) => setCollectDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t(lang, 'মাধ্যম', 'Method')}
                </label>
                <select
                  value={collectMethod}
                  onChange={(e) => {
                    const m = e.target.value as DirectPaymentMethod;
                    setCollectMethod(m);
                    const acc = resolveAccountByMethodOrId(accounts, m);
                    if (acc) setCollectAccId(acc.id);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {(Object.keys(DIRECT_METHOD_LABELS) as DirectPaymentMethod[]).map((m) => (
                    <option key={m} value={m}>{DIRECT_METHOD_LABELS[m][lang]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t(lang, 'ওয়ালেট', 'Wallet')}
                </label>
                <select
                  value={collectAccId}
                  onChange={(e) => setCollectAccId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <input
              type="text"
              value={collectNote}
              onChange={(e) => setCollectNote(e.target.value)}
              placeholder={t(lang, 'নোট (ঐচ্ছিক)', 'Note (optional)')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{t(lang, 'পেমেন্ট নিশ্চিত করুন', 'Confirm Payment')}</span>
            </button>
          </form>
        </div>
      )}

      {/* Return Modal */}
      {returningSale && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleReturnSubmit} className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-red-700">
                {t(lang, 'সেল রিটার্ন / বাতিল', 'Sales Return / Cancellation')}
              </h3>
              <button type="button" onClick={() => setReturningSale(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {t(
                lang,
                `মেমো ${returningSale.memoNo} বাতিল করলে বিক্রিত পণ্যের স্টক ফেরত যুক্ত হবে এবং জমা টাকা (${formatBDT(returningSale.paidAmount, lang)}) রিফান্ড হিসেবে সমন্বয় হবে।`,
                `Returning ${returningSale.memoNo} will restock all items and reverse paid/due balances.`,
              )}
            </p>
            <input
              type="text"
              required
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder={t(lang, 'রিটার্নের কারণ লিখুন...', 'Reason for return/cancellation...')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 disabled:opacity-50 cursor-pointer"
            >
              {t(lang, 'রিটার্ন নিশ্চিত করুন', 'Confirm Return')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
