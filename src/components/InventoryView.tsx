import React, { useMemo, useState } from 'react';
import { AlertTriangle, Boxes, PackagePlus, Pencil, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import {
  adjustProductStock,
  createProduct,
  deleteProduct,
  recordProductDamage,
  updateProduct,
  type ActorContext,
} from '../lib/accountingService';
import { formatBDT, formatDateDDMMYYYY, formatQty, t } from '../lib/i18n';
import {
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  type AppLanguage,
  type Product,
} from '../types/business';

interface InventoryViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  products: Product[];
  onGoToReceive: (productId: string) => void;
}

export function InventoryView({
  uid,
  lang,
  actor,
  products,
  onGoToReceive,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState(PRODUCT_CATEGORIES[0]);
  const [unit, setUnit] = useState(PRODUCT_UNITS[0]);
  const [purchasePrice, setPurchasePrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [stockQty, setStockQty] = useState('0');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);

  // Stock adjustment / damage modal
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustMode, setAdjustMode] = useState<'adjust' | 'damage'>('adjust');
  const [adjustVal, setAdjustVal] = useState('');
  const [adjustNote, setAdjustNote] = useState('');

  const valuation = useMemo(() => {
    const costValue = products.reduce((s, p) => s + Math.max(0, p.stockQty) * p.purchasePrice, 0);
    const retailValue = products.reduce((s, p) => s + Math.max(0, p.stockQty) * p.salePrice, 0);
    const lowCount = products.filter((p) => p.stockQty <= p.reorderLevel).length;
    return { costValue, retailValue, lowCount };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (onlyLowStock && p.stockQty > p.reorderLevel) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.batchNumber || '').toLowerCase().includes(q)
      );
    });
  }, [products, onlyLowStock, search]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setSku('');
    setCategory(PRODUCT_CATEGORIES[0]);
    setUnit(PRODUCT_UNITS[0]);
    setPurchasePrice('');
    setSalePrice('');
    setWholesalePrice('');
    setStockQty('0');
    setReorderLevel('5');
    setBatchNumber('');
    setExpiryDate('');
    setImageUrl('');
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setSku(p.sku);
    setCategory(p.category);
    setUnit(p.unit);
    setPurchasePrice(String(p.purchasePrice));
    setSalePrice(String(p.salePrice));
    setWholesalePrice(String(p.wholesalePrice ?? p.salePrice));
    setStockQty(String(p.stockQty));
    setReorderLevel(String(p.reorderLevel));
    setBatchNumber(p.batchNumber || '');
    setExpiryDate(p.expiryDate || '');
    setImageUrl(p.imageUrl || '');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        sku: sku.trim(),
        category,
        unit,
        purchasePrice: Number(purchasePrice) || 0,
        salePrice: Number(salePrice) || 0,
        wholesalePrice: Number(wholesalePrice || salePrice) || 0,
        stockQty: Number(stockQty) || 0,
        reorderLevel: Number(reorderLevel) || 0,
        batchNumber: batchNumber.trim(),
        expiryDate: expiryDate.trim(),
        damagedQty: editing?.damagedQty || 0,
        imageUrl: imageUrl.trim(),
      };
      if (editing) {
        await updateProduct(editing.id, payload);
      } else {
        await createProduct(uid, payload);
      }
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const val = Number(adjustVal);
    if (!Number.isFinite(val) || val < 0) return;
    setSaving(true);
    try {
      if (adjustMode === 'damage') {
        await recordProductDamage(uid, adjustTarget, val, adjustNote, actor);
      } else {
        await adjustProductStock(uid, adjustTarget, val, adjustNote, actor);
      }
      setAdjustTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t(lang, 'স্টক ক্রয় মূল্য (Valuation)', 'Inventory Cost Value')}</p>
          <p className="text-xl font-bold font-mono text-cyan-800 mt-1">{formatBDT(valuation.costValue, lang)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t(lang, 'সম্ভাব্য বিক্রয় মূল্য', 'Potential Retail Value')}</p>
          <p className="text-xl font-bold font-mono text-emerald-700 mt-1">{formatBDT(valuation.retailValue, lang)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t(lang, 'কম স্টক সতর্কতা', 'Low Stock Alerts')}</p>
          <p className={`text-xl font-bold font-mono mt-1 ${valuation.lowCount > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {valuation.lowCount} {t(lang, 'টি পণ্য', 'Items')}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'পণ্য, SKU বা ব্যাচ খুঁজুন...', 'Search name, SKU, batch...')}
              className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyLowStock(!onlyLowStock)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
              onlyLowStock
                ? 'bg-red-50 border-red-300 text-red-700'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t(lang, 'শুধু কম স্টক', 'Low Stock Only')} ({valuation.lowCount})
          </button>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t(lang, 'নতুন পণ্য যোগ', 'Add Product')}</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <Boxes className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-500">{t(lang, 'কোনো পণ্য পাওয়া যায়নি।', 'No products found.')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((p) => {
            const low = p.stockQty <= p.reorderLevel;
            return (
              <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-cyan-50 text-cyan-700 flex items-center justify-center shrink-0 font-bold text-sm">
                        {p.name.slice(0, 2)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 truncate">{p.name}</h3>
                      <p className="text-xs text-slate-500 truncate">
                        {p.sku || 'No SKU'} · {p.category}
                        {p.batchNumber ? ` · Batch: ${p.batchNumber}` : ''}
                      </p>
                      {p.expiryDate && (
                        <p className="text-[11px] text-amber-700 font-mono">
                          {t(lang, 'মেয়াদ:', 'Exp:')} {formatDateDDMMYYYY(p.expiryDate)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`text-sm font-bold font-mono ${low ? 'text-red-700' : 'text-emerald-700'}`}>
                      {formatQty(p.stockQty, lang)} {p.unit}
                    </span>
                    {low && (
                      <div className="flex items-center justify-end gap-1 text-[11px] text-red-600 font-medium">
                        <AlertTriangle className="w-3 h-3" />
                        <span>{t(lang, 'কম স্টক', 'Low')}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs font-mono bg-slate-50 rounded-lg p-2.5">
                  <div>
                    <span className="text-slate-500 block font-sans">{t(lang, 'ক্রয়', 'Cost')}</span>
                    <strong>{formatBDT(p.purchasePrice, lang)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">{t(lang, 'খুচরা', 'Retail')}</span>
                    <strong className="text-cyan-800">{formatBDT(p.salePrice, lang)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">{t(lang, 'পাইকারি', 'Wholesale')}</span>
                    <strong>{formatBDT(p.wholesalePrice ?? p.salePrice, lang)}</strong>
                  </div>
                </div>

                {(p.damagedQty || 0) > 0 && (
                  <p className="text-xs text-red-600 font-mono">
                    {t(lang, 'নষ্ট / ড্যামেজ রেকর্ড:', 'Recorded Damage:')} {formatQty(p.damagedQty || 0, lang)} {p.unit}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onGoToReceive(p.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-lg hover:bg-emerald-100 cursor-pointer"
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      <span>{t(lang, 'স্টক রিসিভ', 'Receive')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustTarget(p);
                        setAdjustMode('adjust');
                        setAdjustVal(String(p.stockQty));
                        setAdjustNote('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{t(lang, 'সমন্বয় / ড্যামেজ', 'Adjust / Damage')}</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="p-1.5 text-slate-400 hover:text-cyan-700 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteProduct(p.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-3.5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? t(lang, 'পণ্য এডিট', 'Edit Product') : t(lang, 'নতুন পণ্য যোগ', 'Add Product')}
              </h3>
              <button type="button" onClick={() => setShowForm(false)} className="cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder={t(lang, 'পণ্যের নাম', 'Product Name')} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU / Code" className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={unit} onChange={(e) => setUnit(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {PRODUCT_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'ক্রয়মূল্য (৳)', 'Purchase')}</label>
                <input type="number" min="0" step="0.01" required value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'খুচরা মূল্য (৳)', 'Retail')}</label>
                <input type="number" min="0" step="0.01" required value={salePrice} onChange={(e) => setSalePrice(e.target.value)} className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'পাইকারি মূল্য (৳)', 'Wholesale')}</label>
                <input type="number" min="0" step="0.01" value={wholesalePrice} onChange={(e) => setWholesalePrice(e.target.value)} className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'বর্তমান স্টক', 'Stock Qty')}</label>
                <input type="number" min="0" step="0.01" required value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'সর্বনিম্ন স্টক সতর্কতা', 'Min Stock Alert')}</label>
                <input type="number" min="0" step="0.01" required value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-lg" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input type="text" value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} placeholder={t(lang, 'ব্যাচ নম্বর (ঐচ্ছিক)', 'Batch Number')} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <div>
                <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} title={t(lang, 'মেয়াদ উত্তীর্ণ তারিখ', 'Expiry Date')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
            </div>

            <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder={t(lang, 'পণ্যের ছবির URL (ঐচ্ছিক)', 'Product Image URL (optional)')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />

            <button type="submit" disabled={saving} className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer">
              {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : t(lang, 'পণ্য সংরক্ষণ করুন', 'Save Product')}
            </button>
          </form>
        </div>
      )}

      {/* Stock Adjustment & Damage Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleAdjustSubmit} className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{adjustTarget.name}</h3>
              <button type="button" onClick={() => setAdjustTarget(null)} className="cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setAdjustMode('adjust');
                  setAdjustVal(String(adjustTarget.stockQty));
                }}
                className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  adjustMode === 'adjust' ? 'bg-cyan-50 border-cyan-600 text-cyan-900' : 'border-slate-200 text-slate-600'
                }`}
              >
                {t(lang, 'স্টক সমন্বয়', 'Stock Adjust')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdjustMode('damage');
                  setAdjustVal('1');
                }}
                className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  adjustMode === 'damage' ? 'bg-red-50 border-red-500 text-red-800' : 'border-slate-200 text-slate-600'
                }`}
              >
                {t(lang, 'ড্যামেজ / নষ্ট রেকর্ড', 'Record Damage')}
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {adjustMode === 'adjust'
                  ? t(lang, `নতুন মোট স্টক (${adjustTarget.unit})`, `New Stock Qty (${adjustTarget.unit})`)
                  : t(lang, `নষ্ট হওয়া পরিমাণ (${adjustTarget.unit})`, `Damaged Qty (${adjustTarget.unit})`)}
              </label>
              <input type="number" min="0" step="0.01" required value={adjustVal} onChange={(e) => setAdjustVal(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <input type="text" value={adjustNote} onChange={(e) => setAdjustNote(e.target.value)} placeholder={t(lang, 'কারণ / নোট', 'Reason / Note')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <button type="submit" disabled={saving} className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer">
              {t(lang, 'নিশ্চিত করুন', 'Apply')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
