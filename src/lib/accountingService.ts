import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { createSafeId, nowTimeHHMM, todayISO } from './i18n';
import {
  FIELD_LIMITS,
  type AccountType,
  type AccountWallet,
  type AppLanguage,
  type BusinessProfile,
  type CourierShipment,
  type CourierStatus,
  type DirectPaymentMethod,
  type Employee,
  type LedgerEntry,
  type LedgerType,
  type ManufacturingBatch,
  type PartyProfile,
  type PaymentMethod,
  type Product,
  type SaleLineItem,
  type SaleMemo,
  type StockReceive,
  type TokenStatus,
  type UserRole,
} from '../types/business';

export interface ActorContext {
  email: string;
  role: UserRole;
}

function clampStr(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

function clampNum(val: number, min = 0, max = 1000000000): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Number(val.toFixed(2))));
}

function addAuditToBatch(
  batch: WriteBatch,
  uid: string,
  actor: ActorContext,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
): void {
  const logId = createSafeId('aud');
  batch.set(doc(db, 'auditLogs', logId), {
    ownerId: uid,
    actorEmail: clampStr(actor.email, 120),
    actorRole: actor.role,
    action: clampStr(action, 60),
    entityType: clampStr(entityType, 60),
    entityId: clampStr(entityId, 128),
    summary: clampStr(summary, FIELD_LIMITS.auditSummary) || action,
    createdAt: serverTimestamp(),
  });
}

export function resolveAccountByMethodOrId(
  accounts: AccountWallet[],
  method: DirectPaymentMethod,
  accountId?: string,
): AccountWallet | undefined {
  if (accountId) {
    const exact = accounts.find((a) => a.id === accountId);
    if (exact) return exact;
  }
  return (
    accounts.find((a) => a.accountType === method) ||
    accounts.find((a) => a.isDefault) ||
    accounts[0]
  );
}

export async function ensureBusinessProfile(
  uid: string,
  displayName?: string | null,
): Promise<BusinessProfile> {
  const path = `businesses/${uid}`;
  try {
    const ref = doc(db, 'businesses', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Omit<BusinessProfile, 'id'>;
      return { id: snap.id, ...data };
    }

    const initial: Omit<BusinessProfile, 'id'> = {
      ownerId: uid,
      shopName: 'আমার ব্যবসা প্রতিষ্ঠান',
      ownerName: clampStr(displayName || 'স্বত্বাধিকারী', FIELD_LIMITS.ownerName) || 'স্বত্বাধিকারী',
      phone: '',
      address: '',
      memoPrefix: 'MEM',
      tokenPrefix: 'TKN',
      nextMemoSeq: 1001,
      nextTokenSeq: 1,
      language: 'bn',
      activeRole: 'admin',
      pinHash: '',
      customIncomeCategories: [],
      customExpenseCategories: [],
      customCouriers: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, initial);
    return { id: uid, ...initial };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureDefaultAccounts(uid: string): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'accounts'), where('ownerId', '==', uid), limit(1)),
    );
    if (!snap.empty) return;

    const batch = writeBatch(db);
    const defaults: { name: string; accountType: AccountType; number: string; isDefault: boolean }[] = [
      { name: 'ক্যাশ বক্স (Cash)', accountType: 'cash', number: 'Main Cash', isDefault: true },
      { name: 'ব্যাংক অ্যাকাউন্ট (Bank)', accountType: 'bank', number: 'Primary Bank', isDefault: true },
      { name: 'বিকাশ (bKash)', accountType: 'bkash', number: 'Merchant/Personal', isDefault: true },
      { name: 'নগদ (Nagad)', accountType: 'nagad', number: 'Merchant/Personal', isDefault: true },
      { name: 'রকেট (Rocket)', accountType: 'rocket', number: 'DBBL Mobile', isDefault: true },
    ];

    for (const d of defaults) {
      const id = createSafeId('acc');
      batch.set(doc(db, 'accounts', id), {
        ownerId: uid,
        name: d.name,
        accountType: d.accountType,
        accountNumber: d.number,
        balance: 0,
        isDefault: d.isDefault,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'accounts');
  }
}

export async function updateBusinessProfile(
  uid: string,
  updates: {
    shopName: string;
    ownerName: string;
    phone: string;
    address: string;
    memoPrefix: string;
    tokenPrefix: string;
    language?: AppLanguage;
    activeRole?: UserRole;
    pinHash?: string;
    customIncomeCategories?: string[];
    customExpenseCategories?: string[];
    customCouriers?: string[];
  },
): Promise<void> {
  const path = `businesses/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      shopName: clampStr(updates.shopName, FIELD_LIMITS.shopName) || 'আমার ব্যবসা প্রতিষ্ঠান',
      ownerName: clampStr(updates.ownerName, FIELD_LIMITS.ownerName) || 'স্বত্বাধিকারী',
      phone: clampStr(updates.phone, FIELD_LIMITS.phone),
      address: clampStr(updates.address, FIELD_LIMITS.address),
      memoPrefix: clampStr(updates.memoPrefix, FIELD_LIMITS.prefix).toUpperCase() || 'MEM',
      tokenPrefix: clampStr(updates.tokenPrefix, FIELD_LIMITS.prefix).toUpperCase() || 'TKN',
      updatedAt: serverTimestamp(),
    };
    if (updates.language) payload.language = updates.language;
    if (updates.activeRole) payload.activeRole = updates.activeRole;
    if (typeof updates.pinHash === 'string') payload.pinHash = updates.pinHash.slice(0, 128);
    if (Array.isArray(updates.customIncomeCategories)) {
      payload.customIncomeCategories = updates.customIncomeCategories
        .map((c) => clampStr(c, 60))
        .filter(Boolean)
        .slice(0, 30);
    }
    if (Array.isArray(updates.customExpenseCategories)) {
      payload.customExpenseCategories = updates.customExpenseCategories
        .map((c) => clampStr(c, 60))
        .filter(Boolean)
        .slice(0, 30);
    }
    if (Array.isArray(updates.customCouriers)) {
      payload.customCouriers = updates.customCouriers
        .map((c) => clampStr(c, 60))
        .filter(Boolean)
        .slice(0, 30);
    }
    await updateDoc(doc(db, 'businesses', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAccountWallet(
  uid: string,
  input: {
    name: string;
    accountType: AccountType;
    accountNumber: string;
    balance: number;
  },
  actor: ActorContext,
): Promise<string> {
  const id = createSafeId('acc');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'accounts', id), {
      ownerId: uid,
      name: clampStr(input.name, FIELD_LIMITS.accountName) || 'Custom Account',
      accountType: input.accountType,
      accountNumber: clampStr(input.accountNumber, FIELD_LIMITS.accountNumber),
      balance: clampNum(input.balance, -1000000000, 1000000000),
      isDefault: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    addAuditToBatch(batch, uid, actor, 'CREATE_ACCOUNT', 'account', id, `Created wallet ${input.name}`);
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `accounts/${id}`);
  }
}

export async function updateAccountWallet(
  uid: string,
  accountId: string,
  input: {
    name: string;
    accountType: AccountType;
    accountNumber: string;
    balance: number;
    isDefault: boolean;
  },
  actor: ActorContext,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'accounts', accountId), {
      name: clampStr(input.name, FIELD_LIMITS.accountName),
      accountType: input.accountType,
      accountNumber: clampStr(input.accountNumber, FIELD_LIMITS.accountNumber),
      balance: clampNum(input.balance, -1000000000, 1000000000),
      isDefault: input.isDefault,
      updatedAt: serverTimestamp(),
    });
    addAuditToBatch(batch, uid, actor, 'UPDATE_ACCOUNT', 'account', accountId, `Updated wallet ${input.name}`);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `accounts/${accountId}`);
  }
}

export async function deleteAccountWallet(accountId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'accounts', accountId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `accounts/${accountId}`);
  }
}

export async function transferBetweenAccounts(
  uid: string,
  fromAccount: AccountWallet,
  toAccount: AccountWallet,
  amount: number,
  transferDate: string,
  note: string,
  actor: ActorContext,
): Promise<void> {
  if (fromAccount.id === toAccount.id) {
    throw new Error('Source and destination accounts must be different.');
  }
  const amt = clampNum(amount, 0.01, 1000000000);
  const transferId = createSafeId('trf');

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'accountTransfers', transferId), {
      ownerId: uid,
      fromAccountId: fromAccount.id,
      fromAccountName: clampStr(fromAccount.name, FIELD_LIMITS.accountName),
      toAccountId: toAccount.id,
      toAccountName: clampStr(toAccount.name, FIELD_LIMITS.accountName),
      amount: amt,
      transferDate: transferDate || todayISO(),
      note: clampStr(note, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'accounts', fromAccount.id), {
      balance: increment(-amt),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'accounts', toAccount.id), {
      balance: increment(amt),
      updatedAt: serverTimestamp(),
    });
    addAuditToBatch(
      batch,
      uid,
      actor,
      'TRANSFER',
      'accountTransfer',
      transferId,
      `Transferred ৳${amt} from ${fromAccount.name} to ${toAccount.name}`,
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `accountTransfers/${transferId}`);
  }
}

export async function createParty(
  uid: string,
  input: {
    partyType: 'customer' | 'supplier';
    name: string;
    phone: string;
    address: string;
    notes: string;
  },
): Promise<string> {
  const id = createSafeId('pty');
  try {
    await setDoc(doc(db, 'parties', id), {
      ownerId: uid,
      partyType: input.partyType,
      name: clampStr(input.name, FIELD_LIMITS.partyName),
      phone: clampStr(input.phone, FIELD_LIMITS.phone),
      address: clampStr(input.address, FIELD_LIMITS.address),
      notes: clampStr(input.notes, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `parties/${id}`);
  }
}

export async function updateParty(
  partyId: string,
  input: {
    partyType: 'customer' | 'supplier';
    name: string;
    phone: string;
    address: string;
    notes: string;
  },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'parties', partyId), {
      partyType: input.partyType,
      name: clampStr(input.name, FIELD_LIMITS.partyName),
      phone: clampStr(input.phone, FIELD_LIMITS.phone),
      address: clampStr(input.address, FIELD_LIMITS.address),
      notes: clampStr(input.notes, FIELD_LIMITS.note),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `parties/${partyId}`);
  }
}

export async function deleteParty(partyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'parties', partyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `parties/${partyId}`);
  }
}

export async function createProduct(
  uid: string,
  input: {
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
    imageUrl?: string;
  },
): Promise<string> {
  const id = createSafeId('prd');
  try {
    await setDoc(doc(db, 'products', id), {
      ownerId: uid,
      name: clampStr(input.name, FIELD_LIMITS.productName),
      sku: clampStr(input.sku, FIELD_LIMITS.sku),
      category: clampStr(input.category, FIELD_LIMITS.category) || 'অন্যান্য',
      unit: clampStr(input.unit, FIELD_LIMITS.unit) || 'পিস',
      purchasePrice: clampNum(input.purchasePrice, 0, 100000000),
      salePrice: clampNum(input.salePrice, 0, 100000000),
      wholesalePrice: clampNum(input.wholesalePrice ?? input.salePrice, 0, 100000000),
      stockQty: clampNum(input.stockQty, 0, 100000000),
      reorderLevel: clampNum(input.reorderLevel, 0, 100000000),
      batchNumber: clampStr(input.batchNumber || '', FIELD_LIMITS.batchNumber),
      expiryDate: input.expiryDate || '',
      damagedQty: 0,
      imageUrl: clampStr(input.imageUrl || '', FIELD_LIMITS.imageUrl),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `products/${id}`);
  }
}

export async function updateProduct(
  productId: string,
  input: {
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
  },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      name: clampStr(input.name, FIELD_LIMITS.productName),
      sku: clampStr(input.sku, FIELD_LIMITS.sku),
      category: clampStr(input.category, FIELD_LIMITS.category) || 'অন্যান্য',
      unit: clampStr(input.unit, FIELD_LIMITS.unit) || 'পিস',
      purchasePrice: clampNum(input.purchasePrice, 0, 100000000),
      salePrice: clampNum(input.salePrice, 0, 100000000),
      wholesalePrice: clampNum(input.wholesalePrice ?? input.salePrice, 0, 100000000),
      stockQty: clampNum(input.stockQty, 0, 100000000),
      reorderLevel: clampNum(input.reorderLevel, 0, 100000000),
      batchNumber: clampStr(input.batchNumber || '', FIELD_LIMITS.batchNumber),
      expiryDate: input.expiryDate || '',
      damagedQty: clampNum(input.damagedQty ?? 0, 0, 100000000),
      imageUrl: clampStr(input.imageUrl || '', FIELD_LIMITS.imageUrl),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function recordProductDamage(
  uid: string,
  product: Product,
  damageQty: number,
  note: string,
  actor: ActorContext,
): Promise<void> {
  const qty = clampNum(damageQty, 0.01, product.stockQty || 0.01);
  const nextStock = Math.max(0, clampNum(product.stockQty - qty, 0, 100000000));
  const nextDamaged = clampNum((product.damagedQty || 0) + qty, 0, 100000000);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'products', product.id), {
      stockQty: nextStock,
      damagedQty: nextDamaged,
      updatedAt: serverTimestamp(),
    });
    addAuditToBatch(
      batch,
      uid,
      actor,
      'STOCK_DAMAGE',
      'product',
      product.id,
      `Damaged ${qty} ${product.unit} of ${product.name}: ${note || 'damage recorded'}`,
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function adjustProductStock(
  uid: string,
  product: Product,
  newQty: number,
  note: string,
  actor: ActorContext,
): Promise<void> {
  const clamped = clampNum(newQty, 0, 100000000);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'products', product.id), {
      stockQty: clamped,
      updatedAt: serverTimestamp(),
    });
    addAuditToBatch(
      batch,
      uid,
      actor,
      'STOCK_ADJUST',
      'product',
      product.id,
      `Adjusted ${product.name} stock from ${product.stockQty} to ${clamped} (${note || 'manual'})`,
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function createStockReceive(
  uid: string,
  product: Product,
  accounts: AccountWallet[],
  input: {
    supplierName: string;
    supplierPhone: string;
    quantity: number;
    unitCost: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    accountId?: string;
    receivedDate: string;
    note: string;
  },
  actor: ActorContext,
): Promise<string> {
  const receiveId = createSafeId('rcv');
  const receiveNo = `RCV-${Date.now().toString().slice(-6)}`;
  const qty = clampNum(input.quantity, 0.01, 10000000);
  const unitCost = clampNum(input.unitCost, 0, 100000000);
  const totalCost = clampNum(qty * unitCost, 0, 1000000000);
  const effectivePaid =
    input.paymentMethod === 'due' ? 0 : clampNum(input.paidAmount, 0, totalCost);
  const dueAmount = clampNum(totalCost - effectivePaid, 0, totalCost);
  const targetAccount =
    input.paymentMethod === 'due'
      ? undefined
      : resolveAccountByMethodOrId(accounts, input.paymentMethod as DirectPaymentMethod, input.accountId);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'stockReceives', receiveId), {
      ownerId: uid,
      receiveNo,
      supplierName: clampStr(input.supplierName, FIELD_LIMITS.supplierName),
      supplierPhone: clampStr(input.supplierPhone, FIELD_LIMITS.phone),
      productId: product.id,
      productName: clampStr(product.name, FIELD_LIMITS.productName),
      unit: clampStr(product.unit, FIELD_LIMITS.unit),
      quantity: qty,
      unitCost,
      totalCost,
      paidAmount: effectivePaid,
      dueAmount,
      paymentMethod: input.paymentMethod,
      accountId: targetAccount?.id || '',
      receivedDate: input.receivedDate || todayISO(),
      note: clampStr(input.note, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'products', product.id), {
      stockQty: increment(qty),
      purchasePrice: unitCost,
      updatedAt: serverTimestamp(),
    });

    if (effectivePaid > 0 && input.paymentMethod !== 'due') {
      const directMethod = input.paymentMethod as DirectPaymentMethod;
      const paymentId = createSafeId('pay');
      batch.set(doc(db, 'payments', paymentId), {
        ownerId: uid,
        paymentNo: `PAY-${Date.now().toString().slice(-6)}`,
        direction: 'out',
        referenceType: 'receive',
        referenceId: receiveId,
        referenceNo: receiveNo,
        partyName: clampStr(input.supplierName, FIELD_LIMITS.partyName),
        partyPhone: clampStr(input.supplierPhone, FIELD_LIMITS.phone),
        amount: effectivePaid,
        method: directMethod,
        accountId: targetAccount?.id || '',
        paymentDate: input.receivedDate || todayISO(),
        note: clampStr(`স্টক রিসিভ: ${product.name}`, FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const ledgerId = createSafeId('ldg');
      batch.set(doc(db, 'ledgerEntries', ledgerId), {
        ownerId: uid,
        type: 'expense',
        category: 'পণ্য ক্রয়',
        title: clampStr(`স্টক রিসিভ — ${product.name} (${qty} ${product.unit})`, FIELD_LIMITS.title),
        amount: effectivePaid,
        method: directMethod,
        accountId: targetAccount?.id || '',
        accountName: targetAccount?.name || '',
        entryDate: input.receivedDate || todayISO(),
        entryTime: nowTimeHHMM(),
        referenceNo: receiveNo,
        receiptRef: '',
        note: clampStr(`সাপ্লায়ার: ${input.supplierName}`, FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (targetAccount) {
        batch.update(doc(db, 'accounts', targetAccount.id), {
          balance: increment(-effectivePaid),
          updatedAt: serverTimestamp(),
        });
      }
    }

    addAuditToBatch(
      batch,
      uid,
      actor,
      'STOCK_RECEIVE',
      'stockReceive',
      receiveId,
      `Received ${qty} ${product.unit} of ${product.name} from ${input.supplierName}`,
    );

    await batch.commit();
    return receiveId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stockReceives/${receiveId}`);
  }
}

export interface CartLineInput {
  product: Product;
  quantity: number;
  unitPrice: number;
}

export async function createSaleMemo(
  uid: string,
  business: BusinessProfile,
  accounts: AccountWallet[],
  input: {
    customerName: string;
    customerPhone: string;
    lines: CartLineInput[];
    discount: number;
    deliveryCharge?: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    accountId?: string;
    dueDate?: string;
    saleDate: string;
    note: string;
    tokenStatus?: TokenStatus;
  },
  actor: ActorContext,
): Promise<{ saleId: string; memoNo: string; tokenNo: string }> {
  const saleId = createSafeId('sal');
  const memoNo = `${business.memoPrefix || 'MEM'}-${business.nextMemoSeq || 1001}`;
  const tokenNo = `${business.tokenPrefix || 'TKN'}-${String(business.nextTokenSeq || 1).padStart(3, '0')}`;

  const subtotal = clampNum(
    input.lines.reduce((acc, l) => acc + l.quantity * l.unitPrice, 0),
    0,
    1000000000,
  );
  const cogsTotal = clampNum(
    input.lines.reduce((acc, l) => acc + l.quantity * (l.product.purchasePrice || 0), 0),
    0,
    1000000000,
  );
  const discount = clampNum(input.discount, 0, subtotal);
  const deliveryCharge = clampNum(input.deliveryCharge ?? 0, 0, 100000000);
  const totalAmount = clampNum(subtotal - discount + deliveryCharge, 0, 1000000000);
  const paidAmount =
    input.paymentMethod === 'due' ? 0 : clampNum(input.paidAmount, 0, totalAmount);
  const dueAmount = clampNum(totalAmount - paidAmount, 0, totalAmount);
  const paymentStatus =
    dueAmount <= 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'due';

  const targetAccount =
    input.paymentMethod === 'due'
      ? undefined
      : resolveAccountByMethodOrId(accounts, input.paymentMethod as DirectPaymentMethod, input.accountId);

  const itemsSummary = clampStr(
    input.lines.map((l) => `${l.product.name} (${l.quantity} ${l.product.unit})`).join(', '),
    FIELD_LIMITS.itemsSummary,
  );

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'sales', saleId), {
      ownerId: uid,
      memoNo,
      tokenNo,
      customerName: clampStr(input.customerName, FIELD_LIMITS.customerName) || 'নগদ গ্রাহক',
      customerPhone: clampStr(input.customerPhone, FIELD_LIMITS.phone),
      itemsSummary,
      itemCount: input.lines.length,
      subtotal,
      discount,
      deliveryCharge,
      totalAmount,
      cogsTotal,
      paidAmount,
      dueAmount,
      dueDate: dueAmount > 0 ? (input.dueDate || '') : '',
      paymentMethod: input.paymentMethod,
      accountId: targetAccount?.id || '',
      paymentStatus,
      tokenStatus: input.tokenStatus || 'queued',
      isReturned: false,
      saleDate: input.saleDate || todayISO(),
      note: clampStr(input.note, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const line of input.lines) {
      const itemId = createSafeId('itm');
      const qty = clampNum(line.quantity, 0.01, 10000000);
      const unitPrice = clampNum(line.unitPrice, 0, 100000000);
      const unitCost = clampNum(line.product.purchasePrice || 0, 0, 100000000);
      batch.set(doc(db, 'sales', saleId, 'items', itemId), {
        ownerId: uid,
        saleId,
        productId: line.product.id,
        productName: clampStr(line.product.name, FIELD_LIMITS.productName),
        unit: clampStr(line.product.unit, FIELD_LIMITS.unit),
        quantity: qty,
        unitPrice,
        unitCost,
        lineTotal: clampNum(qty * unitPrice, 0, 1000000000),
        createdAt: serverTimestamp(),
      });

      const nextStock = Math.max(0, Number((line.product.stockQty - qty).toFixed(2)));
      batch.update(doc(db, 'products', line.product.id), {
        stockQty: nextStock,
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'businesses', uid), {
      nextMemoSeq: increment(1),
      nextTokenSeq: increment(1),
      updatedAt: serverTimestamp(),
    });

    if (paidAmount > 0 && input.paymentMethod !== 'due') {
      const directMethod = input.paymentMethod as DirectPaymentMethod;
      const paymentId = createSafeId('pay');
      batch.set(doc(db, 'payments', paymentId), {
        ownerId: uid,
        paymentNo: `PAY-${Date.now().toString().slice(-6)}`,
        direction: 'in',
        referenceType: 'sale',
        referenceId: saleId,
        referenceNo: memoNo,
        partyName: clampStr(input.customerName, FIELD_LIMITS.partyName) || 'নগদ গ্রাহক',
        partyPhone: clampStr(input.customerPhone, FIELD_LIMITS.phone),
        amount: paidAmount,
        method: directMethod,
        accountId: targetAccount?.id || '',
        paymentDate: input.saleDate || todayISO(),
        note: clampStr(`সেল মেমো: ${memoNo} · টোকেন: ${tokenNo}`, FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const ledgerId = createSafeId('ldg');
      batch.set(doc(db, 'ledgerEntries', ledgerId), {
        ownerId: uid,
        type: 'income',
        category: 'পণ্য বিক্রয়',
        title: clampStr(
          `বিক্রয় মেমো ${memoNo} — ${input.customerName || 'নগদ গ্রাহক'}`,
          FIELD_LIMITS.title,
        ),
        amount: paidAmount,
        method: directMethod,
        accountId: targetAccount?.id || '',
        accountName: targetAccount?.name || '',
        entryDate: input.saleDate || todayISO(),
        entryTime: nowTimeHHMM(),
        referenceNo: memoNo,
        receiptRef: '',
        note: clampStr(itemsSummary, FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (targetAccount) {
        batch.update(doc(db, 'accounts', targetAccount.id), {
          balance: increment(paidAmount),
          updatedAt: serverTimestamp(),
        });
      }
    }

    addAuditToBatch(
      batch,
      uid,
      actor,
      'CREATE_SALE',
      'sale',
      saleId,
      `Created invoice ${memoNo} (${tokenNo}) for ৳${totalAmount} (Paid ৳${paidAmount}, Due ৳${dueAmount})`,
    );

    await batch.commit();
    return { saleId, memoNo, tokenNo };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sales/${saleId}`);
  }
}

export async function fetchSaleLineItems(uid: string, saleId: string): Promise<SaleLineItem[]> {
  const path = `sales/${saleId}/items`;
  try {
    const q = query(
      collection(db, 'sales', saleId, 'items'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SaleLineItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateTokenStatus(saleId: string, nextStatus: TokenStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'sales', saleId), {
      tokenStatus: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sales/${saleId}`);
  }
}

export async function collectSaleDuePayment(
  uid: string,
  sale: SaleMemo,
  accounts: AccountWallet[],
  amount: number,
  method: DirectPaymentMethod,
  accountId: string | undefined,
  paymentDate: string,
  note: string,
  actor: ActorContext,
): Promise<void> {
  const collectAmount = clampNum(amount, 0.01, sale.dueAmount);
  const newPaid = clampNum(sale.paidAmount + collectAmount, 0, sale.totalAmount);
  const newDue = clampNum(sale.totalAmount - newPaid, 0, sale.totalAmount);
  const paymentStatus = newDue <= 0 ? 'paid' : 'partial';
  const targetAccount = resolveAccountByMethodOrId(accounts, method, accountId);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'sales', sale.id), {
      paidAmount: newPaid,
      dueAmount: newDue,
      paymentStatus,
      paymentMethod: method,
      accountId: targetAccount?.id || '',
      updatedAt: serverTimestamp(),
    });

    const paymentId = createSafeId('pay');
    batch.set(doc(db, 'payments', paymentId), {
      ownerId: uid,
      paymentNo: `PAY-${Date.now().toString().slice(-6)}`,
      direction: 'in',
      referenceType: 'sale',
      referenceId: sale.id,
      referenceNo: sale.memoNo,
      partyName: sale.customerName,
      partyPhone: sale.customerPhone,
      amount: collectAmount,
      method,
      accountId: targetAccount?.id || '',
      paymentDate: paymentDate || todayISO(),
      note: clampStr(note || `মেমো ${sale.memoNo} বাকি আদায়`, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const ledgerId = createSafeId('ldg');
    batch.set(doc(db, 'ledgerEntries', ledgerId), {
      ownerId: uid,
      type: 'income',
      category: 'বাকি আদায়',
      title: clampStr(`বাকি আদায় (${sale.memoNo}) — ${sale.customerName}`, FIELD_LIMITS.title),
      amount: collectAmount,
      method,
      accountId: targetAccount?.id || '',
      accountName: targetAccount?.name || '',
      entryDate: paymentDate || todayISO(),
      entryTime: nowTimeHHMM(),
      referenceNo: sale.memoNo,
      receiptRef: '',
      note: clampStr(note || 'গ্রাহকের বকেয়া পরিশোধ', FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (targetAccount) {
      batch.update(doc(db, 'accounts', targetAccount.id), {
        balance: increment(collectAmount),
        updatedAt: serverTimestamp(),
      });
    }

    addAuditToBatch(
      batch,
      uid,
      actor,
      'COLLECT_DUE',
      'sale',
      sale.id,
      `Collected ৳${collectAmount} against ${sale.memoNo} from ${sale.customerName}`,
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sales/${sale.id}`);
  }
}

export async function returnSaleMemo(
  uid: string,
  sale: SaleMemo,
  accounts: AccountWallet[],
  reason: string,
  actor: ActorContext,
): Promise<void> {
  if (sale.isReturned || sale.paymentStatus === 'returned') {
    throw new Error('This invoice is already returned/cancelled.');
  }

  const items = await fetchSaleLineItems(uid, sale.id);
  const targetAccount =
    sale.paidAmount > 0 && sale.paymentMethod !== 'due'
      ? resolveAccountByMethodOrId(accounts, sale.paymentMethod as DirectPaymentMethod, sale.accountId)
      : undefined;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'sales', sale.id), {
      paymentStatus: 'returned',
      tokenStatus: 'cancelled',
      isReturned: true,
      paidAmount: 0,
      dueAmount: 0,
      note: clampStr(reason || `রিটার্ন / বাতিল (${sale.memoNo})`, FIELD_LIMITS.note),
      updatedAt: serverTimestamp(),
    });

    for (const item of items) {
      batch.update(doc(db, 'products', item.productId), {
        stockQty: increment(item.quantity),
        updatedAt: serverTimestamp(),
      });
    }

    if (sale.paidAmount > 0) {
      const refundMethod: DirectPaymentMethod =
        sale.paymentMethod === 'due' ? 'cash' : (sale.paymentMethod as DirectPaymentMethod);
      const paymentId = createSafeId('pay');
      batch.set(doc(db, 'payments', paymentId), {
        ownerId: uid,
        paymentNo: `REF-${Date.now().toString().slice(-6)}`,
        direction: 'out',
        referenceType: 'sale',
        referenceId: sale.id,
        referenceNo: sale.memoNo,
        partyName: sale.customerName,
        partyPhone: sale.customerPhone,
        amount: sale.paidAmount,
        method: refundMethod,
        accountId: targetAccount?.id || '',
        paymentDate: todayISO(),
        note: clampStr(`সেল রিটার্ন ফেরত: ${sale.memoNo}`, FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const ledgerId = createSafeId('ldg');
      batch.set(doc(db, 'ledgerEntries', ledgerId), {
        ownerId: uid,
        type: 'expense',
        category: 'অন্যান্য ব্যয়',
        title: clampStr(`সেল রিটার্ন / বাতিল (${sale.memoNo})`, FIELD_LIMITS.title),
        amount: sale.paidAmount,
        method: refundMethod,
        accountId: targetAccount?.id || '',
        accountName: targetAccount?.name || '',
        entryDate: todayISO(),
        entryTime: nowTimeHHMM(),
        referenceNo: sale.memoNo,
        receiptRef: '',
        note: clampStr(reason || 'বিক্রয় ফেরত ও টাকা রিফান্ড', FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (targetAccount) {
        batch.update(doc(db, 'accounts', targetAccount.id), {
          balance: increment(-sale.paidAmount),
          updatedAt: serverTimestamp(),
        });
      }
    }

    addAuditToBatch(
      batch,
      uid,
      actor,
      'RETURN_SALE',
      'sale',
      sale.id,
      `Returned invoice ${sale.memoNo}, restored ${items.length} product line(s), refunded ৳${sale.paidAmount}`,
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sales/${sale.id}`);
  }
}

export async function payReceiveDue(
  uid: string,
  receive: StockReceive,
  accounts: AccountWallet[],
  amount: number,
  method: DirectPaymentMethod,
  accountId: string | undefined,
  paymentDate: string,
  note: string,
  actor: ActorContext,
): Promise<void> {
  const payAmount = clampNum(amount, 0.01, receive.dueAmount);
  const newPaid = clampNum(receive.paidAmount + payAmount, 0, receive.totalCost);
  const newDue = clampNum(receive.totalCost - newPaid, 0, receive.totalCost);
  const targetAccount = resolveAccountByMethodOrId(accounts, method, accountId);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'stockReceives', receive.id), {
      paidAmount: newPaid,
      dueAmount: newDue,
      paymentMethod: method,
      accountId: targetAccount?.id || '',
      note: clampStr(note || receive.note, FIELD_LIMITS.note),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'payments', createSafeId('pay')), {
      ownerId: uid,
      paymentNo: `PAY-${Date.now().toString().slice(-6)}`,
      direction: 'out',
      referenceType: 'receive',
      referenceId: receive.id,
      referenceNo: receive.receiveNo,
      partyName: receive.supplierName,
      partyPhone: receive.supplierPhone,
      amount: payAmount,
      method,
      accountId: targetAccount?.id || '',
      paymentDate: paymentDate || todayISO(),
      note: clampStr(note || `রিসিভ ${receive.receiveNo} বকেয়া পরিশোধ`, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'ledgerEntries', createSafeId('ldg')), {
      ownerId: uid,
      type: 'expense',
      category: 'সাপ্লায়ার পেমেন্ট',
      title: clampStr(`সাপ্লায়ার পেমেন্ট (${receive.receiveNo}) — ${receive.supplierName}`, FIELD_LIMITS.title),
      amount: payAmount,
      method,
      accountId: targetAccount?.id || '',
      accountName: targetAccount?.name || '',
      entryDate: paymentDate || todayISO(),
      entryTime: nowTimeHHMM(),
      referenceNo: receive.receiveNo,
      receiptRef: '',
      note: clampStr(note || 'স্টক ক্রয়ের বকেয়া পরিশোধ', FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (targetAccount) {
      batch.update(doc(db, 'accounts', targetAccount.id), {
        balance: increment(-payAmount),
        updatedAt: serverTimestamp(),
      });
    }

    addAuditToBatch(
      batch,
      uid,
      actor,
      'PAY_SUPPLIER_DUE',
      'stockReceive',
      receive.id,
      `Paid ৳${payAmount} to ${receive.supplierName} (${receive.receiveNo})`,
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stockReceives/${receive.id}`);
  }
}

export async function createStandalonePayment(
  uid: string,
  accounts: AccountWallet[],
  input: {
    direction: 'in' | 'out';
    partyName: string;
    partyPhone: string;
    amount: number;
    method: DirectPaymentMethod;
    accountId?: string;
    paymentDate: string;
    note: string;
  },
  actor: ActorContext,
): Promise<void> {
  const paymentId = createSafeId('pay');
  const paymentNo = `PAY-${Date.now().toString().slice(-6)}`;
  const amt = clampNum(input.amount, 0.01, 1000000000);
  const targetAccount = resolveAccountByMethodOrId(accounts, input.method, input.accountId);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'payments', paymentId), {
      ownerId: uid,
      paymentNo,
      direction: input.direction,
      referenceType: 'general',
      referenceId: '',
      referenceNo: paymentNo,
      partyName: clampStr(input.partyName, FIELD_LIMITS.partyName),
      partyPhone: clampStr(input.partyPhone, FIELD_LIMITS.phone),
      amount: amt,
      method: input.method,
      accountId: targetAccount?.id || '',
      paymentDate: input.paymentDate || todayISO(),
      note: clampStr(input.note, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'ledgerEntries', createSafeId('ldg')), {
      ownerId: uid,
      type: input.direction === 'in' ? 'income' : 'expense',
      category: input.direction === 'in' ? 'বাকি আদায়' : 'সাপ্লায়ার পেমেন্ট',
      title: clampStr(
        `${input.direction === 'in' ? 'পেমেন্ট গ্রহণ' : 'পেমেন্ট প্রদান'} — ${input.partyName}`,
        FIELD_LIMITS.title,
      ),
      amount: amt,
      method: input.method,
      accountId: targetAccount?.id || '',
      accountName: targetAccount?.name || '',
      entryDate: input.paymentDate || todayISO(),
      entryTime: nowTimeHHMM(),
      referenceNo: paymentNo,
      receiptRef: '',
      note: clampStr(input.note, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (targetAccount) {
      batch.update(doc(db, 'accounts', targetAccount.id), {
        balance: increment(input.direction === 'in' ? amt : -amt),
        updatedAt: serverTimestamp(),
      });
    }

    addAuditToBatch(
      batch,
      uid,
      actor,
      'STANDALONE_PAYMENT',
      'payment',
      paymentId,
      `${input.direction === 'in' ? 'Received' : 'Paid'} ৳${amt} (${input.partyName})`,
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payments/${paymentId}`);
  }
}

export async function createLedgerEntry(
  uid: string,
  accounts: AccountWallet[],
  input: {
    type: LedgerType;
    category: string;
    title: string;
    amount: number;
    method: DirectPaymentMethod;
    accountId?: string;
    entryDate: string;
    entryTime?: string;
    referenceNo: string;
    receiptRef?: string;
    note: string;
  },
  actor: ActorContext,
): Promise<string> {
  const id = createSafeId('ldg');
  const amt = clampNum(input.amount, 0.01, 1000000000);
  const targetAccount = resolveAccountByMethodOrId(accounts, input.method, input.accountId);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'ledgerEntries', id), {
      ownerId: uid,
      type: input.type,
      category: clampStr(input.category, FIELD_LIMITS.category),
      title: clampStr(input.title, FIELD_LIMITS.title),
      amount: amt,
      method: input.method,
      accountId: targetAccount?.id || '',
      accountName: targetAccount?.name || '',
      entryDate: input.entryDate || todayISO(),
      entryTime: input.entryTime || nowTimeHHMM(),
      referenceNo: clampStr(input.referenceNo, FIELD_LIMITS.referenceNo),
      receiptRef: clampStr(input.receiptRef || '', FIELD_LIMITS.note),
      note: clampStr(input.note, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (targetAccount) {
      batch.update(doc(db, 'accounts', targetAccount.id), {
        balance: increment(input.type === 'income' ? amt : -amt),
        updatedAt: serverTimestamp(),
      });
    }

    addAuditToBatch(
      batch,
      uid,
      actor,
      'CREATE_LEDGER',
      'ledgerEntry',
      id,
      `Created ${input.type} entry "${input.title}" for ৳${amt}`,
    );

    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `ledgerEntries/${id}`);
  }
}

export async function updateLedgerEntry(
  uid: string,
  entryId: string,
  accounts: AccountWallet[],
  input: {
    type: LedgerType;
    category: string;
    title: string;
    amount: number;
    method: DirectPaymentMethod;
    accountId?: string;
    entryDate: string;
    entryTime?: string;
    referenceNo: string;
    receiptRef?: string;
    note: string;
  },
  actor: ActorContext,
): Promise<void> {
  const targetAccount = resolveAccountByMethodOrId(accounts, input.method, input.accountId);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'ledgerEntries', entryId), {
      type: input.type,
      category: clampStr(input.category, FIELD_LIMITS.category),
      title: clampStr(input.title, FIELD_LIMITS.title),
      amount: clampNum(input.amount, 0.01, 1000000000),
      method: input.method,
      accountId: targetAccount?.id || '',
      accountName: targetAccount?.name || '',
      entryDate: input.entryDate || todayISO(),
      entryTime: input.entryTime || nowTimeHHMM(),
      referenceNo: clampStr(input.referenceNo, FIELD_LIMITS.referenceNo),
      receiptRef: clampStr(input.receiptRef || '', FIELD_LIMITS.note),
      note: clampStr(input.note, FIELD_LIMITS.note),
      updatedAt: serverTimestamp(),
    });
    addAuditToBatch(
      batch,
      uid,
      actor,
      'UPDATE_LEDGER',
      'ledgerEntry',
      entryId,
      `Edited ${input.type} entry "${input.title}" (৳${input.amount})`,
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `ledgerEntries/${entryId}`);
  }
}

export async function deleteLedgerEntry(
  uid: string,
  entry: LedgerEntry,
  actor: ActorContext,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'ledgerEntries', entry.id));
    addAuditToBatch(
      batch,
      uid,
      actor,
      'DELETE_LEDGER',
      'ledgerEntry',
      entry.id,
      `Deleted ${entry.type} entry "${entry.title}" (৳${entry.amount})`,
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `ledgerEntries/${entry.id}`);
  }
}

export async function createCourierShipment(
  uid: string,
  input: {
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
    deliveryCharge: number;
    codAmount: number;
    codCharge: number;
    status: CourierStatus;
    note: string;
  },
  actor: ActorContext,
): Promise<string> {
  const id = createSafeId('cur');
  const codAmount = clampNum(input.codAmount, 0, 1000000000);
  const deliveryCharge = clampNum(input.deliveryCharge, 0, 10000000);
  const codCharge = clampNum(input.codCharge, 0, 10000000);
  const expectedSettlement = clampNum(codAmount - deliveryCharge - codCharge, -10000000, 1000000000);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'couriers', id), {
      ownerId: uid,
      orderId: clampStr(input.orderId || `ORD-${Date.now().toString().slice(-5)}`, 40),
      saleId: clampStr(input.saleId || '', 128),
      customerName: clampStr(input.customerName, FIELD_LIMITS.customerName),
      customerPhone: clampStr(input.customerPhone, FIELD_LIMITS.phone),
      deliveryAddress: clampStr(input.deliveryAddress, FIELD_LIMITS.address),
      productDetails: clampStr(input.productDetails, FIELD_LIMITS.note),
      productValue: clampNum(input.productValue, 0, 1000000000),
      courierProvider: clampStr(input.courierProvider, FIELD_LIMITS.courierProvider),
      consignmentId: clampStr(input.consignmentId, FIELD_LIMITS.consignmentId),
      bookingDate: input.bookingDate || todayISO(),
      deliveryDate: '',
      deliveryCharge,
      codAmount,
      codCharge,
      expectedSettlement,
      actualReceived: 0,
      settlementDate: '',
      isSettled: false,
      returnRestocked: false,
      status: input.status,
      note: clampStr(input.note, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    addAuditToBatch(
      batch,
      uid,
      actor,
      'CREATE_COURIER',
      'courier',
      id,
      `Booked ${input.courierProvider} parcel ${input.orderId} (COD ৳${codAmount})`,
    );
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `couriers/${id}`);
  }
}

export async function updateCourierStatus(
  shipmentId: string,
  status: CourierStatus,
  consignmentId: string,
  deliveryDate: string,
  note: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'couriers', shipmentId), {
      status,
      consignmentId: clampStr(consignmentId, FIELD_LIMITS.consignmentId),
      deliveryDate: status === 'DELIVERED' ? (deliveryDate || todayISO()) : (deliveryDate || ''),
      note: clampStr(note, FIELD_LIMITS.note),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `couriers/${shipmentId}`);
  }
}

export async function settleCourierShipment(
  uid: string,
  shipment: CourierShipment,
  accounts: AccountWallet[],
  actualReceived: number,
  method: DirectPaymentMethod,
  accountId: string | undefined,
  settlementDate: string,
  note: string,
  actor: ActorContext,
): Promise<void> {
  const receivedAmt = clampNum(actualReceived, 0, 1000000000);
  const targetAccount = resolveAccountByMethodOrId(accounts, method, accountId);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'couriers', shipment.id), {
      actualReceived: receivedAmt,
      settlementDate: settlementDate || todayISO(),
      isSettled: true,
      status: 'DELIVERED',
      note: clampStr(note || shipment.note, FIELD_LIMITS.note),
      updatedAt: serverTimestamp(),
    });

    if (receivedAmt > 0) {
      batch.set(doc(db, 'payments', createSafeId('pay')), {
        ownerId: uid,
        paymentNo: `COD-${Date.now().toString().slice(-6)}`,
        direction: 'in',
        referenceType: 'courier',
        referenceId: shipment.id,
        referenceNo: shipment.consignmentId || shipment.orderId,
        partyName: `${shipment.courierProvider} (${shipment.customerName})`,
        partyPhone: shipment.customerPhone,
        amount: receivedAmt,
        method,
        accountId: targetAccount?.id || '',
        paymentDate: settlementDate || todayISO(),
        note: clampStr(`কুরিয়ার COD সেটেলমেন্ট — ${shipment.orderId}`, FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'ledgerEntries', createSafeId('ldg')), {
        ownerId: uid,
        type: 'income',
        category: 'কুরিয়ার COD সেটেলমেন্ট',
        title: clampStr(
          `${shipment.courierProvider} COD সেটেলমেন্ট — ${shipment.orderId}`,
          FIELD_LIMITS.title,
        ),
        amount: receivedAmt,
        method,
        accountId: targetAccount?.id || '',
        accountName: targetAccount?.name || '',
        entryDate: settlementDate || todayISO(),
        entryTime: nowTimeHHMM(),
        referenceNo: shipment.consignmentId || shipment.orderId,
        receiptRef: '',
        note: clampStr(
          `ডেলিভারি চার্জ: ৳${shipment.deliveryCharge}, COD চার্জ: ৳${shipment.codCharge}`,
          FIELD_LIMITS.note,
        ),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (targetAccount) {
        batch.update(doc(db, 'accounts', targetAccount.id), {
          balance: increment(receivedAmt),
          updatedAt: serverTimestamp(),
        });
      }
    }

    addAuditToBatch(
      batch,
      uid,
      actor,
      'SETTLE_COURIER',
      'courier',
      shipment.id,
      `Settled ${shipment.courierProvider} ${shipment.orderId}: received ৳${receivedAmt}`,
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `couriers/${shipment.id}`);
  }
}

export async function restockReturnedCourier(
  uid: string,
  shipment: CourierShipment,
  product: Product,
  qtyToRestock: number,
  actor: ActorContext,
): Promise<void> {
  const qty = clampNum(qtyToRestock, 0.01, 10000000);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'couriers', shipment.id), {
      returnRestocked: true,
      note: clampStr(`${shipment.note ? shipment.note + ' · ' : ''}স্টকে ফেরত (${qty} ${product.unit})`, FIELD_LIMITS.note),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'products', product.id), {
      stockQty: increment(qty),
      updatedAt: serverTimestamp(),
    });
    addAuditToBatch(
      batch,
      uid,
      actor,
      'COURIER_RETURN_RESTOCK',
      'courier',
      shipment.id,
      `Restocked ${qty} ${product.unit} of ${product.name} from returned shipment ${shipment.orderId}`,
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `couriers/${shipment.id}`);
  }
}

export async function createManufacturingBatch(
  uid: string,
  product: Product,
  accounts: AccountWallet[],
  input: {
    batchNo: string;
    supplierName: string;
    productionDate: string;
    rawMaterialNote: string;
    rawMaterialCost: number;
    laborCost: number;
    utilityCost: number;
    packagingCost: number;
    producedQty: number;
    deductMethod?: DirectPaymentMethod | 'none';
    accountId?: string;
  },
  actor: ActorContext,
): Promise<string> {
  const batchId = createSafeId('mfg');
  const rawMaterialCost = clampNum(input.rawMaterialCost, 0, 1000000000);
  const laborCost = clampNum(input.laborCost, 0, 1000000000);
  const utilityCost = clampNum(input.utilityCost, 0, 1000000000);
  const packagingCost = clampNum(input.packagingCost, 0, 1000000000);
  const totalCost = clampNum(
    rawMaterialCost + laborCost + utilityCost + packagingCost,
    0,
    1000000000,
  );
  const producedQty = clampNum(input.producedQty, 0.01, 10000000);
  const costPerUnit = clampNum(totalCost / producedQty, 0, 100000000);
  const estimatedSaleValue = clampNum(producedQty * (product.salePrice || 0), 0, 1000000000);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'manufacturingBatches', batchId), {
      ownerId: uid,
      batchNo: clampStr(input.batchNo || `MFG-${Date.now().toString().slice(-5)}`, 40),
      productId: product.id,
      productName: clampStr(product.name, FIELD_LIMITS.productName),
      supplierName: clampStr(input.supplierName || 'Local Farmer / Supplier', FIELD_LIMITS.supplierName),
      productionDate: input.productionDate || todayISO(),
      rawMaterialNote: clampStr(input.rawMaterialNote, FIELD_LIMITS.note),
      rawMaterialCost,
      laborCost,
      utilityCost,
      packagingCost,
      totalCost,
      producedQty,
      costPerUnit,
      estimatedSaleValue,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'products', product.id), {
      stockQty: increment(producedQty),
      purchasePrice: costPerUnit,
      updatedAt: serverTimestamp(),
    });

    if (totalCost > 0 && input.deductMethod && input.deductMethod !== 'none') {
      const targetAccount = resolveAccountByMethodOrId(
        accounts,
        input.deductMethod,
        input.accountId,
      );
      batch.set(doc(db, 'ledgerEntries', createSafeId('ldg')), {
        ownerId: uid,
        type: 'expense',
        category: 'উৎপাদন খরচ',
        title: clampStr(`উৎপাদন ব্যাচ ${input.batchNo} — ${product.name}`, FIELD_LIMITS.title),
        amount: totalCost,
        method: input.deductMethod,
        accountId: targetAccount?.id || '',
        accountName: targetAccount?.name || '',
        entryDate: input.productionDate || todayISO(),
        entryTime: nowTimeHHMM(),
        referenceNo: clampStr(input.batchNo, FIELD_LIMITS.referenceNo),
        receiptRef: '',
        note: clampStr(input.rawMaterialNote || `উৎপাদন ${producedQty} ${product.unit}`, FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (targetAccount) {
        batch.update(doc(db, 'accounts', targetAccount.id), {
          balance: increment(-totalCost),
          updatedAt: serverTimestamp(),
        });
      }
    }

    addAuditToBatch(
      batch,
      uid,
      actor,
      'MANUFACTURING_BATCH',
      'manufacturingBatch',
      batchId,
      `Produced ${producedQty} ${product.unit} of ${product.name} (Batch ${input.batchNo}, unit cost ৳${costPerUnit})`,
    );

    await batch.commit();
    return batchId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `manufacturingBatches/${batchId}`);
  }
}

export async function createEmployee(
  uid: string,
  input: {
    name: string;
    roleTitle: string;
    phone: string;
    monthlySalary: number;
    joinedDate: string;
  },
): Promise<string> {
  const id = createSafeId('emp');
  try {
    await setDoc(doc(db, 'employees', id), {
      ownerId: uid,
      name: clampStr(input.name, FIELD_LIMITS.partyName),
      roleTitle: clampStr(input.roleTitle, FIELD_LIMITS.roleTitle) || 'Staff',
      phone: clampStr(input.phone, FIELD_LIMITS.phone),
      monthlySalary: clampNum(input.monthlySalary, 0, 100000000),
      advancePaid: 0,
      totalPaid: 0,
      joinedDate: input.joinedDate || todayISO(),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `employees/${id}`);
  }
}

export async function updateEmployee(
  employeeId: string,
  input: {
    name: string;
    roleTitle: string;
    phone: string;
    monthlySalary: number;
    status: 'active' | 'inactive';
  },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'employees', employeeId), {
      name: clampStr(input.name, FIELD_LIMITS.partyName),
      roleTitle: clampStr(input.roleTitle, FIELD_LIMITS.roleTitle),
      phone: clampStr(input.phone, FIELD_LIMITS.phone),
      monthlySalary: clampNum(input.monthlySalary, 0, 100000000),
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `employees/${employeeId}`);
  }
}

export async function payEmployeeSalaryOrAdvance(
  uid: string,
  employee: Employee,
  accounts: AccountWallet[],
  payType: 'salary' | 'advance',
  amount: number,
  method: DirectPaymentMethod,
  accountId: string | undefined,
  paymentDate: string,
  note: string,
  actor: ActorContext,
): Promise<void> {
  const amt = clampNum(amount, 0.01, 100000000);
  const targetAccount = resolveAccountByMethodOrId(accounts, method, accountId);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'employees', employee.id), {
      advancePaid: payType === 'advance' ? increment(amt) : employee.advancePaid,
      totalPaid: increment(amt),
      updatedAt: serverTimestamp(),
    });

    const payNo = `SAL-${Date.now().toString().slice(-6)}`;
    batch.set(doc(db, 'payments', createSafeId('pay')), {
      ownerId: uid,
      paymentNo: payNo,
      direction: 'out',
      referenceType: 'salary',
      referenceId: employee.id,
      referenceNo: payNo,
      partyName: employee.name,
      partyPhone: employee.phone,
      amount: amt,
      method,
      accountId: targetAccount?.id || '',
      paymentDate: paymentDate || todayISO(),
      note: clampStr(
        note || `${payType === 'advance' ? 'অগ্রিম বেতন' : 'মাসিক বেতন'} — ${employee.name}`,
        FIELD_LIMITS.note,
      ),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'ledgerEntries', createSafeId('ldg')), {
      ownerId: uid,
      type: 'expense',
      category: 'কর্মচারী বেতন',
      title: clampStr(
        `${payType === 'advance' ? 'কর্মচারী অগ্রিম' : 'বেতন প্রদান'} — ${employee.name}`,
        FIELD_LIMITS.title,
      ),
      amount: amt,
      method,
      accountId: targetAccount?.id || '',
      accountName: targetAccount?.name || '',
      entryDate: paymentDate || todayISO(),
      entryTime: nowTimeHHMM(),
      referenceNo: payNo,
      receiptRef: '',
      note: clampStr(note || employee.roleTitle, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (targetAccount) {
      batch.update(doc(db, 'accounts', targetAccount.id), {
        balance: increment(-amt),
        updatedAt: serverTimestamp(),
      });
    }

    addAuditToBatch(
      batch,
      uid,
      actor,
      'EMPLOYEE_PAYOUT',
      'employee',
      employee.id,
      `Paid ৳${amt} (${payType}) to ${employee.name}`,
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `employees/${employee.id}`);
  }
}

export async function deleteEmployee(employeeId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'employees', employeeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `employees/${employeeId}`);
  }
}

export async function seedSampleBusinessData(
  uid: string,
  business: BusinessProfile,
  accounts: AccountWallet[],
  actor: ActorContext,
): Promise<void> {
  const existingSnap = await getDocs(
    query(collection(db, 'products'), where('ownerId', '==', uid), limit(1)),
  );
  if (!existingSnap.empty) return;

  const today = todayISO();
  const batch = writeBatch(db);
  const cashAcc = resolveAccountByMethodOrId(accounts, 'cash');
  const bkashAcc = resolveAccountByMethodOrId(accounts, 'bkash');

  const p1Id = createSafeId('prd');
  const p2Id = createSafeId('prd');
  const p3Id = createSafeId('prd');

  const sampleProducts = [
    {
      id: p1Id,
      name: 'মিনিকেট চাল (২৫ কেজি)',
      sku: 'RICE-25',
      category: 'মুদি ও খাদ্যপণ্য',
      unit: 'বস্তা',
      purchasePrice: 1750,
      salePrice: 1920,
      wholesalePrice: 1850,
      stockQty: 28,
      reorderLevel: 8,
    },
    {
      id: p2Id,
      name: 'সয়াবিন তেল (৫ লিটার)',
      sku: 'OIL-05',
      category: 'মুদি ও খাদ্যপণ্য',
      unit: 'বোতল',
      purchasePrice: 820,
      salePrice: 880,
      wholesalePrice: 855,
      stockQty: 42,
      reorderLevel: 10,
    },
    {
      id: p3Id,
      name: 'মসুর ডাল দেশি',
      sku: 'DAL-01',
      category: 'মুদি ও খাদ্যপণ্য',
      unit: 'কেজি',
      purchasePrice: 125,
      salePrice: 145,
      wholesalePrice: 138,
      stockQty: 6,
      reorderLevel: 15,
    },
  ];

  for (const p of sampleProducts) {
    batch.set(doc(db, 'products', p.id), {
      ownerId: uid,
      ...p,
      batchNumber: 'BATCH-2026',
      expiryDate: '',
      damagedQty: 0,
      imageUrl: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const sale1Id = createSafeId('sal');
  const memo1 = `${business.memoPrefix || 'MEM'}-${business.nextMemoSeq}`;
  const token1 = `${business.tokenPrefix || 'TKN'}-${String(business.nextTokenSeq).padStart(3, '0')}`;
  batch.set(doc(db, 'sales', sale1Id), {
    ownerId: uid,
    memoNo: memo1,
    tokenNo: token1,
    customerName: 'রফিকুল ইসলাম',
    customerPhone: '01711-223344',
    itemsSummary: 'মিনিকেট চাল (২৫ কেজি) (২ বস্তা)',
    itemCount: 1,
    subtotal: 3840,
    discount: 40,
    deliveryCharge: 0,
    totalAmount: 3800,
    cogsTotal: 3500,
    paidAmount: 3800,
    dueAmount: 0,
    dueDate: '',
    paymentMethod: 'cash',
    accountId: cashAcc?.id || '',
    paymentStatus: 'paid',
    tokenStatus: 'ready',
    isReturned: false,
    saleDate: today,
    note: 'কাউন্টার ডেলিভারি',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'sales', sale1Id, 'items', createSafeId('itm')), {
    ownerId: uid,
    saleId: sale1Id,
    productId: p1Id,
    productName: 'মিনিকেট চাল (২৫ কেজি)',
    unit: 'বস্তা',
    quantity: 2,
    unitPrice: 1920,
    unitCost: 1750,
    lineTotal: 3840,
    createdAt: serverTimestamp(),
  });

  const sale2Id = createSafeId('sal');
  const memo2 = `${business.memoPrefix || 'MEM'}-${business.nextMemoSeq + 1}`;
  const token2 = `${business.tokenPrefix || 'TKN'}-${String(business.nextTokenSeq + 1).padStart(3, '0')}`;
  batch.set(doc(db, 'sales', sale2Id), {
    ownerId: uid,
    memoNo: memo2,
    tokenNo: token2,
    customerName: 'কামাল ট্রেডার্স',
    customerPhone: '01819-556677',
    itemsSummary: 'সয়াবিন তেল (৫ লিটার) (৩ বোতল)',
    itemCount: 1,
    subtotal: 2640,
    discount: 0,
    deliveryCharge: 60,
    totalAmount: 2700,
    cogsTotal: 2460,
    paidAmount: 1500,
    dueAmount: 1200,
    dueDate: today,
    paymentMethod: 'bkash',
    accountId: bkashAcc?.id || '',
    paymentStatus: 'partial',
    tokenStatus: 'queued',
    isReturned: false,
    saleDate: today,
    note: 'বাকি ১২০০ টাকা আদায়যোগ্য',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'sales', sale2Id, 'items', createSafeId('itm')), {
    ownerId: uid,
    saleId: sale2Id,
    productId: p2Id,
    productName: 'সয়াবিন তেল (৫ লিটার)',
    unit: 'বোতল',
    quantity: 3,
    unitPrice: 880,
    unitCost: 820,
    lineTotal: 2640,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'couriers', createSafeId('cur')), {
    ownerId: uid,
    orderId: 'ORD-501',
    saleId: sale2Id,
    customerName: 'তানভীর আহমেদ',
    customerPhone: '01912-334455',
    deliveryAddress: 'মিরপুর ১০, ঢাকা',
    productDetails: 'সয়াবিন তেল ২ বোতল',
    productValue: 1760,
    courierProvider: 'Steadfast',
    consignmentId: 'SF-994210',
    bookingDate: today,
    deliveryDate: '',
    deliveryCharge: 80,
    codAmount: 1840,
    codCharge: 18,
    expectedSettlement: 1742,
    actualReceived: 0,
    settlementDate: '',
    isSettled: false,
    returnRestocked: false,
    status: 'IN TRANSIT',
    note: 'কুরিয়ারে পাঠানো হয়েছে',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'ledgerEntries', createSafeId('ldg')), {
    ownerId: uid,
    type: 'income',
    category: 'পণ্য বিক্রয়',
    title: `বিক্রয় মেমো ${memo1} — রফিকুল ইসলাম`,
    amount: 3800,
    method: 'cash',
    accountId: cashAcc?.id || '',
    accountName: cashAcc?.name || '',
    entryDate: today,
    entryTime: nowTimeHHMM(),
    referenceNo: memo1,
    receiptRef: '',
    note: 'নগদ বিক্রি',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (cashAcc) {
    batch.update(doc(db, 'accounts', cashAcc.id), {
      balance: increment(3800),
      updatedAt: serverTimestamp(),
    });
  }
  if (bkashAcc) {
    batch.update(doc(db, 'accounts', bkashAcc.id), {
      balance: increment(1500),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'businesses', uid), {
    nextMemoSeq: increment(2),
    nextTokenSeq: increment(2),
    updatedAt: serverTimestamp(),
  });

  addAuditToBatch(batch, uid, actor, 'SEED_DEMO', 'business', uid, 'Loaded sample Smart Hisab data');

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedSampleBusinessData');
  }
}
