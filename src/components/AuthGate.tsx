import { useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Boxes,
  ReceiptText,
  ShieldCheck,
  Truck,
  Wallet,
} from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'লগইন সম্পন্ন হয়নি।';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col justify-between">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-8 h-8 rounded-lg bg-cyan-700 text-white font-bold flex items-center justify-center text-sm">
              SH
            </span>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              Smart Hisab <span className="text-cyan-700 font-semibold">· স্মার্ট হিসাব</span>
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <span className="whitespace-nowrap shrink-0">আয়-ব্যয় ও ওয়ালেট</span>
            <span className="whitespace-nowrap shrink-0">ইনভয়েস ও বাকি</span>
            <span className="whitespace-nowrap shrink-0">কুরিয়ার COD</span>
            <span className="whitespace-nowrap shrink-0">স্টক ও উৎপাদন</span>
          </nav>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={loading}
            className="px-4 py-2 bg-cyan-700 text-white text-sm font-medium rounded-lg hover:bg-cyan-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'প্রবেশ হচ্ছে...' : 'গুগল দিয়ে প্রবেশ'}
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto w-full px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-sm font-semibold text-cyan-700">
            ব্যবসায়িক ও ব্যক্তিগত হিসাবের সম্পূর্ণ স্মার্ট সমাধান
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 leading-tight [text-wrap:balance]">
            আয়-ব্যয়, বাকি আদায়, কুরিয়ার COD ও স্টক — সব হিসাব এক প্ল্যাটফর্মে
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            ক্যাশ, ব্যাংক, বিকাশ, নগদ ও রকেট ওয়ালেট, ক্রেডিট ইনভয়েস ও ওভারডিউ অ্যালার্ট, কুরিয়ার পার্সেল সেটেলমেন্ট, উৎপাদন খরচ, কর্মচারী বেতন এবং স্মার্ট এআই অ্যাসিস্ট্যান্ট — অফলাইনেও নির্ভুল সিঙ্কসহ।
          </p>

          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg px-4 py-3">
              {errorMsg}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={loading}
              className="inline-flex items-center gap-2.5 px-6 py-3 bg-cyan-700 text-white text-base font-medium rounded-lg hover:bg-cyan-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              <span>{loading ? 'অপেক্ষা করুন...' : 'আপনার স্মার্ট হিসাব খুলুন'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <PWAInstallButton />
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>অফলাইন ক্যাশ + ক্লাউড ব্যাকআপ সুরক্ষিত</span>
            </div>
          </div>
          <OfflineIndicator />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          <div className="p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-cyan-50 text-cyan-700 flex items-center justify-center shrink-0">
              <ReceiptText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">সেল, বাকি ও ইনভয়েস মেমো</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                মাল্টি-প্রোডাক্ট ইনভয়েস, ডিসকাউন্ট, ডেলিভারি চার্জ, বাকি আদায় ও সেল রিটার্ন।
              </p>
            </div>
          </div>

          <div className="p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">কুরিয়ার ও COD সেটেলমেন্ট</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                পাঠাও, স্টেডফাস্ট, রেডএক্স, সুন্দরবনসহ সব কুরিয়ারের COD ও রিটার্ন হিসাব।
              </p>
            </div>
          </div>

          <div className="p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-cyan-50 text-cyan-700 flex items-center justify-center shrink-0">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">স্টক ও উৎপাদন ব্যাচ কস্টিং</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                পাইকারি ও খুচরা মূল্য, মেয়াদ, ড্যামেজ ও ব্যাচ-ভিত্তিক উৎপাদন খরচ।
              </p>
            </div>
          </div>

          <div className="p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">মাল্টি-ওয়ালেট ও ট্রান্সফার</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                ক্যাশ, ব্যাংক, বিকাশ, নগদ ও রকেট ব্যালেন্স এবং নিজস্ব অ্যাকাউন্ট ট্রান্সফার।
              </p>
            </div>
          </div>

          <div className="p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-cyan-50 text-cyan-700 flex items-center justify-center shrink-0">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">রিপোর্ট ও এআই বিশ্লেষণ</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                দৈনিক, মাসিক ও বার্ষিক লাভ-ক্ষতি, CSV/PDF রিপোর্ট এবং রিসিট স্ক্যানিং।
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Smart Hisab (স্মার্ট হিসাব) · BDT ৳ · DD-MM-YYYY</span>
          <span>আয়-ব্যয় · ওয়ালেট · ইনভয়েস · কুরিয়ার COD · স্টক · উৎপাদন</span>
        </div>
      </footer>
    </div>
  );
}
