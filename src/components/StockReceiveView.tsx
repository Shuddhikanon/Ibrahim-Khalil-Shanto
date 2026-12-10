import React, { useEffect, useMemo, useState } from 'react';
import { PackagePlus } from 'lucide-react';
import {
  createStockReceive,
  resolveAccountByMethodOrId,
  type ActorContext,
} from '../lib/accountingService';
import { formatBDT, formatDateDDMMYYYY, formatQty, t, todayISO } from '../lib/i18n';
import {
  PAYMENT_METHOD_LABELS,
  type AccountWallet,
  type AppLanguage,
  type DirectPaymentMethod,
  type PartyProfile,
  type PaymentMethod,
  type Product,
  type StockReceive,
} from '../types/business';

interface StockReceiveViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  accounts: AccountWallet[];
  products: Product[];
  parties: PartyProfile[];
  receives: StockReceive[];
  preselectedProductId: string | null;
}

export function StockReceiveView({
  uid,
  lang,
  actor,
  accounts,
  products,
  parties,
  receives,
  preselectedProductId,
}: StockReceiveViewProps) {
  const [productId, setProductId] = useState(preselectedProductId || products[0]?.id || '');
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitCost, setUnitCost] = useState('0');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [accountId, setAccountId] = useState('');
  const [receivedDate, setReceivedDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const suppliers = useMemo(
    () => parties.filter((p) => p.partyType === 'supplier'),
    [parties],
  );

  useEffect(() => {
    if (preselectedProductId) setProductId(preselectedProductId);
    else if (!productId && products[0]) setProductId(products[0].id);
  }, [preselectedProductId, products, productId]);

  const selectedProduct = products.find((p) => p.id === productId);

  useEffect(() => {
    if (selectedProduct) {
      setUnitCost(String(selectedProduct.purchasePrice));
    }
  }, [selectedProduct?.id]);

  const totalCost = (Number(quantity) || 0) * (Number(unitCost) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !supplierName.trim()) return;
    setSaving(true);
    try {
      const effectivePaid =
        paymentMethod === 'due'
          ? 0
          : paidAmount === ''
            ? totalCost
            : Number(paidAmount) || 0;
      await createStockReceive(
        uid,
        selectedProduct,
        accounts,
        {
          supplierName: supplierName.trim(),
          supplierPhone: supplierPhone.trim(),
          quantity: Number(quantity) || 1,
          unitCost: Number(unitCost) || 0,
          paidAmount: effectivePaid,
          paymentMethod,
          accountId: accountId || undefined,
          receivedDate,
          note: note.trim(),
        },
        actor,
      );
      setQuantity('1');
      setPaidAmount('');
      setNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <PackagePlus className="w-4 h-4 text-cyan-700" />
          <span>{t(lang, 'নতুন স্টক রিসিভ (ক্রয়)', 'Receive Stock Purchase')}</span>
        </h3>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {t(lang, 'পণ্য নির্বাচন করুন', 'Product')}
          </label>
          <select
            required
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatQty(p.stockQty, lang)} {p.unit})
              </option>
            ))}
          </select>
        </div>

        {suppliers.length > 0 && (
          <select
            defaultValue=""
            onChange={(e) => {
              const sup = suppliers.find((s) => s.id === e.target.value);
              if (sup) {
                setSupplierName(sup.name);
                setSupplierPhone(sup.phone);
              }
            }}
            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">{t(lang, 'সংরক্ষিত সাপ্লায়ার বাছুন (ঐচ্ছিক)', 'Pick saved supplier')}</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.phone})</option>)}
          </select>
        )}

        <div className="grid grid-cols-2 gap-3">
          <input type="text" required value={supplierName} onChange={(e) => setSupplierName(e.target.value)} placeholder={t(lang, 'সাপ্লায়ারের নাম', 'Supplier Name')} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input type="text" value={supplierPhone} onChange={(e) => setSupplierPhone(e.target.value)} placeholder={t(lang, 'ফোন', 'Phone')} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'পরিমাণ', 'Quantity')}</label>
            <input type="number" min="0.01" step="0.01" required value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'একক ক্রয়মূল্য (৳)', 'Unit Cost (৳)')}</label>
            <input type="number" min="0" step="0.01" required value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex justify-between text-sm font-bold">
          <span>{t(lang, 'মোট ক্রয় বিল:', 'Total Purchase Cost:')}</span>
          <span className="font-mono text-cyan-800">{formatBDT(totalCost, lang)}</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <select
            value={paymentMethod}
            onChange={(e) => {
              const m = e.target.value as PaymentMethod;
              setPaymentMethod(m);
              if (m !== 'due') {
                const acc = resolveAccountByMethodOrId(accounts, m as DirectPaymentMethod);
                if (acc) setAccountId(acc.id);
              } else {
                setPaidAmount('0');
              }
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
              <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m][lang]}</option>
            ))}
          </select>

          {paymentMethod !== 'due' && (
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <input
            type="number"
            min="0"
            max={totalCost}
            step="0.01"
            disabled={paymentMethod === 'due'}
            value={paymentMethod === 'due' ? '0' : paidAmount}
            placeholder={`${t(lang, 'পরিশোধ:', 'Paid:')} ${totalCost}`}
            onChange={(e) => setPaidAmount(e.target.value)}
            className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100"
          />
          <input type="date" required value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>

        <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t(lang, 'নোট', 'Note')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />

        <button type="submit" disabled={saving || !selectedProduct} className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 disabled:opacity-50 cursor-pointer">
          {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : t(lang, 'স্টক রিসিভ নিশ্চিত করুন', 'Confirm Stock Receive')}
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">{t(lang, 'সাম্প্রতিক স্টক রিসিভ তালিকা', 'Stock Receive History')}</h3>
          <span className="text-xs font-mono text-slate-500">{receives.length}</span>
        </div>
        {receives.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">{t(lang, 'এখনো কোনো স্টক রিসিভ হয়নি।', 'No stock receives recorded.')}</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {receives.map((r) => (
              <div key={r.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {r.productName} ({formatQty(r.quantity, lang)} {r.unit})
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {r.receiveNo} · {r.supplierName} · {formatDateDDMMYYYY(r.receivedDate)}
                  </p>
                </div>
                <div className="text-right font-mono shrink-0">
                  <div className="text-sm font-bold text-slate-900">{formatBDT(r.totalCost, lang)}</div>
                  {r.dueAmount > 0 && (
                    <div className="text-xs text-red-700">{t(lang, 'বাকি:', 'Due:')} {formatBDT(r.dueAmount, lang)}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
