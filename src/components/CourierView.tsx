import React, { useMemo, useState } from 'react';
import { CheckCircle2, Info, Plus, RotateCcw, Truck, X } from 'lucide-react';
import {
  createCourierShipment,
  resolveAccountByMethodOrId,
  restockReturnedCourier,
  settleCourierShipment,
  updateCourierStatus,
  type ActorContext,
} from '../lib/accountingService';
import { formatBDT, formatDateDDMMYYYY, t, todayISO } from '../lib/i18n';
import {
  COURIER_STATUSES,
  COURIER_STATUS_LABELS,
  DEFAULT_COURIER_PROVIDERS,
  DIRECT_METHOD_LABELS,
  type AccountWallet,
  type AppLanguage,
  type BusinessProfile,
  type CourierShipment,
  type CourierStatus,
  type DirectPaymentMethod,
  type Product,
  type SaleMemo,
} from '../types/business';

interface CourierViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  business: BusinessProfile;
  accounts: AccountWallet[];
  products: Product[];
  sales: SaleMemo[];
  couriers: CourierShipment[];
}

export function CourierView({
  uid,
  lang,
  actor,
  business,
  accounts,
  products,
  sales,
  couriers,
}: CourierViewProps) {
  const providers = useMemo(
    () => Array.from(new Set([...DEFAULT_COURIER_PROVIDERS, ...(business.customCouriers || [])])),
    [business.customCouriers],
  );

  const [statusFilter, setStatusFilter] = useState<'ALL' | CourierStatus>('ALL');
  const [showAdd, setShowAdd] = useState(false);

  const [orderId, setOrderId] = useState(`ORD-${Date.now().toString().slice(-5)}`);
  const [saleId, setSaleId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [productDetails, setProductDetails] = useState('');
  const [productValue, setProductValue] = useState('0');
  const [courierProvider, setCourierProvider] = useState(providers[0]);
  const [consignmentId, setConsignmentId] = useState('');
  const [bookingDate, setBookingDate] = useState(todayISO());
  const [deliveryCharge, setDeliveryCharge] = useState('80');
  const [codAmount, setCodAmount] = useState('0');
  const [codCharge, setCodCharge] = useState('0');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Settlement modal
  const [settling, setSettling] = useState<CourierShipment | null>(null);
  const [actualReceived, setActualReceived] = useState('');
  const [settleMethod, setSettleMethod] = useState<DirectPaymentMethod>('bkash');
  const [settleAccId, setSettleAccId] = useState('');
  const [settleDate, setSettleDate] = useState(todayISO());
  const [settleNote, setSettleNote] = useState('');

  // Return restock modal
  const [restocking, setRestocking] = useState<CourierShipment | null>(null);
  const [restockProductId, setRestockProductId] = useState('');
  const [restockQty, setRestockQty] = useState('1');

  const summary = useMemo(() => {
    const codReceivable = couriers
      .filter((c) => !c.isSettled && c.status !== 'RETURNED' && c.status !== 'FAILED')
      .reduce((s, c) => s + Math.max(0, c.expectedSettlement), 0);
    const totalReceived = couriers.reduce((s, c) => s + (c.actualReceived || 0), 0);
    const totalCourierExpense = couriers.reduce(
      (s, c) => s + (c.deliveryCharge || 0) + (c.codCharge || 0),
      0,
    );
    const settlementDiff = couriers
      .filter((c) => c.isSettled)
      .reduce((s, c) => s + (c.expectedSettlement - c.actualReceived), 0);
    return { codReceivable, totalReceived, totalCourierExpense, settlementDiff };
  }, [couriers]);

  const filtered = useMemo(
    () =>
      statusFilter === 'ALL'
        ? couriers
        : couriers.filter((c) => c.status === statusFilter),
    [couriers, statusFilter],
  );

  const handleLinkSale = (selectedSaleId: string) => {
    setSaleId(selectedSaleId);
    const s = sales.find((item) => item.id === selectedSaleId);
    if (s) {
      setOrderId(s.memoNo);
      setCustomerName(s.customerName);
      setCustomerPhone(s.customerPhone);
      setProductDetails(s.itemsSummary);
      setProductValue(String(s.totalAmount));
      setCodAmount(String(s.dueAmount > 0 ? s.dueAmount : s.totalAmount));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !deliveryAddress.trim()) return;
    setSaving(true);
    try {
      await createCourierShipment(
        uid,
        {
          orderId,
          saleId,
          customerName,
          customerPhone,
          deliveryAddress,
          productDetails: productDetails || 'Parcel',
          productValue: Number(productValue) || 0,
          courierProvider,
          consignmentId,
          bookingDate,
          deliveryCharge: Number(deliveryCharge) || 0,
          codAmount: Number(codAmount) || 0,
          codCharge: Number(codCharge) || 0,
          status: 'ORDER CREATED',
          note,
        },
        actor,
      );
      setShowAdd(false);
      setOrderId(`ORD-${Date.now().toString().slice(-5)}`);
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
      setProductDetails('');
      setConsignmentId('');
      setNote('');
    } finally {
      setSaving(false);
    }
  };

  const openSettle = (c: CourierShipment) => {
    setSettling(c);
    setActualReceived(String(Math.max(0, c.expectedSettlement)));
    setSettleMethod('bkash');
    const acc = resolveAccountByMethodOrId(accounts, 'bkash');
    setSettleAccId(acc?.id || '');
    setSettleDate(todayISO());
    setSettleNote('');
  };

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settling) return;
    setSaving(true);
    try {
      await settleCourierShipment(
        uid,
        settling,
        accounts,
        Number(actualReceived) || 0,
        settleMethod,
        settleAccId || undefined,
        settleDate,
        settleNote,
        actor,
      );
      setSettling(null);
    } finally {
      setSaving(false);
    }
  };

  const handleRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restocking) return;
    const prod = products.find((p) => p.id === restockProductId);
    if (!prod) return;
    setSaving(true);
    try {
      await restockReturnedCourier(uid, restocking, prod, Number(restockQty) || 1, actor);
      setRestocking(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t(lang, 'কুরিয়ার COD পাওনা', 'Courier Receivables')}</p>
          <p className="text-xl font-bold font-mono text-cyan-800 mt-1">
            {formatBDT(summary.codReceivable, lang)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t(lang, 'মোট COD প্রাপ্তি', 'Settled Amount')}</p>
          <p className="text-xl font-bold font-mono text-emerald-700 mt-1">
            {formatBDT(summary.totalReceived, lang)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t(lang, 'ডেলিভারি ও COD চার্জ', 'Courier Charges')}</p>
          <p className="text-xl font-bold font-mono text-slate-900 mt-1">
            {formatBDT(summary.totalCourierExpense, lang)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t(lang, 'সেটেলমেন্ট পার্থক্য', 'Settlement Variance')}</p>
          <p className={`text-xl font-bold font-mono mt-1 ${summary.settlementDiff > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
            {formatBDT(summary.settlementDiff, lang)}
          </p>
        </div>
      </div>

      {/* API architecture info note (honest, no faked tracking) */}
      <div className="bg-cyan-50/70 border border-cyan-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-cyan-900">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-cyan-700" />
        <span>
          {t(
            lang,
            'কুরিয়ার এপিআই আর্কিটেকচার প্রস্তুত: Pathao, Steadfast, RedX, Sundarban, SA Paribahan ও কাস্টম কুরিয়ারের কনসাইনমেন্ট আইডি ও COD সেটেলমেন্ট ম্যানুয়ালি যাচাই করে আপডেট করুন (কোনো ভুয়া লাইভ ট্র্যাকিং দেখানো হয় না)।',
            'Courier API-ready architecture: Track Pathao, Steadfast, RedX, Sundarban, SA Paribahan & custom providers via verified consignment IDs and COD settlement reconciliation (no simulated tracking responses).',
          )}
        </span>
      </div>

      {/* Filters & New Booking */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', ...COURIER_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st ? 'bg-cyan-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {st === 'ALL' ? t(lang, 'সব পার্সেল', 'All') : COURIER_STATUS_LABELS[st][lang]}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t(lang, 'নতুন পার্সেল বুকিং', 'Book Shipment')}</span>
        </button>
      </div>

      {/* List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <Truck className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500">
              {t(lang, 'কোনো কুরিয়ার বুকিং পাওয়া যায়নি।', 'No courier shipments found.')}
            </p>
          </div>
        ) : (
          filtered.map((c) => (
            <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900">{c.courierProvider}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-xs font-mono font-semibold text-cyan-800">{c.orderId}</span>
                    {c.consignmentId && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs font-mono text-slate-600">CN: {c.consignmentId}</span>
                      </>
                    )}
                    <span className="text-slate-300">·</span>
                    <span className="text-xs font-mono text-slate-500">{formatDateDDMMYYYY(c.bookingDate)}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-800">
                    {c.customerName} ({c.customerPhone}) — {c.deliveryAddress}
                  </p>
                  <p className="text-xs text-slate-500">
                    {c.productDetails} · {t(lang, 'মূল্য:', 'Value:')} {formatBDT(c.productValue, lang)}
                  </p>
                </div>

                <div className="text-right text-xs font-mono space-y-0.5 shrink-0">
                  <div>
                    <span className="text-slate-500">{t(lang, 'COD:', 'COD:')}</span>{' '}
                    <strong className="text-slate-900">{formatBDT(c.codAmount, lang)}</strong>
                  </div>
                  <div className="text-slate-500">
                    {t(lang, 'চার্জ:', 'Fees:')} -{formatBDT(c.deliveryCharge + c.codCharge, lang)}
                  </div>
                  <div className="text-cyan-800 font-bold">
                    {t(lang, 'প্রত্যাশিত:', 'Expected:')} {formatBDT(c.expectedSettlement, lang)}
                  </div>
                  {c.isSettled && (
                    <div className="text-emerald-700 font-bold">
                      {t(lang, 'প্রাপ্ত:', 'Received:')} {formatBDT(c.actualReceived, lang)}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <select
                  value={c.status}
                  onChange={(e) =>
                    void updateCourierStatus(
                      c.id,
                      e.target.value as CourierStatus,
                      c.consignmentId,
                      c.deliveryDate || '',
                      c.note,
                    )
                  }
                  className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                >
                  {COURIER_STATUSES.map((st) => (
                    <option key={st} value={st}>{COURIER_STATUS_LABELS[st][lang]}</option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  {!c.isSettled && c.status !== 'RETURNED' && c.status !== 'FAILED' && (
                    <button
                      type="button"
                      onClick={() => openSettle(c)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t(lang, 'COD সেটেল করুন', 'Reconcile Settlement')}</span>
                    </button>
                  )}

                  {c.status === 'RETURNED' && !c.returnRestocked && products.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRestocking(c);
                        setRestockProductId(products[0].id);
                        setRestockQty('1');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold rounded-lg hover:bg-amber-700 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t(lang, 'স্টকে ফেরত নিন', 'Restock Returned Item')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Courier Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-3.5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{t(lang, 'নতুন কুরিয়ার বুকিং', 'New Courier Shipment')}</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {sales.length > 0 && (
              <select
                value={saleId}
                onChange={(e) => handleLinkSale(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="">{t(lang, 'সেল মেমো লিংক করুন (ঐচ্ছিক)', 'Link Sales Invoice (optional)')}</option>
                {sales.slice(0, 30).map((s) => (
                  <option key={s.id} value={s.id}>{s.memoNo} — {s.customerName} ({formatBDT(s.totalAmount, lang)})</option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'কুরিয়ার', 'Provider')}</label>
                <select
                  value={courierProvider}
                  onChange={(e) => setCourierProvider(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {providers.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'অর্ডার আইডি', 'Order ID')}</label>
                <input type="text" required value={orderId} onChange={(e) => setOrderId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input type="text" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder={t(lang, 'গ্রাহকের নাম', 'Customer Name')} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <input type="text" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder={t(lang, 'ফোন', 'Phone')} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>

            <input type="text" required value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} placeholder={t(lang, 'ডেলিভারি ঠিকানা', 'Delivery Address')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <input type="text" required value={productDetails} onChange={(e) => setProductDetails(e.target.value)} placeholder={t(lang, 'পণ্যের বিবরণ', 'Product Details')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />

            <div className="grid grid-cols-2 gap-3">
              <input type="text" value={consignmentId} onChange={(e) => setConsignmentId(e.target.value)} placeholder={t(lang, 'কনসাইনমেন্ট আইডি (CN)', 'Consignment ID')} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <input type="date" value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'পণ্যের মূল্য', 'Value')}</label>
                <input type="number" min="0" value={productValue} onChange={(e) => setProductValue(e.target.value)} className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'COD বিল', 'COD')}</label>
                <input type="number" min="0" value={codAmount} onChange={(e) => setCodAmount(e.target.value)} className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'ডেলিভারি ফি', 'Deliv Fee')}</label>
                <input type="number" min="0" value={deliveryCharge} onChange={(e) => setDeliveryCharge(e.target.value)} className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'COD চার্জ', 'COD Fee')}</label>
                <input type="number" min="0" value={codCharge} onChange={(e) => setCodCharge(e.target.value)} className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg" />
              </div>
            </div>

            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t(lang, 'নোট', 'Note')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />

            <button type="submit" disabled={saving} className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer">
              {t(lang, 'বুকিং সংরক্ষণ করুন', 'Save Booking')}
            </button>
          </form>
        </div>
      )}

      {/* Settlement Modal */}
      {settling && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSettle} className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{t(lang, 'COD সেটেলমেন্ট', 'Settle Courier COD')}</h3>
              <button type="button" onClick={() => setSettling(null)} className="cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <p className="text-xs text-slate-600">
              {settling.courierProvider} · {settling.orderId} · {t(lang, 'প্রত্যাশিত:', 'Expected:')} <strong>{formatBDT(settling.expectedSettlement, lang)}</strong>
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'প্রাপ্ত টাকা (৳)', 'Actual Received')}</label>
                <input type="number" min="0" step="0.01" required value={actualReceived} onChange={(e) => setActualReceived(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'সেটেলমেন্ট তারিখ', 'Date')}</label>
                <input type="date" required value={settleDate} onChange={(e) => setSettleDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={settleMethod}
                onChange={(e) => {
                  const m = e.target.value as DirectPaymentMethod;
                  setSettleMethod(m);
                  const acc = resolveAccountByMethodOrId(accounts, m);
                  if (acc) setSettleAccId(acc.id);
                }}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(Object.keys(DIRECT_METHOD_LABELS) as DirectPaymentMethod[]).map((m) => (
                  <option key={m} value={m}>{DIRECT_METHOD_LABELS[m][lang]}</option>
                ))}
              </select>
              <select value={settleAccId} onChange={(e) => setSettleAccId(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <input type="text" value={settleNote} onChange={(e) => setSettleNote(e.target.value)} placeholder={t(lang, 'নোট', 'Note')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <button type="submit" disabled={saving} className="w-full py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 cursor-pointer">
              {t(lang, 'সেটেলমেন্ট নিশ্চিত করুন', 'Confirm Settlement')}
            </button>
          </form>
        </div>
      )}

      {/* Return Restock Modal */}
      {restocking && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleRestock} className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{t(lang, 'রিটার্ন পার্সেল স্টকে ফেরত', 'Restock Returned Parcel')}</h3>
              <button type="button" onClick={() => setRestocking(null)} className="cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <select value={restockProductId} onChange={(e) => setRestockProductId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.stockQty} {p.unit})</option>)}
            </select>
            <input type="number" min="0.01" step="0.01" required value={restockQty} onChange={(e) => setRestockQty(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            <button type="submit" disabled={saving} className="w-full py-2.5 bg-amber-600 text-white text-sm font-semibold rounded-lg hover:bg-amber-700 cursor-pointer">
              {t(lang, 'স্টকে যোগ করুন', 'Add Back to Stock')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
