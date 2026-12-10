import React, { useMemo, useState } from 'react';
import { Minus, Plus, Printer, Search, ShoppingCart, Trash2 } from 'lucide-react';
import {
  createSaleMemo,
  resolveAccountByMethodOrId,
  type ActorContext,
  type CartLineInput,
} from '../lib/accountingService';
import { formatBDT, formatQty, t, todayISO } from '../lib/i18n';
import {
  PAYMENT_METHOD_LABELS,
  type AccountWallet,
  type AppLanguage,
  type BusinessProfile,
  type DirectPaymentMethod,
  type PartyProfile,
  type PaymentMethod,
  type Product,
  type SaleMemo,
} from '../types/business';

interface PosSaleViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  business: BusinessProfile;
  accounts: AccountWallet[];
  products: Product[];
  parties: PartyProfile[];
  recentSales: SaleMemo[];
  onPrintSale: (sale: SaleMemo) => void;
}

export function PosSaleView({
  uid,
  lang,
  actor,
  business,
  accounts,
  products,
  parties,
  recentSales,
  onPrintSale,
}: PosSaleViewProps) {
  const [search, setSearch] = useState('');
  const [priceTier, setPriceTier] = useState<'retail' | 'wholesale'>('retail');
  const [cart, setCart] = useState<CartLineInput[]>([]);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [deliveryCharge, setDeliveryCharge] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [accountId, setAccountId] = useState('');
  const [paidInput, setPaidInput] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saleDate, setSaleDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastCreated, setLastCreated] = useState<{ memoNo: string; tokenNo: string; saleId: string } | null>(null);

  const customers = useMemo(
    () => parties.filter((p) => p.partyType === 'customer'),
    [parties],
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [products, search]);

  const subtotal = useMemo(
    () => cart.reduce((s, l) => s + l.quantity * l.unitPrice, 0),
    [cart],
  );
  const discNum = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const delivNum = Math.max(0, Number(deliveryCharge) || 0);
  const grandTotal = Math.max(0, subtotal - discNum + delivNum);
  const effectivePaid =
    paymentMethod === 'due'
      ? 0
      : paidInput === ''
        ? grandTotal
        : Math.min(grandTotal, Math.max(0, Number(paidInput) || 0));
  const dueAmount = Math.max(0, grandTotal - effectivePaid);

  const addToCart = (product: Product) => {
    const price =
      priceTier === 'wholesale' && (product.wholesalePrice || 0) > 0
        ? product.wholesalePrice!
        : product.salePrice;
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.product.id === product.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { product, quantity: 1, unitPrice: price }];
    });
  };

  const updateLineQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((l) => l.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((l) => (l.product.id === productId ? { ...l, quantity: qty } : l)),
    );
  };

  const updateLinePrice = (productId: string, price: number) => {
    setCart((prev) =>
      prev.map((l) => (l.product.id === productId ? { ...l, unitPrice: Math.max(0, price) } : l)),
    );
  };

  const handleSelectCustomer = (partyId: string) => {
    const party = customers.find((c) => c.id === partyId);
    if (party) {
      setCustomerName(party.name);
      setCustomerPhone(party.phone);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const res = await createSaleMemo(
        uid,
        business,
        accounts,
        {
          customerName: customerName.trim() || t(lang, 'নগদ গ্রাহক', 'Walk-in Customer'),
          customerPhone: customerPhone.trim(),
          lines: cart,
          discount: discNum,
          deliveryCharge: delivNum,
          paidAmount: effectivePaid,
          paymentMethod,
          accountId: accountId || undefined,
          dueDate: dueAmount > 0 ? dueDate : '',
          saleDate,
          note: note.trim(),
        },
        actor,
      );
      setLastCreated(res);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscount('0');
      setDeliveryCharge('0');
      setPaidInput('');
      setDueDate('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  const matchedCreatedSale = lastCreated
    ? recentSales.find((s) => s.id === lastCreated.saleId)
    : undefined;

  return (
    <div className="space-y-6">
      {lastCreated && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-emerald-900">
              {t(lang, 'সেল মেমো ও টোকেন তৈরি হয়েছে:', 'Invoice Created:')}{' '}
              <span className="font-mono">{lastCreated.memoNo}</span> ·{' '}
              <span className="font-mono">{lastCreated.tokenNo}</span>
            </p>
          </div>
          {matchedCreatedSale && (
            <button
              type="button"
              onClick={() => onPrintSale(matchedCreatedSale)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{t(lang, 'মেমো প্রিন্ট / PDF', 'Print / PDF Memo')}</span>
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Product Picker */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(lang, 'পণ্য বা SKU খুঁজুন...', 'Search product or SKU...')}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-cyan-700"
              />
            </div>

            <div className="inline-flex border border-slate-200 rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => setPriceTier('retail')}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  priceTier === 'retail' ? 'bg-cyan-700 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {t(lang, 'খুচরা', 'Retail')}
              </button>
              <button
                type="button"
                onClick={() => setPriceTier('wholesale')}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  priceTier === 'wholesale' ? 'bg-cyan-700 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {t(lang, 'পাইকারি', 'Wholesale')}
              </button>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              {t(lang, 'কোনো পণ্য পাওয়া যায়নি। স্টক ও পণ্য মেনু থেকে পণ্য যোগ করুন।', 'No products found. Add items in Inventory.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pr-1">
              {filteredProducts.map((p) => {
                const activePrice =
                  priceTier === 'wholesale' && (p.wholesalePrice || 0) > 0
                    ? p.wholesalePrice!
                    : p.salePrice;
                const low = p.stockQty <= p.reorderLevel;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addToCart(p)}
                    className="text-left border border-slate-200 hover:border-cyan-500 rounded-xl p-3.5 transition-colors cursor-pointer bg-white"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 line-clamp-1">{p.name}</p>
                      <span className="text-sm font-bold font-mono text-cyan-800 shrink-0">
                        {formatBDT(activePrice, lang)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 mt-1.5">
                      <span>{p.sku || p.category}</span>
                      <span className={`font-mono ${low ? 'text-red-600 font-semibold' : 'text-emerald-700'}`}>
                        {t(lang, 'স্টক:', 'Stock:')} {formatQty(p.stockQty, lang)} {p.unit}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Invoice Cart & Checkout */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-cyan-700" />
              <span>{t(lang, 'সেল ইনভয়েস ও বিল', 'Invoice Checkout')}</span>
            </h3>
            <span className="text-xs font-mono text-slate-500">
              {business.memoPrefix}-{business.nextMemoSeq}
            </span>
          </div>

          {/* Cart Items */}
          {cart.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              {t(lang, 'বাম পাশ থেকে পণ্যে ক্লিক করে যোগ করুন', 'Click products on the left to add to bill')}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-56 overflow-y-auto">
              {cart.map((line) => (
                <div key={line.product.id} className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 truncate">{line.product.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={(e) => updateLinePrice(line.product.id, Number(e.target.value))}
                        className="w-20 px-2 py-0.5 text-xs font-mono border border-slate-200 rounded"
                      />
                      <span className="text-[11px] text-slate-400">× {line.quantity} {line.product.unit}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateLineQty(line.product.id, line.quantity - 1)}
                      className="p-1 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={line.quantity}
                      onChange={(e) => updateLineQty(line.product.id, Number(e.target.value) || 0)}
                      className="w-12 text-center text-xs font-mono border border-slate-200 rounded py-0.5"
                    />
                    <button
                      type="button"
                      onClick={() => updateLineQty(line.product.id, line.quantity + 1)}
                      className="p-1 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLineQty(line.product.id, 0)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Customer */}
          <div className="space-y-2.5 pt-1">
            {customers.length > 0 && (
              <select
                onChange={(e) => handleSelectCustomer(e.target.value)}
                defaultValue=""
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="">{t(lang, 'সংরক্ষিত গ্রাহক বাছুন (ঐচ্ছিক)', 'Pick saved customer (optional)')}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t(lang, 'গ্রাহকের নাম', 'Customer Name')}
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder={t(lang, 'মোবাইল নম্বর', 'Phone Number')}
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Totals */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {t(lang, 'ছাড় / ডিসকাউন্ট (৳)', 'Discount (৳)')}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {t(lang, 'ডেলিভারি চার্জ (৳)', 'Delivery Charge (৳)')}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, 'সাবটোটাল', 'Subtotal')}</span>
              <span className="font-mono">{formatBDT(subtotal, lang)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
              <span>{t(lang, 'সর্বমোট বিল', 'Grand Total')}</span>
              <span className="font-mono text-cyan-800">{formatBDT(grandTotal, lang)}</span>
            </div>
          </div>

          {/* Payment */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {t(lang, 'পেমেন্ট ধরন', 'Payment Method')}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => {
                  const m = e.target.value as PaymentMethod;
                  setPaymentMethod(m);
                  if (m !== 'due') {
                    const matched = resolveAccountByMethodOrId(accounts, m as DirectPaymentMethod);
                    if (matched) setAccountId(matched.id);
                  } else {
                    setPaidInput('0');
                  }
                }}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m][lang]}
                  </option>
                ))}
              </select>
            </div>

            {paymentMethod !== 'due' && (
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  {t(lang, 'ওয়ালেট', 'Wallet')}
                </label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {t(lang, 'জমা / পরিশোধ (৳)', 'Initial Payment (৳)')}
              </label>
              <input
                type="number"
                min="0"
                max={grandTotal}
                step="0.01"
                disabled={paymentMethod === 'due'}
                value={paymentMethod === 'due' ? '0' : paidInput}
                placeholder={String(grandTotal)}
                onChange={(e) => setPaidInput(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {t(lang, 'বিক্রয়ের তারিখ', 'Invoice Date')}
              </label>
              <input
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {dueAmount > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
              <div className="flex justify-between text-xs font-semibold text-amber-900">
                <span>{t(lang, 'বাকি থাকবে (ক্যাশ হিসেবে গণ্য হবে না):', 'Outstanding Due (Receivable):')}</span>
                <span className="font-mono">{formatBDT(dueAmount, lang)}</span>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-amber-800 mb-1">
                  {t(lang, 'বাকি আদায়ের সম্ভাব্য তারিখ', 'Due Collection Date')}
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-amber-300 rounded-lg bg-white"
                />
              </div>
            </div>
          )}

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t(lang, 'নোট (ঐচ্ছিক)', 'Note (optional)')}
            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
          />

          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? t(lang, 'মেমো তৈরি হচ্ছে...', 'Generating Invoice...')
              : t(lang, 'সেল সম্পন্ন ও মেমো তৈরি করুন', 'Complete Sale & Create Memo')}
          </button>
        </form>
      </div>
    </div>
  );
}
