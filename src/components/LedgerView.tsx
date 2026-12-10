import React, { useMemo, useState } from 'react';
import { FileImage, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  createLedgerEntry,
  deleteLedgerEntry,
  resolveAccountByMethodOrId,
  updateLedgerEntry,
  type ActorContext,
} from '../lib/accountingService';
import { formatBDT, formatDateDDMMYYYY, nowTimeHHMM, t, todayISO } from '../lib/i18n';
import {
  DIRECT_METHOD_LABELS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type AccountWallet,
  type AppLanguage,
  type BusinessProfile,
  type DirectPaymentMethod,
  type LedgerEntry,
  type LedgerType,
} from '../types/business';

interface LedgerViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  business: BusinessProfile;
  accounts: AccountWallet[];
  entries: LedgerEntry[];
}

export function LedgerView({
  uid,
  lang,
  actor,
  business,
  accounts,
  entries,
}: LedgerViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | LedgerType>('all');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<LedgerEntry | null>(null);

  const [entryType, setEntryType] = useState<LedgerType>('expense');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<DirectPaymentMethod>('cash');
  const [accountId, setAccountId] = useState('');
  const [entryDate, setEntryDate] = useState(todayISO());
  const [entryTime, setEntryTime] = useState(nowTimeHHMM());
  const [referenceNo, setReferenceNo] = useState('');
  const [receiptRef, setReceiptRef] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const incomeCategories = useMemo(
    () => Array.from(new Set([...INCOME_CATEGORIES, ...(business.customIncomeCategories || [])])),
    [business.customIncomeCategories],
  );
  const expenseCategories = useMemo(
    () => Array.from(new Set([...EXPENSE_CATEGORIES, ...(business.customExpenseCategories || [])])),
    [business.customExpenseCategories],
  );

  const activeCategories = entryType === 'income' ? incomeCategories : expenseCategories;

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of entries) {
      if (e.type === 'income') income += e.amount;
      else expense += e.amount;
    }
    return { income, expense, net: income - expense };
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.referenceNo.toLowerCase().includes(q) ||
        (e.accountName || '').toLowerCase().includes(q)
      );
    });
  }, [entries, typeFilter, search]);

  const openNew = (defaultType: LedgerType) => {
    setEditing(null);
    setEntryType(defaultType);
    setCategory(defaultType === 'income' ? incomeCategories[0] : expenseCategories[0]);
    setTitle('');
    setAmount('');
    setMethod('cash');
    const acc = resolveAccountByMethodOrId(accounts, 'cash');
    setAccountId(acc?.id || '');
    setEntryDate(todayISO());
    setEntryTime(nowTimeHHMM());
    setReferenceNo('');
    setReceiptRef('');
    setNote('');
    setShowForm(true);
  };

  const openEdit = (entry: LedgerEntry) => {
    setEditing(entry);
    setEntryType(entry.type);
    setCategory(entry.category);
    setTitle(entry.title);
    setAmount(String(entry.amount));
    setMethod(entry.method);
    setAccountId(entry.accountId || '');
    setEntryDate(entry.entryDate);
    setEntryTime(entry.entryTime || nowTimeHHMM());
    setReferenceNo(entry.referenceNo);
    setReceiptRef(entry.receiptRef || '');
    setNote(entry.note);
    setShowForm(true);
  };

  const handleReceiptPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptRef(`Receipt: ${file.name} (${Math.round(file.size / 1024)} KB)`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmt = Number(amount);
    if (!title.trim() || !(numAmt > 0)) return;
    setSaving(true);
    try {
      const payload = {
        type: entryType,
        category,
        title: title.trim(),
        amount: numAmt,
        method,
        accountId,
        entryDate,
        entryTime,
        referenceNo: referenceNo.trim(),
        receiptRef: receiptRef.trim(),
        note: note.trim(),
      };
      if (editing) {
        await updateLedgerEntry(uid, editing.id, accounts, payload, actor);
      } else {
        await createLedgerEntry(uid, accounts, payload, actor);
      }
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'মোট আয়', 'Total Income')}</p>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatBDT(totals.income, lang)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'মোট ব্যয়', 'Total Expenses')}</p>
          <p className="text-xl font-bold font-mono tabular-nums text-red-700 mt-1">
            {formatBDT(totals.expense, lang)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'নিট ব্যালেন্স', 'Net Ledger Cashflow')}</p>
          <p className={`text-xl font-bold font-mono tabular-nums mt-1 ${totals.net >= 0 ? 'text-cyan-800' : 'text-red-700'}`}>
            {formatBDT(totals.net, lang)}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'income', 'expense'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setTypeFilter(f)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === f
                  ? 'bg-cyan-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {f === 'all'
                ? t(lang, 'সকল এন্ট্রি', 'All')
                : f === 'income'
                  ? t(lang, 'আয় (Income)', 'Income')
                  : t(lang, 'ব্যয় (Expense)', 'Expense')}
            </button>
          ))}

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'বিবরণ বা খাত খুঁজুন...', 'Search ledger...')}
              className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-cyan-700"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openNew('income')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t(lang, 'নতুন আয়', 'Add Income')}</span>
          </button>
          <button
            type="button"
            onClick={() => openNew('expense')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t(lang, 'নতুন ব্যয়', 'Add Expense')}</span>
          </button>
        </div>
      </div>

      {/* Table / List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t(lang, 'কোনো আয়-ব্যয়ের রেকর্ড পাওয়া যায়নি।', 'No income or expense entries found.')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((item) => (
              <div key={item.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[11px] font-semibold uppercase tracking-wide ${
                        item.type === 'income' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {item.type === 'income' ? t(lang, 'আয়', 'INCOME') : t(lang, 'ব্যয়', 'EXPENSE')}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="text-xs font-medium text-slate-600">{item.category}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-xs text-slate-500 font-mono">
                      {formatDateDDMMYYYY(item.entryDate)} {item.entryTime || ''}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5 truncate">{item.title}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {item.accountName || DIRECT_METHOD_LABELS[item.method]?.[lang] || item.method}
                    {item.referenceNo ? ` · Ref: ${item.referenceNo}` : ''}
                    {item.receiptRef ? ` · ${item.receiptRef}` : ''}
                    {item.note ? ` · ${item.note}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-sm font-bold font-mono tabular-nums ${
                      item.type === 'income' ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {item.type === 'income' ? '+' : '-'} {formatBDT(item.amount, lang)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-1.5 text-slate-400 hover:text-cyan-700 cursor-pointer"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteLedgerEntry(uid, item, actor)}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editing
                  ? t(lang, 'এন্ট্রি এডিট করুন', 'Edit Transaction')
                  : entryType === 'income'
                    ? t(lang, 'নতুন আয় যোগ করুন', 'Record Income')
                    : t(lang, 'নতুন ব্যয় যোগ করুন', 'Record Expense')}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {(['income', 'expense'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => {
                      setEntryType(tp);
                      setCategory(tp === 'income' ? incomeCategories[0] : expenseCategories[0]);
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      entryType === tp
                        ? tp === 'income'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                          : 'bg-cyan-50 border-cyan-600 text-cyan-900'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {tp === 'income' ? t(lang, 'আয় (Income)', 'Income') : t(lang, 'ব্যয় (Expense)', 'Expense')}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t(lang, 'খাত / ক্যাটাগরি', 'Category')}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {activeCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t(lang, 'পরিমাণ (৳)', 'Amount (BDT)')}
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t(lang, 'বিবরণ / শিরোনাম', 'Description / Title')}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t(lang, 'যেমন: দোকান ভাড়া বা বিদ্যুৎ বিল', 'e.g., Shop rent or utility bill')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t(lang, 'পেমেন্ট মাধ্যম', 'Method')}
                  </label>
                  <select
                    value={method}
                    onChange={(e) => {
                      const m = e.target.value as DirectPaymentMethod;
                      setMethod(m);
                      const matched = resolveAccountByMethodOrId(accounts, m);
                      if (matched) setAccountId(matched.id);
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(Object.keys(DIRECT_METHOD_LABELS) as DirectPaymentMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {DIRECT_METHOD_LABELS[m][lang]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t(lang, 'ওয়ালেট অ্যাকাউন্ট', 'Account Wallet')}
                  </label>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatBDT(a.balance, lang)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t(lang, 'তারিখ', 'Date')}
                  </label>
                  <input
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t(lang, 'সময়', 'Time')}
                  </label>
                  <input
                    type="time"
                    value={entryTime}
                    onChange={(e) => setEntryTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t(lang, 'ভাউচার / রেফারেন্স', 'Reference')}
                  </label>
                  <input
                    type="text"
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t(lang, 'রিসিট সংযুক্তি (ঐচ্ছিক)', 'Receipt Attachment / Note')}
                </label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 shrink-0">
                    <FileImage className="w-4 h-4 text-cyan-700" />
                    <span>{t(lang, 'রিসিট বাছুন', 'Attach Receipt')}</span>
                    <input type="file" accept="image/*" onChange={handleReceiptPick} className="hidden" />
                  </label>
                  <input
                    type="text"
                    value={receiptRef}
                    onChange={(e) => setReceiptRef(e.target.value)}
                    placeholder={t(lang, 'রিসিট নম্বর বা লিংক', 'Receipt tag or URL')}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t(lang, 'অতিরিক্ত নোট', 'Notes')}
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : t(lang, 'সংরক্ষণ করুন', 'Save Entry')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
