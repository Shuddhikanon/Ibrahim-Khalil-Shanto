import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { t } from '../lib/i18n';
import type { AppLanguage } from '../types/business';

interface PWAInstallButtonProps {
  compact?: boolean;
  lang?: AppLanguage;
}

export function PWAInstallButton({ compact = false, lang = 'bn' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-700 text-white font-medium hover:bg-cyan-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-2 text-xs w-full' : 'px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{t(lang, 'ফোনে ইনস্টল করুন', 'Install App')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 py-2 text-xs w-full' : 'px-4 py-2.5 text-sm'
          }`}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>{t(lang, 'আইফোনে ইনস্টল করুন', 'Install on iPhone')}</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold text-slate-900">
                  {t(lang, 'আইফোন / আইপ্যাডে ইনস্টল', 'Install on iOS')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-sm text-slate-600 list-decimal list-inside">
                <li>{t(lang, 'Safari ব্রাউজারের Share বাটনে চাপুন।', 'Tap the Share button in Safari.')}</li>
                <li>{t(lang, 'নিচে স্ক্রল করে Add to Home Screen সিলেক্ট করুন।', 'Scroll down and tap Add to Home Screen.')}</li>
                <li>{t(lang, 'উপরের Add চাপুন।', 'Tap Add to finish.')}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-lg bg-cyan-700 py-2 text-sm font-medium text-white hover:bg-cyan-800 cursor-pointer"
              >
                {t(lang, 'বুঝেছি', 'Got it')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator({ lang = 'bn' }: { lang?: AppLanguage }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white shadow-sm">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>{t(lang, 'অফলাইন মোড — সংরক্ষিত ডেটা ও অটো-সিঙ্ক চালু', 'Offline mode — cached data & auto-sync active')}</span>
    </div>
  );
}
