import React, { useState } from 'react';
import { LockKeyhole, ShieldCheck } from 'lucide-react';
import { hashPin, t } from '../lib/i18n';
import type { AppLanguage } from '../types/business';

interface PinLockModalProps {
  expectedHash: string;
  shopName: string;
  lang: AppLanguage;
  onUnlock: () => void;
}

export function PinLockModal({ expectedHash, shopName, lang, onUnlock }: PinLockModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setChecking(true);
    try {
      const digest = await hashPin(pin);
      if (digest === expectedHash) {
        onUnlock();
      } else {
        setError(t(lang, 'পিন নম্বর সঠিক নয়।', 'Incorrect PIN.'));
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center shrink-0">
            <LockKeyhole className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 truncate">{shopName}</h2>
            <p className="text-xs text-slate-500">
              {t(lang, 'নিরাপত্তা পিন দিয়ে আনলক করুন', 'Enter security PIN to unlock')}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder={t(lang, '৪-৬ সংখ্যার পিন দিন', 'Enter 4-6 digit PIN')}
            className="w-full px-4 py-3 text-center text-xl font-mono tracking-[0.4em] border border-slate-300 rounded-xl focus:outline-none focus:border-cyan-700"
          />

          {error && (
            <p className="text-xs font-medium text-red-600 text-center">{error}</p>
          )}

          <button
            type="submit"
            disabled={checking || pin.length < 4}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-cyan-700 text-white text-sm font-semibold rounded-xl hover:bg-cyan-800 disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{t(lang, 'আনলক করুন', 'Unlock')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
