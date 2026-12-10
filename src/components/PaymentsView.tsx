import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus } from 'lucide-react';
import {
  collectSaleDuePayment,
  createStandalonePayment,
  payReceiveDue,
  resolveAccountByMethodOrId,
  type ActorContext,
} from '../lib/accountingService';
import { formatBDT, formatDateDDMMYYYY, t, todayISO } from '../lib/i18n';
import {
  DIRECT_METHOD_LABELS,
  type AccountWallet,
  type AppLanguage,
  type DirectPaymentMethod,
  type PaymentRecord,
  type SaleMemo,
  type StockReceive,
} from '../types/business';

interface PaymentsViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  accounts: AccountWallet[];
  payments: PaymentRecord[];
  sales: SaleMemo[];
  receives: StockReceive[];
}

export function PaymentsView({
  uid,
  lang,
  actor,
  accounts,
  payments,
  sales,
  receives,
}: PaymentsViewProps) {
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<DirectPaymentMethod>('cash');
  const [accountId, setAccountId] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const dueSales = useMemo(
    () => sales.filter((s) => !s.isReturned && s.paymentStatus !== 'returned' && s.dueAmount > 0),
    [sales],
  );
  const dueReceives = useMemo(() => receives.filter((r) => r.dueAmount > 0), [receives]);

  const handleStandalone = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!partyName.trim() || !(amt > 0)) return;
    setBusy(true);
    try {
      await createStandalonePayment(
        uid,
        accounts,
        {
          direction,
          partyName: partyName.trim(),
          partyPhone: partyPhone.trim(),
          amount: amt,
          method,
          accountId: accountId || undefined,
          paymentDate,
          note: note.trim(),
        },
        actor,
      );
      setPartyName('');
      setPartyPhone('');
      setAmount('');
      setNote('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Quick Payment Form */}
        <form onSubmit={handleStandalone} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-cyan-700" />
            <span>{t(lang, 'নতুন পেমেন্ট গ্রহণ / প্রদান', 'Record Payment')}</span>
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDirection('in')}
              className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                direction === 'in'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              {t(lang, 'গ্রাহক থেকে গ্রহণ (In)', 'Payment In')}
            </button>
            <button
              type="button"
              onClick={() => setDirection('out')}
              className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                direction === 'out'
                  ? 'bg-cyan-50 border-cyan-600 text-cyan-900'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              {t(lang, 'সাপ্লায়ারকে প্রদান (Out)', 'Payment Out')}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={partyName}
              onChange={(e) => setPartyName(e.target.value)}
              placeholder={t(lang, 'ব্যক্তি / প্রতিষ্ঠানের নাম', 'Party Name')}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={partyPhone}
              onChange={(e) => setPartyPhone(e.target.value)}
              placeholder={t(lang, 'ফোন নম্বর', 'Phone')}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={t(lang, 'পরিমাণ (৳)', 'Amount (৳)')}
              className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
            <input
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <select
              value={method}
              onChange={(e) => {
                const m = e.target.value as DirectPaymentMethod;
                setMethod(m);
                const acc = resolveAccountByMethodOrId(accounts, m);
                if (acc) setAccountId(acc.id);
              }}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {(Object.keys(DIRECT_METHOD_LABELS) as DirectPaymentMethod[]).map((m) => (
                <option key={m} value={m}>{DIRECT_METHOD_LABELS[m][lang]}</option>
              ))}
            </select>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t(lang, 'নোট (ঐচ্ছিক)', 'Note')}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 disabled:opacity-50 cursor-pointer"
          >
            {t(lang, 'পেমেন্ট সংরক্ষণ করুন', 'Save Payment')}
          </button>
        </form>

        {/* Due Receivables & Supplier Payables Quick Settle */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              {t(lang, 'গ্রাহক বাকি পাওনা (Customer Receivables)', 'Customer Receivables')}
            </h3>
            {dueSales.length === 0 ? (
              <p className="text-xs text-slate-500">{t(lang, 'কোনো বাকি নেই।', 'No pending customer dues.')}</p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
                {dueSales.map((s) => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {s.customerName} · {s.memoNo}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDateDDMMYYYY(s.saleDate)} {s.dueDate ? `· Due ${formatDateDDMMYYYY(s.dueDate)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-sm font-bold font-mono text-amber-700">
                        {formatBDT(s.dueAmount, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void collectSaleDuePayment(
                            uid,
                            s,
                            accounts,
                            s.dueAmount,
                            'cash',
                            undefined,
                            todayISO(),
                            '',
                            actor,
                          )
                        }
                        className="px-2.5 py-1 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 cursor-pointer"
                      >
                        {t(lang, 'পূর্ণ আদায়', 'Settle Full')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              {t(lang, 'সাপ্লায়ার দেনা (Supplier Payables)', 'Supplier Payables')}
            </h3>
            {dueReceives.length === 0 ? (
              <p className="text-xs text-slate-500">{t(lang, 'সাপ্লায়ারের কোনো দেনা নেই।', 'No supplier payables.')}</p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
                {dueReceives.map((r) => (
                  <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {r.supplierName} · {r.receiveNo}
                      </p>
                      <p className="text-xs text-slate-500">
                        {r.productName} · {formatDateDDMMYYYY(r.receivedDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-sm font-bold font-mono text-red-700">
                        {formatBDT(r.dueAmount, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void payReceiveDue(
                            uid,
                            r,
                            accounts,
                            r.dueAmount,
                            'cash',
                            undefined,
                            todayISO(),
                            '',
                            actor,
                          )
                        }
                        className="px-2.5 py-1 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer"
                      >
                        {t(lang, 'পরিশোধ', 'Pay Full')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payments History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            {t(lang, 'সকল পেমেন্ট ইতিহাস', 'Payment History')}
          </h3>
          <span className="text-xs font-mono text-slate-500">{payments.length}</span>
        </div>
        {payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {t(lang, 'কোনো পেমেন্ট রেকর্ড নেই।', 'No payments recorded yet.')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {payments.map((p) => (
              <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      p.direction === 'in'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {p.direction === 'in' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {p.partyName} {p.referenceNo ? `· ${p.referenceNo}` : ''}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {p.paymentNo} · {DIRECT_METHOD_LABELS[p.method]?.[lang]} · {formatDateDDMMYYYY(p.paymentDate)}
                      {p.note ? ` · ${p.note}` : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                    p.direction === 'in' ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {p.direction === 'in' ? '+' : '-'} {formatBDT(p.amount, lang)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
