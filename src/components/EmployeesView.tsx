import React, { useState } from 'react';
import { Banknote, Plus, Trash2, UserCheck, X } from 'lucide-react';
import {
  createEmployee,
  deleteEmployee,
  payEmployeeSalaryOrAdvance,
  resolveAccountByMethodOrId,
  type ActorContext,
} from '../lib/accountingService';
import { formatBDT, formatDateDDMMYYYY, t, todayISO } from '../lib/i18n';
import {
  DIRECT_METHOD_LABELS,
  type AccountWallet,
  type AppLanguage,
  type DirectPaymentMethod,
  type Employee,
} from '../types/business';

interface EmployeesViewProps {
  uid: string;
  lang: AppLanguage;
  actor: ActorContext;
  accounts: AccountWallet[];
  employees: Employee[];
}

export function EmployeesView({
  uid,
  lang,
  actor,
  accounts,
  employees,
}: EmployeesViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [monthlySalary, setMonthlySalary] = useState('');
  const [joinedDate, setJoinedDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  const [payingEmp, setPayingEmp] = useState<Employee | null>(null);
  const [payType, setPayType] = useState<'salary' | 'advance'>('salary');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<DirectPaymentMethod>('cash');
  const [payAccId, setPayAccId] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payNote, setPayNote] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await createEmployee(uid, {
        name: name.trim(),
        roleTitle: roleTitle.trim() || 'Sales Staff',
        phone: phone.trim(),
        monthlySalary: Number(monthlySalary) || 0,
        joinedDate,
      });
      setShowAdd(false);
      setName('');
      setRoleTitle('');
      setPhone('');
      setMonthlySalary('');
    } finally {
      setSaving(false);
    }
  };

  const openPayout = (emp: Employee, type: 'salary' | 'advance') => {
    setPayingEmp(emp);
    setPayType(type);
    const due = Math.max(0, emp.monthlySalary - emp.advancePaid);
    setPayAmount(type === 'salary' ? String(due || emp.monthlySalary) : '');
    setPayMethod('cash');
    const acc = resolveAccountByMethodOrId(accounts, 'cash');
    setPayAccId(acc?.id || '');
    setPayDate(todayISO());
    setPayNote('');
  };

  const handlePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingEmp) return;
    const amt = Number(payAmount);
    if (!(amt > 0)) return;
    setSaving(true);
    try {
      await payEmployeeSalaryOrAdvance(
        uid,
        payingEmp,
        accounts,
        payType,
        amt,
        payMethod,
        payAccId || undefined,
        payDate,
        payNote,
        actor,
      );
      setPayingEmp(null);
    } finally {
      setSaving(false);
    }
  };

  const totalPayroll = employees.reduce((s, e) => s + (e.status === 'active' ? e.monthlySalary : 0), 0);
  const totalPaidAll = employees.reduce((s, e) => s + e.totalPaid, 0);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-6">
          <div>
            <p className="text-xs text-slate-500">{t(lang, 'মাসিক বেতন বাজেট', 'Monthly Payroll')}</p>
            <p className="text-lg font-bold font-mono text-slate-900">{formatBDT(totalPayroll, lang)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t(lang, 'সর্বমোট পরিশোধিত', 'Total Disbursed')}</p>
            <p className="text-lg font-bold font-mono text-cyan-800">{formatBDT(totalPaidAll, lang)}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t(lang, 'নতুন কর্মচারী যোগ', 'Add Employee')}</span>
        </button>
      </div>

      {employees.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <UserCheck className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-500">{t(lang, 'কোনো কর্মচারী প্রোফাইল নেই।', 'No employees added yet.')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {employees.map((emp) => {
            const salaryDue = Math.max(0, emp.monthlySalary - emp.advancePaid);
            return (
              <div key={emp.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{emp.name}</h3>
                    <p className="text-xs text-slate-500">
                      {emp.roleTitle} {emp.phone ? `· ${emp.phone}` : ''} · {t(lang, 'যোগদান:', 'Joined:')} {formatDateDDMMYYYY(emp.joinedDate)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteEmployee(emp.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-lg p-2.5 text-xs font-mono">
                  <div>
                    <span className="text-slate-500 block font-sans">{t(lang, 'মাসিক বেতন', 'Salary')}</span>
                    <strong>{formatBDT(emp.monthlySalary, lang)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">{t(lang, 'অগ্রিম', 'Advance')}</span>
                    <strong className="text-amber-700">{formatBDT(emp.advancePaid, lang)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">{t(lang, 'বেতন বাকি', 'Est. Due')}</span>
                    <strong className="text-cyan-800">{formatBDT(salaryDue, lang)}</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-500 font-mono">
                    {t(lang, 'মোট প্রদান:', 'Paid Total:')} {formatBDT(emp.totalPaid, lang)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openPayout(emp, 'advance')}
                      className="px-2.5 py-1.5 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      {t(lang, 'অগ্রিম দিন', 'Advance')}
                    </button>
                    <button
                      type="button"
                      onClick={() => openPayout(emp, 'salary')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 cursor-pointer"
                    >
                      <Banknote className="w-3.5 h-3.5" />
                      <span>{t(lang, 'বেতন প্রদান', 'Pay Salary')}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Employee Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{t(lang, 'নতুন কর্মচারী', 'Add Employee')}</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder={t(lang, 'নাম', 'Full Name')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <div className="grid grid-cols-2 gap-3">
              <input type="text" required value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder={t(lang, 'পদবি', 'Role / Position')} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t(lang, 'ফোন', 'Phone')} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="number" min="0" required value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} placeholder={t(lang, 'মাসিক বেতন (৳)', 'Monthly Salary')} className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
              <input type="date" required value={joinedDate} onChange={(e) => setJoinedDate(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <button type="submit" disabled={saving} className="w-full py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 cursor-pointer">
              {t(lang, 'কর্মচারী সংরক্ষণ করুন', 'Save Employee')}
            </button>
          </form>
        </div>
      )}

      {/* Payout Modal */}
      {payingEmp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handlePayout} className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {payType === 'advance' ? t(lang, 'অগ্রিম প্রদান', 'Pay Advance') : t(lang, 'বেতন প্রদান', 'Pay Salary')} · {payingEmp.name}
              </h3>
              <button type="button" onClick={() => setPayingEmp(null)} className="cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="number" min="1" step="0.01" required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder={t(lang, 'পরিমাণ (৳)', 'Amount')} className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
              <input type="date" required value={payDate} onChange={(e) => setPayDate(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={payMethod}
                onChange={(e) => {
                  const m = e.target.value as DirectPaymentMethod;
                  setPayMethod(m);
                  const acc = resolveAccountByMethodOrId(accounts, m);
                  if (acc) setPayAccId(acc.id);
                }}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(Object.keys(DIRECT_METHOD_LABELS) as DirectPaymentMethod[]).map((m) => (
                  <option key={m} value={m}>{DIRECT_METHOD_LABELS[m][lang]}</option>
                ))}
              </select>
              <select value={payAccId} onChange={(e) => setPayAccId(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <input type="text" value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder={t(lang, 'নোট', 'Note')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <button type="submit" disabled={saving} className="w-full py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 cursor-pointer">
              {t(lang, 'পেমেন্ট নিশ্চিত করুন', 'Confirm Payout')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
