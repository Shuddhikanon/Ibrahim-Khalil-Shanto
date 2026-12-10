export type AppLanguage = 'bn' | 'en';
export type UserRole = 'admin' | 'staff';

export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'rocket' | 'bank' | 'due';
export type DirectPaymentMethod = 'cash' | 'bkash' | 'nagad' | 'rocket' | 'bank';
export type AccountType = 'cash' | 'bank' | 'bkash' | 'nagad' | 'rocket' | 'custom';
export type PaymentStatus = 'paid' | 'partial' | 'due' | 'returned';
export type TokenStatus = 'queued' | 'ready' | 'delivered' | 'cancelled';
export type LedgerType = 'income' | 'expense';
export type CourierStatus =
  | 'ORDER CREATED'
  | 'READY'
  | 'HANDED OVER'
  | 'IN TRANSIT'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETURNED';

export type NavSection =
  | 'dashboard'
  | 'pos'
  | 'sales'
  | 'couriers'
  | 'inventory'
  | 'receive'
  | 'manufacturing'
  | 'parties'
  | 'wallets'
  | 'payments'
  | 'ledger'
  | 'employees'
  | 'reports'
  | 'ai'
  | 'settings';

export interface BusinessProfile {
  id: string;
  ownerId: string;
  shopName: string;
  ownerName: string;
  phone: string;
  address: string;
  memoPrefix: string;
  tokenPrefix: string;
  nextMemoSeq: number;
  nextTokenSeq: number;
  language?: AppLanguage;
  activeRole?: UserRole;
  pinHash?: string;
  customIncomeCategories?: string[];
  customExpenseCategories?: string[];
  customCouriers?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AccountWallet {
  id: string;
  ownerId: string;
  name: string;
  accountType: AccountType;
  accountNumber: string;
  balance: number;
  isDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AccountTransfer {
  id: string;
  ownerId: string;
  fromAccountId: string;
  fromAccountName: string;
  toAccountId: string;
  toAccountName: string;
  amount: number;
  transferDate: string;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PartyProfile {
  id: string;
  ownerId: string;
  partyType: 'customer' | 'supplier';
  name: string;
  phone: string;
  address: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  purchasePrice: number;
  salePrice: number;
  wholesalePrice?: number;
  stockQty: number;
  reorderLevel: number;
  batchNumber?: string;
  expiryDate?: string;
  damagedQty?: number;
  imageUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StockReceive {
  id: string;
  ownerId: string;
  receiveNo: string;
  supplierName: string;
  supplierPhone: string;
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: PaymentMethod;
  accountId?: string;
  receivedDate: string;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SaleMemo {
  id: string;
  ownerId: string;
  memoNo: string;
  tokenNo: string;
  customerName: string;
  customerPhone: string;
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  discount: number;
  deliveryCharge?: number;
  totalAmount: number;
  cogsTotal?: number;
  paidAmount: number;
  dueAmount: number;
  dueDate?: string;
  paymentMethod: PaymentMethod;
  accountId?: string;
  paymentStatus: PaymentStatus;
  tokenStatus: TokenStatus;
  isReturned?: boolean;
  saleDate: string;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SaleLineItem {
  id: string;
  ownerId: string;
  saleId: string;
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  lineTotal: number;
  createdAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  ownerId: string;
  paymentNo: string;
  direction: 'in' | 'out';
  referenceType: 'sale' | 'receive' | 'general' | 'courier' | 'salary';
  referenceId: string;
  referenceNo: string;
  partyName: string;
  partyPhone: string;
  amount: number;
  method: DirectPaymentMethod;
  accountId?: string;
  paymentDate: string;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LedgerEntry {
  id: string;
  ownerId: string;
  type: LedgerType;
  category: string;
  title: string;
  amount: number;
  method: DirectPaymentMethod;
  accountId?: string;
  accountName?: string;
  entryDate: string;
  entryTime?: string;
  referenceNo: string;
  receiptRef?: string;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CourierShipment {
  id: string;
  ownerId: string;
  orderId: string;
  saleId?: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  productDetails: string;
  productValue: number;
  courierProvider: string;
  consignmentId: string;
  bookingDate: string;
  deliveryDate?: string;
  deliveryCharge: number;
  codAmount: number;
  codCharge: number;
  expectedSettlement: number;
  actualReceived: number;
  settlementDate?: string;
  isSettled: boolean;
  returnRestocked: boolean;
  status: CourierStatus;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ManufacturingBatch {
  id: string;
  ownerId: string;
  batchNo: string;
  productId: string;
  productName: string;
  supplierName: string;
  productionDate: string;
  rawMaterialNote: string;
  rawMaterialCost: number;
  laborCost: number;
  utilityCost: number;
  packagingCost: number;
  totalCost: number;
  producedQty: number;
  costPerUnit: number;
  estimatedSaleValue: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Employee {
  id: string;
  ownerId: string;
  name: string;
  roleTitle: string;
  phone: string;
  monthlySalary: number;
  advancePaid: number;
  totalPaid: number;
  joinedDate: string;
  status: 'active' | 'inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  ownerId: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: unknown;
}

export const FIELD_LIMITS = {
  shopName: 120,
  ownerName: 100,
  phone: 30,
  address: 250,
  prefix: 12,
  productName: 120,
  sku: 40,
  category: 60,
  unit: 20,
  supplierName: 120,
  customerName: 120,
  partyName: 120,
  title: 150,
  note: 300,
  referenceNo: 40,
  itemsSummary: 500,
  accountName: 80,
  accountNumber: 60,
  courierProvider: 60,
  consignmentId: 80,
  batchNumber: 60,
  imageUrl: 500,
  roleTitle: 80,
  auditSummary: 400,
} as const;

export const DEFAULT_COURIER_PROVIDERS = [
  'Pathao',
  'Steadfast',
  'RedX',
  'Sundarban',
  'SA Paribahan',
];

export const COURIER_STATUSES: CourierStatus[] = [
  'ORDER CREATED',
  'READY',
  'HANDED OVER',
  'IN TRANSIT',
  'DELIVERED',
  'FAILED',
  'RETURNED',
];

export const INCOME_CATEGORIES = [
  'পণ্য বিক্রয়',
  'বাকি আদায়',
  'কুরিয়ার COD সেটেলমেন্ট',
  'সার্ভিস চার্জ',
  'কমিশন আয়',
  'অন্যান্য আয়',
];

export const EXPENSE_CATEGORIES = [
  'পণ্য ক্রয়',
  'সাপ্লায়ার পেমেন্ট',
  'দোকান ভাড়া',
  'বিদ্যুৎ ও গ্যাস',
  'কর্মচারী বেতন',
  'পরিবহন ও কুরিয়ার',
  'প্যাকেজিং ও মেরামত',
  'উৎপাদন খরচ',
  'অন্যান্য ব্যয়',
];

export const PRODUCT_UNITS = ['পিস', 'কেজি', 'লিটার', 'বক্স', 'প্যাকেট', 'ডজন', 'বস্তা', 'মিটার'];

export const PRODUCT_CATEGORIES = [
  'মুদি ও খাদ্যপণ্য',
  'ইলেকট্রনিক্স',
  'পোশাক ও গার্মেন্টস',
  'কসমেটিকস',
  'হার্ডওয়্যার',
  'স্টেশনারি',
  'ফার্মেসি',
  'উৎপাদিত পণ্য',
  'অন্যান্য',
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, { bn: string; en: string }> = {
  cash: { bn: 'নগদ ক্যাশ', en: 'Cash' },
  bkash: { bn: 'বিকাশ', en: 'bKash' },
  nagad: { bn: 'নগদ', en: 'Nagad' },
  rocket: { bn: 'রকেট', en: 'Rocket' },
  bank: { bn: 'ব্যাংক', en: 'Bank' },
  due: { bn: 'বাকি', en: 'Credit / Due' },
};

export const DIRECT_METHOD_LABELS: Record<DirectPaymentMethod, { bn: string; en: string }> = {
  cash: { bn: 'নগদ ক্যাশ', en: 'Cash' },
  bkash: { bn: 'বিকাশ', en: 'bKash' },
  nagad: { bn: 'নগদ', en: 'Nagad' },
  rocket: { bn: 'রকেট', en: 'Rocket' },
  bank: { bn: 'ব্যাংক', en: 'Bank' },
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, { bn: string; en: string }> = {
  paid: { bn: 'পরিশোধিত', en: 'PAID' },
  partial: { bn: 'আংশিক পরিশোধ', en: 'PARTIALLY PAID' },
  due: { bn: 'বাকি', en: 'PENDING' },
  returned: { bn: 'রিটার্ন / বাতিল', en: 'RETURNED' },
};

export const TOKEN_STATUS_LABELS: Record<TokenStatus, { bn: string; en: string }> = {
  queued: { bn: 'অপেক্ষমাণ', en: 'Queued' },
  ready: { bn: 'প্রস্তুত', en: 'Ready' },
  delivered: { bn: 'হস্তান্তরিত', en: 'Delivered' },
  cancelled: { bn: 'বাতিল', en: 'Cancelled' },
};

export const COURIER_STATUS_LABELS: Record<CourierStatus, { bn: string; en: string }> = {
  'ORDER CREATED': { bn: 'অর্ডার তৈরি', en: 'ORDER CREATED' },
  READY: { bn: 'প্রস্তুত', en: 'READY' },
  'HANDED OVER': { bn: 'হস্তান্তরিত', en: 'HANDED OVER' },
  'IN TRANSIT': { bn: 'পথে আছে', en: 'IN TRANSIT' },
  DELIVERED: { bn: 'ডেলিভার্ড', en: 'DELIVERED' },
  FAILED: { bn: 'ব্যর্থ', en: 'FAILED' },
  RETURNED: { bn: 'রিটার্নড', en: 'RETURNED' },
};
