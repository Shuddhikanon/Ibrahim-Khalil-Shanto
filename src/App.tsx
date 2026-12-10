import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  BarChart3,
  BookOpenCheck,
  Boxes,
  Factory,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  PackagePlus,
  Plus,
  ReceiptText,
  Settings,
  ShoppingCart,
  Sparkles,
  Truck,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AccountsWalletsView } from './components/AccountsWalletsView';
import { AIAssistantView } from './components/AIAssistantView';
import { AuthGate } from './components/AuthGate';
import { CourierView } from './components/CourierView';
import { DashboardView } from './components/DashboardView';
import { EmployeesView } from './components/EmployeesView';
import { InventoryView } from './components/InventoryView';
import { LedgerView } from './components/LedgerView';
import { ManufacturingView } from './components/ManufacturingView';
import { MemoPrintModal } from './components/MemoPrintModal';
import { PartiesView } from './components/PartiesView';
import { PaymentsView } from './components/PaymentsView';
import { PinLockModal } from './components/PinLockModal';
import { PosSaleView } from './components/PosSaleView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ReportsView } from './components/ReportsView';
import { SalesMemoView } from './components/SalesMemoView';
import { SettingsView } from './components/SettingsView';
import { StockReceiveView } from './components/StockReceiveView';
import {
  ensureBusinessProfile,
  ensureDefaultAccounts,
  updateBusinessProfile,
  type ActorContext,
} from './lib/accountingService';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOutAccount,
} from './lib/firebase';
import { getTimestampMillis, t } from './lib/i18n';
import type {
  AccountTransfer,
  AccountWallet,
  AppLanguage,
  AuditLog,
  BusinessProfile,
  CourierShipment,
  Employee,
  LedgerEntry,
  ManufacturingBatch,
  NavSection,
  PartyProfile,
  PaymentRecord,
  Product,
  SaleMemo,
  StockReceive,
} from './types/business';

const NAV_ITEMS: {
  id: NavSection;
  bn: string;
  en: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', bn: 'ড্যাশবোর্ড', en: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos', bn: 'নতুন সেল ও টোকেন', en: 'New Sale / POS', icon: ShoppingCart },
  { id: 'sales', bn: 'সেল, বাকি ও মেমো', en: 'Sales & Credit Dues', icon: ReceiptText },
  { id: 'couriers', bn: 'কুরিয়ার ও COD', en: 'Courier & COD', icon: Truck },
  { id: 'inventory', bn: 'স্টক ও পণ্য', en: 'Inventory', icon: Boxes },
  { id: 'receive', bn: 'স্টক রিসিভ', en: 'Stock Receive', icon: PackagePlus },
  { id: 'manufacturing', bn: 'উৎপাদন (Factory)', en: 'Manufacturing', icon: Factory },
  { id: 'parties', bn: 'গ্রাহক ও সাপ্লায়ার', en: 'Customers & Suppliers', icon: Users },
  { id: 'wallets', bn: 'ওয়ালেট ও ট্রান্সফার', en: 'Accounts & Wallets', icon: Landmark },
  { id: 'payments', bn: 'পেমেন্ট কালেকশন', en: 'Payments', icon: Wallet },
  { id: 'ledger', bn: 'আয়-ব্যয় খাতা', en: 'Income & Expense', icon: BookOpenCheck },
  { id: 'employees', bn: 'কর্মচারী ও বেতন', en: 'Employees', icon: UserCheck },
  { id: 'reports', bn: 'রিপোর্ট ও বিশ্লেষণ', en: 'Reports & Export', icon: BarChart3 },
  { id: 'ai', bn: 'স্মার্ট এআই (AI)', en: 'AI Assistant', icon: Sparkles },
  { id: 'settings', bn: 'সেটিংস ও নিরাপত্তা', en: 'Settings & Security', icon: Settings },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [pinUnlocked, setPinUnlocked] = useState(false);

  const [accounts, setAccounts] = useState<AccountWallet[]>([]);
  const [transfers, setTransfers] = useState<AccountTransfer[]>([]);
  const [parties, setParties] = useState<PartyProfile[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [receives, setReceives] = useState<StockReceive[]>([]);
  const [sales, setSales] = useState<SaleMemo[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [couriers, setCouriers] = useState<CourierShipment[]>([]);
  const [batches, setBatches] = useState<ManufacturingBatch[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [section, setSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [preselectedReceiveProductId, setPreselectedReceiveProductId] = useState<string | null>(null);
  const [printingSale, setPrintingSale] = useState<SaleMemo | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setBusiness(null);
        setPinUnlocked(false);
        setAccounts([]);
        setTransfers([]);
        setParties([]);
        setProducts([]);
        setReceives([]);
        setSales([]);
        setPayments([]);
        setLedgerEntries([]);
        setCouriers([]);
        setBatches([]);
        setEmployees([]);
        setAuditLogs([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;
    let active = true;
    setDataLoading(true);

    Promise.all([
      ensureBusinessProfile(uid, user?.displayName),
      ensureDefaultAccounts(uid),
    ])
      .then(([profile]) => {
        if (active) setBusiness(profile);
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'businesses', uid),
        (snap) => {
          if (snap.exists()) {
            setBusiness({ id: snap.id, ...(snap.data() as Omit<BusinessProfile, 'id'>) });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `businesses/${uid}`),
      ),
    );

    const bindCollection = <T extends { id: string; createdAt?: unknown }>(
      colName: string,
      maxDocs: number,
      setter: (items: T[]) => void,
      customSort?: (a: T, b: T) => number,
    ) => {
      const unsub = onSnapshot(
        query(collection(db, colName), where('ownerId', '==', uid), limit(maxDocs)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) })) as T[];
          if (customSort) list.sort(customSort);
          else list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
          setter(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, colName),
      );
      unsubs.push(unsub);
    };

    bindCollection<AccountWallet>('accounts', 30, setAccounts, (a, b) =>
      Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name),
    );
    bindCollection<AccountTransfer>('accountTransfers', 100, setTransfers);
    bindCollection<PartyProfile>('parties', 150, setParties);
    bindCollection<Product>('products', 200, setProducts);
    bindCollection<StockReceive>('stockReceives', 150, setReceives);
    bindCollection<SaleMemo>('sales', 200, setSales);
    bindCollection<PaymentRecord>('payments', 200, setPayments);
    bindCollection<LedgerEntry>('ledgerEntries', 250, setLedgerEntries, (a, b) => {
      const cmp = b.entryDate.localeCompare(a.entryDate);
      return cmp !== 0 ? cmp : getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
    });
    bindCollection<CourierShipment>('couriers', 150, setCouriers);
    bindCollection<ManufacturingBatch>('manufacturingBatches', 100, setBatches);
    bindCollection<Employee>('employees', 100, setEmployees);
    bindCollection<AuditLog>('auditLogs', 100, setAuditLogs);

    return () => {
      active = false;
      for (const u of unsubs) u();
    };
  }, [authReady, uid, user?.displayName]);

  const lang: AppLanguage = business?.language || 'bn';
  const actor: ActorContext = useMemo(
    () => ({
      email: user?.email || '',
      role: business?.activeRole || 'admin',
    }),
    [business?.activeRole, user?.email],
  );

  const currentNav = useMemo(
    () => NAV_ITEMS.find((n) => n.id === section) || NAV_ITEMS[0],
    [section],
  );

  const handleToggleLanguage = async () => {
    if (!uid || !business) return;
    const next: AppLanguage = lang === 'bn' ? 'en' : 'bn';
    await updateBusinessProfile(uid, {
      shopName: business.shopName,
      ownerName: business.ownerName,
      phone: business.phone,
      address: business.address,
      memoPrefix: business.memoPrefix,
      tokenPrefix: business.tokenPrefix,
      language: next,
    });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">Loading Smart Hisab...</div>
      </div>
    );
  }

  if (!user || !uid) {
    return <AuthGate />;
  }

  if (dataLoading || !business) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl px-8 py-6 text-center space-y-2">
          <p className="text-base font-semibold text-slate-900">
            স্মার্ট হিসাব প্রস্তুত হচ্ছে...
          </p>
          <p className="text-xs text-slate-500">Syncing wallets, stock & ledgers</p>
        </div>
      </div>
    );
  }

  const needsPinUnlock = Boolean(business.pinHash) && !pinUnlocked;

  const handleNavigate = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  const handleGoToReceive = (productId: string) => {
    setPreselectedReceiveProductId(productId);
    setSection('receive');
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="px-5 py-4 border-b border-slate-200">
          <div className="text-base font-bold tracking-tight text-slate-900 truncate">
            {business.shopName}
          </div>
          <div className="text-xs text-cyan-800 font-medium truncate mt-0.5">
            Smart Hisab · {actor.role.toUpperCase()}
          </div>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-cyan-50 text-cyan-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-700' : 'text-slate-400'}`} />
                <span className="truncate">{lang === 'en' ? item.en : item.bn}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-slate-200 space-y-2">
          <PWAInstallButton compact lang={lang} />
          <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
          <button
            type="button"
            onClick={() => signOutAccount()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t(lang, 'লগআউট', 'Sign Out')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-bold text-slate-900 truncate">{business.shopName}</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2 text-xs font-semibold rounded-lg ${
                      active ? 'bg-cyan-50 text-cyan-800' : 'text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{lang === 'en' ? item.en : item.bn}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-2.5">
              <PWAInstallButton compact lang={lang} />
              <button
                type="button"
                onClick={() => signOutAccount()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t(lang, 'লগআউট', 'Sign Out')}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              {lang === 'en' ? currentNav.en : currentNav.bn}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleToggleLanguage()}
              className="px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('pos')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-cyan-700 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-cyan-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'নতুন সেল', 'New Sale')}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              lang={lang}
              business={business}
              accounts={accounts}
              products={products}
              sales={sales}
              receives={receives}
              ledgerEntries={ledgerEntries}
              couriers={couriers}
              onNavigate={handleNavigate}
              onPrintSale={(s) => setPrintingSale(s)}
            />
          )}

          {section === 'pos' && (
            <PosSaleView
              uid={uid}
              lang={lang}
              actor={actor}
              business={business}
              accounts={accounts}
              products={products}
              parties={parties}
              recentSales={sales}
              onPrintSale={(s) => setPrintingSale(s)}
            />
          )}

          {section === 'sales' && (
            <SalesMemoView
              uid={uid}
              lang={lang}
              actor={actor}
              accounts={accounts}
              sales={sales}
              payments={payments}
              onPrintSale={(s) => setPrintingSale(s)}
              onGoToPos={() => handleNavigate('pos')}
            />
          )}

          {section === 'couriers' && (
            <CourierView
              uid={uid}
              lang={lang}
              actor={actor}
              business={business}
              accounts={accounts}
              products={products}
              sales={sales}
              couriers={couriers}
            />
          )}

          {section === 'inventory' && (
            <InventoryView
              uid={uid}
              lang={lang}
              actor={actor}
              products={products}
              onGoToReceive={handleGoToReceive}
            />
          )}

          {section === 'receive' && (
            <StockReceiveView
              uid={uid}
              lang={lang}
              actor={actor}
              accounts={accounts}
              products={products}
              parties={parties}
              receives={receives}
              preselectedProductId={preselectedReceiveProductId}
            />
          )}

          {section === 'manufacturing' && (
            <ManufacturingView
              uid={uid}
              lang={lang}
              actor={actor}
              accounts={accounts}
              products={products}
              batches={batches}
            />
          )}

          {section === 'parties' && (
            <PartiesView
              uid={uid}
              lang={lang}
              parties={parties}
              sales={sales}
              receives={receives}
              payments={payments}
            />
          )}

          {section === 'wallets' && (
            <AccountsWalletsView
              uid={uid}
              lang={lang}
              actor={actor}
              accounts={accounts}
              transfers={transfers}
            />
          )}

          {section === 'payments' && (
            <PaymentsView
              uid={uid}
              lang={lang}
              actor={actor}
              accounts={accounts}
              payments={payments}
              sales={sales}
              receives={receives}
            />
          )}

          {section === 'ledger' && (
            <LedgerView
              uid={uid}
              lang={lang}
              actor={actor}
              business={business}
              accounts={accounts}
              entries={ledgerEntries}
            />
          )}

          {section === 'employees' && (
            <EmployeesView
              uid={uid}
              lang={lang}
              actor={actor}
              accounts={accounts}
              employees={employees}
            />
          )}

          {section === 'reports' && (
            <ReportsView
              lang={lang}
              business={business}
              accounts={accounts}
              products={products}
              sales={sales}
              receives={receives}
              ledgerEntries={ledgerEntries}
              couriers={couriers}
              batches={batches}
            />
          )}

          {section === 'ai' && (
            <AIAssistantView
              uid={uid}
              lang={lang}
              actor={actor}
              accounts={accounts}
              products={products}
              sales={sales}
              ledgerEntries={ledgerEntries}
              couriers={couriers}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              uid={uid}
              lang={lang}
              actor={actor}
              business={business}
              hasData={products.length > 0 || sales.length > 0}
              accounts={accounts}
              auditLogs={auditLogs}
              backupSnapshot={{
                products,
                sales,
                receives,
                payments,
                ledgerEntries,
                couriers,
                batches,
                employees,
                parties,
              }}
            />
          )}
        </main>
      </div>

      {printingSale && (
        <MemoPrintModal
          uid={uid}
          lang={lang}
          business={business}
          sale={printingSale}
          onClose={() => setPrintingSale(null)}
        />
      )}

      {needsPinUnlock && (
        <PinLockModal
          expectedHash={business.pinHash || ''}
          shopName={business.shopName}
          lang={lang}
          onUnlock={() => setPinUnlocked(true)}
        />
      )}

      <OfflineIndicator lang={lang} />
    </div>
  );
}
