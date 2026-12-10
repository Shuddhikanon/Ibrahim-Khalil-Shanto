import { useEffect, useState } from 'react';
import { Printer, Share2, X } from 'lucide-react';
import { fetchSaleLineItems } from '../lib/accountingService';
import { formatBDT, formatDateDDMMYYYY, formatQty, t } from '../lib/i18n';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type AppLanguage,
  type BusinessProfile,
  type SaleLineItem,
  type SaleMemo,
} from '../types/business';

interface MemoPrintModalProps {
  uid: string;
  lang: AppLanguage;
  business: BusinessProfile;
  sale: SaleMemo;
  onClose: () => void;
}

export function MemoPrintModal({ uid, lang, business, sale, onClose }: MemoPrintModalProps) {
  const [items, setItems] = useState<SaleLineItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchSaleLineItems(uid, sale.id)
      .then((res) => {
        if (active) setItems(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uid, sale.id]);

  const handleShare = async () => {
    const text = `${business.shopName}\nInvoice: ${sale.memoNo} | Token: ${sale.tokenNo}\nDate: ${formatDateDDMMYYYY(sale.saleDate)}\nCustomer: ${sale.customerName} (${sale.customerPhone})\nTotal: ${formatBDT(sale.totalAmount, lang)}\nPaid: ${formatBDT(sale.paidAmount, lang)}\nDue: ${formatBDT(sale.dueAmount, lang)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${business.shopName} - ${sale.memoNo}`, text });
        return;
      } catch {
        // ignore abort
      }
    }
    await navigator.clipboard.writeText(text);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="no-print px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
          <span className="text-sm font-semibold text-slate-900">
            {t(lang, 'ক্যাশ মেমো ও সার্ভিস টোকেন', 'Invoice & Token Preview')}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t(lang, 'শেয়ার', 'Share')}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t(lang, 'প্রিন্ট / PDF সেভ', 'Print / Save PDF')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="printable-memo-root" className="p-6 space-y-5 text-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{business.shopName}</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {business.address || t(lang, 'স্মার্ট হিসাব ভেরিফাইড শপ', 'Smart Hisab Business')}
                {business.phone ? ` · ${business.phone}` : ''}
              </p>
            </div>
            <div className="text-right font-mono text-xs space-y-1">
              <div className="text-sm font-bold text-cyan-800">{sale.memoNo}</div>
              <div>{t(lang, 'টোকেন:', 'Token:')} {sale.tokenNo}</div>
              <div>{t(lang, 'তারিখ:', 'Date:')} {formatDateDDMMYYYY(sale.saleDate)}</div>
            </div>
          </div>

          <div className="flex flex-wrap justify-between gap-4 text-xs bg-slate-50 rounded-lg p-3">
            <div>
              <span className="text-slate-500">{t(lang, 'গ্রাহক:', 'Customer:')}</span>{' '}
              <strong className="text-slate-900">{sale.customerName}</strong>
              {sale.customerPhone ? ` (${sale.customerPhone})` : ''}
            </div>
            <div>
              <span className="text-slate-500">{t(lang, 'অবস্থা:', 'Status:')}</span>{' '}
              <strong className="text-slate-900">
                {PAYMENT_STATUS_LABELS[sale.paymentStatus]?.[lang]} · {PAYMENT_METHOD_LABELS[sale.paymentMethod]?.[lang]}
              </strong>
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500 py-4">{t(lang, 'পণ্য লোড হচ্ছে...', 'Loading line items...')}</p>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-left">
                  <th className="py-2">{t(lang, 'পণ্য', 'Item')}</th>
                  <th className="py-2 text-right">{t(lang, 'পরিমাণ', 'Qty')}</th>
                  <th className="py-2 text-right">{t(lang, 'দর', 'Rate')}</th>
                  <th className="py-2 text-right">{t(lang, 'মোট', 'Total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 font-medium text-slate-900">{item.productName}</td>
                    <td className="py-2 text-right font-mono">
                      {formatQty(item.quantity, lang)} {item.unit}
                    </td>
                    <td className="py-2 text-right font-mono">{formatBDT(item.unitPrice, lang)}</td>
                    <td className="py-2 text-right font-mono font-semibold">{formatBDT(item.lineTotal, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="border-t border-slate-200 pt-3 space-y-1.5 text-xs max-w-xs ml-auto font-mono">
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, 'সাবটোটাল', 'Subtotal')}</span>
              <span>{formatBDT(sale.subtotal, lang)}</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>{t(lang, 'ছাড়', 'Discount')}</span>
                <span>-{formatBDT(sale.discount, lang)}</span>
              </div>
            )}
            {(sale.deliveryCharge || 0) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>{t(lang, 'ডেলিভারি চার্জ', 'Delivery')}</span>
                <span>+{formatBDT(sale.deliveryCharge || 0, lang)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-200 pt-1.5">
              <span>{t(lang, 'সর্বমোট বিল', 'Grand Total')}</span>
              <span>{formatBDT(sale.totalAmount, lang)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>{t(lang, 'পরিশোধিত', 'Paid')}</span>
              <span>{formatBDT(sale.paidAmount, lang)}</span>
            </div>
            {sale.dueAmount > 0 && (
              <div className="flex justify-between text-red-700 font-bold">
                <span>{t(lang, 'বাকি', 'Due')}</span>
                <span>{formatBDT(sale.dueAmount, lang)}</span>
              </div>
            )}
          </div>

          {sale.note && (
            <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">
              {t(lang, 'নোট:', 'Note:')} {sale.note}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
