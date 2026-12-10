import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { createParty, deleteParty, updateParty } from '../lib/accountingService';
import { formatBDT, t } from '../lib/i18n';
import type {
  AppLanguage,
  PartyProfile,
  PaymentRecord,
  SaleMemo,
  StockReceive,
} from '../types/business';

interface PartiesViewProps {
  uid: string;
  lang: AppLanguage;
  parties: PartyProfile[];
  sales: SaleMemo[];
  receives: StockReceive[];
  payments: PaymentRecord[];
}

export function PartiesView({
  uid,
  lang,
  parties,
  sales,
  receives,
  payments,
}: PartiesViewProps) {
  const [tab, setTab] = useState<'customer' | 'supplier'>('customer');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<PartyProfile | null>(null);

  const [partyType, setPartyType] = useState<'customer' | 'supplier'>('customer');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const partySummaries = useMemo(() => {
    const map = new Map<string, { billed: number; paid: number; due: number; count: number }>();
    for (const p of parties) {
      const key = `${p.partyType}:${p.name.toLowerCase()}`;
      let billed = 0;
      let due = 0;
      let paid = 0;
      let count = 0;
      if (p.partyType === 'customer') {
        for (const s of sales) {
          if (!s.isReturned && (s.customerName.toLowerCase() === p.name.toLowerCase() || (p.phone && s.customerPhone === p.phone))) {
            billed += s.totalAmount;
            paid += s.paidAmount;
            due += s.dueAmount;
            count += 1;
          }
        }
      } else {
        for (const r of receives) {
          if (r.supplierName.toLowerCase() === p.name.toLowerCase() || (p.phone && r.supplierPhone === p.phone)) {
            billed += r.totalCost;
            paid += r.paidAmount;
            due += r.dueAmount;
            count += 1;
          }
        }
      }
      map.set(key, { billed, paid, due, count });
    }
    return map;
  }, [parties, receives, sales]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parties.filter((p) => {
      if (p.partyType !== tab) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q)
      );
    });
  }, [parties, tab, search]);

  const openNew = () => {
    setEditing(null);
    setPartyType(tab);
    setName('');
    setPhone('');
    setAddress('');
    setNotes('');
    setShowModal(true);
  };

  const openEdit = (p: PartyProfile) => {
    setEditing(p);
    setPartyType(p.partyType);
    setName(p.name);
    setPhone(p.phone);
    setAddress(p.address);
    setNotes(p.notes);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await updateParty(editing.id, { partyType, name, phone, address, notes });
      } else {
        await createParty(uid, { partyType, name, phone, address, notes });
      }
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('customer')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'customer' ? 'bg-cyan-700 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {t(lang, 'গ্রাহক তালিকা', 'Customers')}
          </button>
          <button
            type="button"
            onClick={() => setTab('supplier')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'supplier' ? 'bg-cyan-700 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {t(lang, 'সাপ্লায়ার / কৃষক', 'Suppliers / Farmers')}
          </button>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'নাম বা ফোন খুঁজুন...', 'Search name or phone...')}
              className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{tab === 'customer' ? t(lang, 'নতুন গ্রাহক', 'Add Customer') : t(lang, 'নতুন সাপ্লায়ার', 'Add Supplier')}</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <Users className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-500">
            {t(lang, 'এখনো কোনো প্রোফাইল যোগ করা হয়নি।', 'No contacts saved in this directory yet.')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((p) => {
            const stats = partySummaries.get(`${p.partyType}:${p.name.toLowerCase()}`) || {
              billed: 0,
              paid: 0,
              due: 0,
              count: 0,
            };
            const payCount = payments.filter((pay) => pay.partyName.toLowerCase() === p.name.toLowerCase()).length;
            return (
              <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{p.name}</h3>
                    <p className="text-xs text-slate-500">
                      {p.phone || '—'} {p.address ? `· ${p.address}` : ''}
                    </p>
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
                      onClick={() => void deleteParty(p.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs font-mono">
                  <div>
                    <span className="text-slate-500 block font-sans">{t(lang, 'মোট লেনদেন', 'Total Volume')}</span>
                    <strong className="text-slate-900">{formatBDT(stats.billed, lang)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">{t(lang, 'বাকি / বকেয়া', 'Outstanding')}</span>
                    <strong className={stats.due > 0 ? 'text-red-700' : 'text-emerald-700'}>
                      {formatBDT(stats.due, lang)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">{t(lang, 'বিল / পেমেন্ট', 'Txns')}</span>
                    <strong className="text-slate-800">{stats.count} / {payCount}</strong>
                  </div>
                </div>

                {p.notes && <p className="text-xs text-slate-500">{p.notes}</p>}
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? t(lang, 'তথ্য আপডেট', 'Edit Contact') : t(lang, 'নতুন প্রোফাইল', 'Add Contact')}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['customer', 'supplier'] as const).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPartyType(pt)}
                  className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    partyType === pt ? 'bg-cyan-50 border-cyan-600 text-cyan-900' : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {pt === 'customer' ? t(lang, 'গ্রাহক', 'Customer') : t(lang, 'সাপ্লায়ার', 'Supplier')}
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t(lang, 'নাম', 'Full Name')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t(lang, 'মোবাইল নম্বর', 'Phone Number')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t(lang, 'ঠিকানা', 'Address')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t(lang, 'নোট (ঐচ্ছিক)', 'Notes')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer"
            >
              {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : t(lang, 'সংরক্ষণ করুন', 'Save')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
