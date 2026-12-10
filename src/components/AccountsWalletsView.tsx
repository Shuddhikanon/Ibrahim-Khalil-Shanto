import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Building2, Landmark, Plus, Smartphone, Trash2, Wallet } from 'lucide-react';
import {
  createAccountWallet,
  deleteAccountWallet,
  transferBetweenAccounts,
  updateAccountWallet,
  type ActorContext,
} from '../lib/accountingService';
import { formatBDT, formatDateDDMMYYYY, t, todayISO } from '../lib/i18n';
import type {
  AccountTransfer,
  AccountType,
  AccountWallet,
  AppLanguage,
} from '../types/business';

interface AccountsWalletsViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  accounts: AccountWallet[];
  transfers: AccountTransfer[];
}

export function AccountsWalletsView({
  uid,
  lang,
  actor,
  accounts,
  transfers,
}: AccountsWalletsViewProps) {
  const [name, setName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('custom');
  const [accountNumber, setAccountNumber] = useState('');
  const [balance, setBalance] = useState('0');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDate, setTransferDate] = useState(todayISO());
  const [transferNote, setTransferNote] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const totalLiquidity = useMemo(
    () => accounts.reduce((acc, w) => acc + (w.balance || 0), 0),
    [accounts],
  );

  const resetForm = () => {
    setName('');
    setAccountType('custom');
    setAccountNumber('');
    setBalance('0');
    setEditingId(null);
  };

  const handleSaveWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setFeedback('');
    try {
      if (editingId) {
        const existing = accounts.find((a) => a.id === editingId);
        await updateAccountWallet(
          uid,
          editingId,
          {
            name,
            accountType,
            accountNumber,
            balance: Number(balance) || 0,
            isDefault: existing?.isDefault ?? false,
          },
          actor,
        );
        setFeedback(t(lang, 'অ্যাকাউন্ট আপডেট হয়েছে।', 'Account updated.'));
      } else {
        await createAccountWallet(
          uid,
          {
            name,
            accountType,
            accountNumber,
            balance: Number(balance) || 0,
          },
          actor,
        );
        setFeedback(t(lang, 'নতুন ওয়ালেট তৈরি হয়েছে।', 'Wallet created.'));
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const fromAcc = accounts.find((a) => a.id === fromId);
    const toAcc = accounts.find((a) => a.id === toId);
    const amt = Number(transferAmount);
    if (!fromAcc || !toAcc || fromAcc.id === toAcc.id || !(amt > 0)) {
      setFeedback(t(lang, 'সঠিক অ্যাকাউন্ট ও পরিমাণ দিন।', 'Select valid source, destination, and amount.'));
      return;
    }
    setTransferBusy(true);
    setFeedback('');
    try {
      await transferBetweenAccounts(uid, fromAcc, toAcc, amt, transferDate, transferNote, actor);
      setTransferAmount('');
      setTransferNote('');
      setFeedback(t(lang, 'অ্যাকাউন্ট ট্রান্সফার সম্পন্ন (আয়-ব্যয়ে প্রভাব ফেলবে না)।', 'Transfer completed (not counted as income/expense).'));
    } finally {
      setTransferBusy(false);
    }
  };

  const getIcon = (type: AccountType) => {
    if (type === 'cash') return Wallet;
    if (type === 'bank') return Landmark;
    if (type === 'bkash' || type === 'nagad' || type === 'rocket') return Smartphone;
    return Building2;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {t(lang, 'সকল ওয়ালেট ও অ্যাকাউন্টের মোট ব্যালেন্স', 'Total Cash, Bank & Mobile Banking Balance')}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-cyan-800 mt-1">
            {formatBDT(totalLiquidity, lang)}
          </p>
        </div>
        <p className="text-xs text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg font-medium">
          {t(lang, 'ট্রান্সফার আয় বা ব্যয় হিসেবে গণ্য হয় না', 'Internal transfers never distort Income/Expense')}
        </p>
      </div>

      {feedback && (
        <div className="bg-cyan-50 border border-cyan-200 text-cyan-900 text-sm px-4 py-2.5 rounded-lg">
          {feedback}
        </div>
      )}

      {/* Wallets Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {accounts.map((acc) => {
          const Icon = getIcon(acc.accountType);
          return (
            <div key={acc.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-cyan-50 text-cyan-700 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 truncate">{acc.name}</h3>
                    <p className="text-xs text-slate-500 truncate">
                      {acc.accountType.toUpperCase()} {acc.accountNumber ? `· ${acc.accountNumber}` : ''}
                    </p>
                  </div>
                </div>
                {!acc.isDefault && (
                  <button
                    type="button"
                    onClick={() => void deleteAccountWallet(acc.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {formatBDT(acc.balance, lang)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(acc.id);
                    setName(acc.name);
                    setAccountType(acc.accountType);
                    setAccountNumber(acc.accountNumber);
                    setBalance(String(acc.balance));
                  }}
                  className="text-xs font-medium text-cyan-700 hover:underline cursor-pointer"
                >
                  {t(lang, 'সমন্বয় / এডিট', 'Adjust / Edit')}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Account Transfer Form */}
        <form onSubmit={handleTransfer} className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-cyan-700" />
            <h3 className="text-base font-semibold text-slate-900">
              {t(lang, 'অ্যাকাউন্ট ট্রান্সফার (ক্যাশ / ব্যাংক / এমএফএস)', 'Account-to-Account Transfer')}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t(lang, 'যেখান থেকে (From)', 'From Account')}
              </label>
              <select
                required
                value={fromId}
                onChange={(e) => setFromId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">{t(lang, 'নির্বাচন করুন', 'Select')}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatBDT(a.balance, lang)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t(lang, 'যেখানে যাবে (To)', 'To Account')}
              </label>
              <select
                required
                value={toId}
                onChange={(e) => setToId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">{t(lang, 'নির্বাচন করুন', 'Select')}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatBDT(a.balance, lang)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t(lang, 'টাকার পরিমাণ (৳)', 'Amount (BDT)')}
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t(lang, 'তারিখ', 'Date')}
              </label>
              <input
                type="date"
                required
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t(lang, 'নোট (ঐচ্ছিক)', 'Note')}
            </label>
            <input
              type="text"
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder={t(lang, 'যেমন: ক্যাশ থেকে ব্যাংকে জমা', 'e.g., Cash deposit to bank')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={transferBusy}
            className="w-full py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            {transferBusy ? t(lang, 'প্রসেস হচ্ছে...', 'Processing...') : t(lang, 'ট্রান্সফার সম্পন্ন করুন', 'Confirm Transfer')}
          </button>
        </form>

        {/* Add/Edit Wallet Form */}
        <form onSubmit={handleSaveWallet} className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-700" />
              <span>
                {editingId
                  ? t(lang, 'ওয়ালেট আপডেট করুন', 'Edit Wallet')
                  : t(lang, 'নতুন কাস্টম অ্যাকাউন্ট যোগ', 'Add Custom Wallet')}
              </span>
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                {t(lang, 'বাতিল', 'Cancel')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t(lang, 'অ্যাকাউন্টের নাম', 'Account Name')}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t(lang, 'যেমন: ডাচ-বাংলা ব্যাংক', 'e.g., DBBL Corporate')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t(lang, 'ধরন', 'Account Type')}
              </label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as AccountType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="cash">Cash</option>
                <option value="bank">Bank</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="rocket">Rocket</option>
                <option value="custom">Custom</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t(lang, 'অ্যাকাউন্ট / মোবাইল নম্বর', 'Account / Phone Number')}
              </label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t(lang, 'বর্তমান ব্যালেন্স (৳)', 'Balance (BDT)')}
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 disabled:opacity-50 cursor-pointer"
          >
            {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : editingId ? t(lang, 'আপডেট করুন', 'Save Changes') : t(lang, 'অ্যাকাউন্ট যোগ করুন', 'Add Account')}
          </button>
        </form>
      </div>

      {/* Transfer History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            {t(lang, 'সাম্প্রতিক ট্রান্সফার তালিকা', 'Recent Transfers')}
          </h3>
          <span className="text-xs text-slate-500 font-mono">{transfers.length}</span>
        </div>
        {transfers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {t(lang, 'এখনো কোনো ট্রান্সফার হয়নি।', 'No transfers recorded yet.')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {transfers.slice(0, 20).map((tr) => (
              <div key={tr.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {tr.fromAccountName} → {tr.toAccountName}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {formatDateDDMMYYYY(tr.transferDate)} {tr.note ? `· ${tr.note}` : ''}
                  </p>
                </div>
                <span className="text-sm font-semibold font-mono tabular-nums text-cyan-800 whitespace-nowrap shrink-0">
                  {formatBDT(tr.amount, lang)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
