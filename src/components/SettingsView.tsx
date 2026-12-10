import React, { useState } from 'react';
import { Database, Download, History, LockKeyhole, Plus, Save, Shield, Trash2 } from 'lucide-react';
import {
  seedSampleBusinessData,
  updateBusinessProfile,
  type ActorContext,
} from '../lib/accountingService';
import { formatDateDDMMYYYY, hashPin, t } from '../lib/i18n';
import type {
  AccountWallet,
  AppLanguage,
  AuditLog,
  BusinessProfile,
  CourierShipment,
  Employee,
  LedgerEntry,
  ManufacturingBatch,
  PartyProfile,
  PaymentRecord,
  Product,
  SaleMemo,
  StockReceive,
  UserRole,
} from '../types/business';

interface SettingsViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  business: BusinessProfile;
  hasData: boolean;
  accounts: AccountWallet[];
  auditLogs: AuditLog[];
  backupSnapshot: {
    products: Product[];
    sales: SaleMemo[];
    receives: StockReceive[];
    payments: PaymentRecord[];
    ledgerEntries: LedgerEntry[];
    couriers: CourierShipment[];
    batches: ManufacturingBatch[];
    employees: Employee[];
    parties: PartyProfile[];
  };
}

export function SettingsView({
  uid,
  lang,
  actor,
  business,
  hasData,
  accounts,
  auditLogs,
  backupSnapshot,
}: SettingsViewProps) {
  const [tab, setTab] = useState<'general' | 'security' | 'categories' | 'audit'>('general');

  const [shopName, setShopName] = useState(business.shopName);
  const [ownerName, setOwnerName] = useState(business.ownerName);
  const [phone, setPhone] = useState(business.phone);
  const [address, setAddress] = useState(business.address);
  const [memoPrefix, setMemoPrefix] = useState(business.memoPrefix);
  const [tokenPrefix, setTokenPrefix] = useState(business.tokenPrefix);
  const [selectedLang, setSelectedLang] = useState<AppLanguage>(business.language || 'bn');
  const [activeRole, setActiveRole] = useState<UserRole>(business.activeRole || 'admin');

  const [newPin, setNewPin] = useState('');
  const [customIncome, setCustomIncome] = useState<string[]>(business.customIncomeCategories || []);
  const [customExpense, setCustomExpense] = useState<string[]>(business.customExpenseCategories || []);
  const [customCouriers, setCustomCouriers] = useState<string[]>(business.customCouriers || []);
  const [newCatInput, setNewCatInput] = useState('');
  const [newCourierInput, setNewCourierInput] = useState('');

  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [msg, setMsg] = useState('');

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await updateBusinessProfile(uid, {
        shopName,
        ownerName,
        phone,
        address,
        memoPrefix,
        tokenPrefix,
        language: selectedLang,
        activeRole,
        customIncomeCategories: customIncome,
        customExpenseCategories: customExpense,
        customCouriers,
      });
      setMsg(t(lang, 'সেটিংস সংরক্ষিত হয়েছে।', 'Settings saved.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSavePin = async (clear = false) => {
    setSaving(true);
    setMsg('');
    try {
      const pinHash = clear ? '' : await hashPin(newPin);
      await updateBusinessProfile(uid, {
        shopName,
        ownerName,
        phone,
        address,
        memoPrefix,
        tokenPrefix,
        pinHash,
      });
      setNewPin('');
      setMsg(
        clear
          ? t(lang, 'পিন লক বন্ধ করা হয়েছে।', 'PIN lock removed.')
          : t(lang, 'নিরাপত্তা পিন সক্রিয় হয়েছে।', 'Security PIN enabled.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleBackupJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      business,
      accounts,
      ...backupSnapshot,
      auditLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-hisab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSeed = async () => {
    setSeeding(true);
    setMsg('');
    try {
      await seedSampleBusinessData(uid, business, accounts, actor);
      setMsg(t(lang, 'নমুনা ডেটা লোড হয়েছে।', 'Sample business data loaded.'));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm px-4 py-2.5 rounded-lg">
          {msg}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap gap-1.5">
        {([
          ['general', t(lang, 'দোকান ও ভাষা', 'General & Language')],
          ['security', t(lang, 'পিন লক, রোল ও ব্যাকআপ', 'Security & Backup')],
          ['categories', t(lang, 'কাস্টম খাত ও কুরিয়ার', 'Categories & Couriers')],
          ['audit', t(lang, 'অডিট লগ', 'Audit History')],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === key ? 'bg-cyan-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'general' && (
        <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'ব্যবসার নাম', 'Business Name')}</label>
              <input type="text" required value={shopName} onChange={(e) => setShopName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'স্বত্বাধিকারী', 'Owner Name')}</label>
              <input type="text" required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'মোবাইল', 'Phone')}</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'ভাষা (Language)', 'Language')}</label>
              <select value={selectedLang} onChange={(e) => setSelectedLang(e.target.value as AppLanguage)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="bn">বাংলা (Bengali — Default)</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'ঠিকানা', 'Address')}</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'মেমো প্রিফিক্স', 'Invoice Prefix')}</label>
              <input type="text" required value={memoPrefix} onChange={(e) => setMemoPrefix(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'টোকেন প্রিফিক্স', 'Token Prefix')}</label>
              <input type="text" required value={tokenPrefix} onChange={(e) => setTokenPrefix(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
          </div>

          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer">
            <Save className="w-4 h-4" />
            <span>{t(lang, 'সেটিংস সংরক্ষণ করুন', 'Save Settings')}</span>
          </button>
        </form>
      )}

      {tab === 'security' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <LockKeyhole className="w-4 h-4 text-cyan-700" />
              <span>{t(lang, 'পিন লক ও রোল নিয়ন্ত্রণ', 'PIN Lock & Access Role')}</span>
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{t(lang, 'অ্যাক্টিভ রোল', 'Active Operator Role')}</label>
              <div className="flex gap-2">
                <select value={activeRole} onChange={(e) => setActiveRole(e.target.value as UserRole)} className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  <option value="admin">Admin (Full Access)</option>
                  <option value="staff">Staff (POS & Operations)</option>
                </select>
                <button type="button" onClick={() => void handleSaveSettings()} className="px-4 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg cursor-pointer">
                  {t(lang, 'আপডেট', 'Update')}
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <label className="block text-xs font-medium text-slate-600">
                {business.pinHash
                  ? t(lang, 'নতুন পিন সেট বা রিসেট করুন', 'Change or Remove Security PIN')
                  : t(lang, '৪-৬ সংখ্যার নিরাপত্তা পিন সেট করুন', 'Set 4-6 Digit Security PIN')}
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="****"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={newPin.length < 4 || saving}
                  onClick={() => void handleSavePin(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>{t(lang, 'পিন সেট করুন', 'Enable PIN')}</span>
                </button>
                {business.pinHash && (
                  <button
                    type="button"
                    onClick={() => void handleSavePin(true)}
                    className="px-4 py-2 border border-red-200 text-red-700 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {t(lang, 'পিন সরান', 'Remove PIN')}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-cyan-700" />
              <span>{t(lang, 'ব্যাকআপ ও নমুনা ডেটা', 'Backup Export & Demo Data')}</span>
            </h3>
            <p className="text-xs text-slate-600">
              {t(
                lang,
                'আপনার সকল ইনভয়েস, স্টক, ওয়ালেট, কুরিয়ার ও অডিট লগ এক ক্লিকে JSON ফাইলে ব্যাকআপ নিন।',
                'Export your complete business accounting records as a portable JSON backup file.',
              )}
            </p>
            <button
              type="button"
              onClick={handleBackupJSON}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t(lang, 'সম্পূর্ণ JSON ব্যাকআপ ডাউনলোড', 'Download Full JSON Backup')}</span>
            </button>

            {!hasData && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeed()}
                className="w-full py-2.5 border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold rounded-lg hover:bg-emerald-100 cursor-pointer"
              >
                {seeding ? t(lang, 'লোড হচ্ছে...', 'Loading...') : t(lang, 'নমুনা ব্যবসার ডেটা লোড করুন', 'Load Sample Business Data')}
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">{t(lang, 'কাস্টম আয়-ব্যয় খাত', 'Custom Income/Expense Categories')}</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCatInput}
                onChange={(e) => setNewCatInput(e.target.value)}
                placeholder={t(lang, 'নতুন খাতের নাম...', 'New category name...')}
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newCatInput.trim()) return;
                  setCustomExpense((p) => Array.from(new Set([...p, newCatInput.trim()])));
                  setCustomIncome((p) => Array.from(new Set([...p, newCatInput.trim()])));
                  setNewCatInput('');
                }}
                className="px-3 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {customExpense.map((c) => (
                <div key={c} className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-lg">
                  <span>{c}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomExpense((p) => p.filter((x) => x !== c));
                      setCustomIncome((p) => p.filter((x) => x !== c));
                    }}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => void handleSaveSettings()} className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg cursor-pointer">
              {t(lang, 'ক্যাটাগরি সেভ করুন', 'Save Categories')}
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">{t(lang, 'কাস্টম কুরিয়ার কোম্পানি', 'Custom Courier Providers')}</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCourierInput}
                onChange={(e) => setNewCourierInput(e.target.value)}
                placeholder={t(lang, 'কুরিয়ারের নাম...', 'Courier name...')}
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newCourierInput.trim()) return;
                  setCustomCouriers((p) => Array.from(new Set([...p, newCourierInput.trim()])));
                  setNewCourierInput('');
                }}
                className="px-3 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {customCouriers.map((c) => (
                <div key={c} className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-lg">
                  <span>{c}</span>
                  <button type="button" onClick={() => setCustomCouriers((p) => p.filter((x) => x !== c))} className="text-slate-400 hover:text-red-600 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => void handleSaveSettings()} className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg cursor-pointer">
              {t(lang, 'কুরিয়ার সেভ করুন', 'Save Couriers')}
            </button>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-cyan-700" />
              <span>{t(lang, 'অপরিবর্তনীয় অডিট ইতিহাস', 'Immutable Audit Log')}</span>
            </h3>
            <span className="text-xs font-mono text-slate-500">{auditLogs.length}</span>
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">{t(lang, 'কোনো অডিট রেকর্ড নেই।', 'No audit logs yet.')}</div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="px-5 py-3 flex items-start justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{log.summary}</p>
                    <p className="text-slate-500 mt-0.5">
                      {log.action} · {log.entityType} · {log.actorEmail} ({log.actorRole})
                    </p>
                  </div>
                  <span className="font-mono text-slate-400 shrink-0">
                    {log.createdAt && typeof (log.createdAt as { toDate?: () => Date }).toDate === 'function'
                      ? formatDateDDMMYYYY((log.createdAt as { toDate: () => Date }).toDate().toISOString().slice(0, 10))
                      : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
