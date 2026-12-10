import React, { useMemo, useState } from 'react';
import { Factory } from 'lucide-react';
import { createManufacturingBatch, type ActorContext } from '../lib/accountingService';
import { formatBDT, formatDateDDMMYYYY, formatQty, t, todayISO } from '../lib/i18n';
import {
  DIRECT_METHOD_LABELS,
  type AccountWallet,
  type AppLanguage,
  type DirectPaymentMethod,
  type ManufacturingBatch,
  type Product,
} from '../types/business';

interface ManufacturingViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  accounts: AccountWallet[];
  products: Product[];
  batches: ManufacturingBatch[];
}

export function ManufacturingView({
  uid,
  lang,
  actor,
  accounts,
  products,
  batches,
}: ManufacturingViewProps) {
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [batchNo, setBatchNo] = useState(`MFG-${Date.now().toString().slice(-4)}`);
  const [supplierName, setSupplierName] = useState('');
  const [productionDate, setProductionDate] = useState(todayISO());
  const [rawMaterialNote, setRawMaterialNote] = useState('');
  const [rawMaterialCost, setRawMaterialCost] = useState('0');
  const [laborCost, setLaborCost] = useState('0');
  const [utilityCost, setUtilityCost] = useState('0');
  const [packagingCost, setPackagingCost] = useState('0');
  const [producedQty, setProducedQty] = useState('1');
  const [deductMethod, setDeductMethod] = useState<DirectPaymentMethod | 'none'>('cash');
  const [accountId, setAccountId] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedProduct = products.find((p) => p.id === productId) || products[0];

  const previewTotalCost =
    (Number(rawMaterialCost) || 0) +
    (Number(laborCost) || 0) +
    (Number(utilityCost) || 0) +
    (Number(packagingCost) || 0);
  const qtyNum = Math.max(0.01, Number(producedQty) || 1);
  const previewUnitCost = previewTotalCost / qtyNum;

  const summary = useMemo(() => {
    const totalProdCost = batches.reduce((s, b) => s + b.totalCost, 0);
    const totalEstValue = batches.reduce((s, b) => s + b.estimatedSaleValue, 0);
    return {
      totalProdCost,
      totalEstValue,
      estProfit: totalEstValue - totalProdCost,
    };
  }, [batches]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setSaving(true);
    try {
      await createManufacturingBatch(
        uid,
        selectedProduct,
        accounts,
        {
          batchNo,
          supplierName: supplierName.trim() || t(lang, 'স্থানীয় কৃষক / সাপ্লায়ার', 'Local Farmer / Supplier'),
          productionDate,
          rawMaterialNote,
          rawMaterialCost: Number(rawMaterialCost) || 0,
          laborCost: Number(laborCost) || 0,
          utilityCost: Number(utilityCost) || 0,
          packagingCost: Number(packagingCost) || 0,
          producedQty: qtyNum,
          deductMethod,
          accountId: accountId || undefined,
        },
        actor,
      );
      setBatchNo(`MFG-${Date.now().toString().slice(-4)}`);
      setRawMaterialNote('');
      setRawMaterialCost('0');
      setLaborCost('0');
      setUtilityCost('0');
      setPackagingCost('0');
      setProducedQty('1');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t(lang, 'মোট উৎপাদন ব্যয়', 'Total Production Cost')}</p>
          <p className="text-xl font-bold font-mono text-slate-900 mt-1">{formatBDT(summary.totalProdCost, lang)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t(lang, 'উৎপাদিত পণ্যের বিক্রয় মূল্য', 'Est. Output Value')}</p>
          <p className="text-xl font-bold font-mono text-cyan-800 mt-1">{formatBDT(summary.totalEstValue, lang)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t(lang, 'ব্যাচ-ভিত্তিক সম্ভাব্য লাভ', 'Est. Batch Margin')}</p>
          <p className={`text-xl font-bold font-mono mt-1 ${summary.estProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
            {formatBDT(summary.estProfit, lang)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Factory className="w-4 h-4 text-cyan-700" />
            <span>{t(lang, 'নতুন উৎপাদন ব্যাচ এন্ট্রি', 'New Production Batch')}</span>
          </h3>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t(lang, 'তৈরিকৃত ফিনিশড পণ্য (স্টক অটো আপডেট হবে)', 'Finished Product (auto-restocked)')}
            </label>
            <select
              required
              value={selectedProduct?.id || ''}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <input type="text" required value={batchNo} onChange={(e) => setBatchNo(e.target.value)} placeholder={t(lang, 'ব্যাচ নম্বর', 'Batch No')} className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            <input type="date" required value={productionDate} onChange={(e) => setProductionDate(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>

          <input type="text" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} placeholder={t(lang, 'কৃষক / কাঁচামাল সাপ্লায়ারের নাম', 'Farmer / Raw Material Supplier')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input type="text" value={rawMaterialNote} onChange={(e) => setRawMaterialNote(e.target.value)} placeholder={t(lang, 'কাঁচামাল ব্যবহারের বিবরণ', 'Raw material consumption details')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'কাঁচামাল খরচ (৳)', 'Raw Material (৳)')}</label>
              <input type="number" min="0" step="0.01" value={rawMaterialCost} onChange={(e) => setRawMaterialCost(e.target.value)} className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'শ্রমিক মজুরি (৳)', 'Labor Cost (৳)')}</label>
              <input type="number" min="0" step="0.01" value={laborCost} onChange={(e) => setLaborCost(e.target.value)} className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'গ্যাস ও বিদ্যুৎ (৳)', 'Gas & Electricity (৳)')}</label>
              <input type="number" min="0" step="0.01" value={utilityCost} onChange={(e) => setUtilityCost(e.target.value)} className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'প্যাকেজিং খরচ (৳)', 'Packaging Cost (৳)')}</label>
              <input type="number" min="0" step="0.01" value={packagingCost} onChange={(e) => setPackagingCost(e.target.value)} className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'উৎপাদিত পরিমাণ', 'Produced Qty')}</label>
              <input type="number" min="0.01" step="0.01" required value={producedQty} onChange={(e) => setProducedQty(e.target.value)} className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">{t(lang, 'খরচের মাধ্যম', 'Cost Payment')}</label>
              <select value={deductMethod} onChange={(e) => setDeductMethod(e.target.value as DirectPaymentMethod | 'none')} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="none">{t(lang, 'ওয়ালেট কাটবে না', 'No Wallet Deduction')}</option>
                {(Object.keys(DIRECT_METHOD_LABELS) as DirectPaymentMethod[]).map((m) => (
                  <option key={m} value={m}>{DIRECT_METHOD_LABELS[m][lang]}</option>
                ))}
              </select>
            </div>
          </div>

          {deductMethod !== 'none' && (
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1 font-mono">
            <div className="flex justify-between">
              <span className="text-slate-600 font-sans">{t(lang, 'মোট ব্যাচ খরচ:', 'Batch Total Cost:')}</span>
              <strong>{formatBDT(previewTotalCost, lang)}</strong>
            </div>
            <div className="flex justify-between text-cyan-800">
              <span className="font-sans">{t(lang, 'প্রতি একক উৎপাদন খরচ:', 'Cost Per Unit:')}</span>
              <strong>{formatBDT(previewUnitCost, lang)}</strong>
            </div>
          </div>

          <button type="submit" disabled={saving || !selectedProduct} className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 disabled:opacity-50 cursor-pointer">
            {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : t(lang, 'ব্যাচ ও স্টক যুক্ত করুন', 'Save Batch & Update Stock')}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">{t(lang, 'উৎপাদন ব্যাচ ও লাভ-ক্ষতি', 'Manufacturing Batches & P&L')}</h3>
            <span className="text-xs font-mono text-slate-500">{batches.length}</span>
          </div>
          {batches.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">{t(lang, 'কোনো উৎপাদন ব্যাচ তৈরি হয়নি।', 'No manufacturing batches recorded.')}</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {batches.map((b) => {
                const profit = b.estimatedSaleValue - b.totalCost;
                return (
                  <div key={b.id} className="px-5 py-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {b.productName} · <span className="font-mono text-cyan-800">{b.batchNo}</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {b.supplierName} · {formatDateDDMMYYYY(b.productionDate)} · {t(lang, 'উৎপাদন:', 'Qty:')} {formatQty(b.producedQty, lang)}
                        </p>
                      </div>
                      <div className="text-right font-mono text-xs shrink-0">
                        <div className="font-bold text-slate-900">{t(lang, 'খরচ:', 'Cost:')} {formatBDT(b.totalCost, lang)}</div>
                        <div className="text-cyan-700">{t(lang, 'একক:', 'Unit:')} {formatBDT(b.costPerUnit, lang)}</div>
                        <div className={profit >= 0 ? 'text-emerald-700 font-bold' : 'text-red-700 font-bold'}>
                          {t(lang, 'লাভ:', 'P&L:')} {formatBDT(profit, lang)}
                        </div>
                      </div>
                    </div>
                    {b.rawMaterialNote && <p className="text-xs text-slate-500">{b.rawMaterialNote}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
