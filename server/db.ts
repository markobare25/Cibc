import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteField,
  query,
  where,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import {
  getInstrumentSpec,
  calculatePositionPnL,
  calculateRequiredMargin,
  type InstrumentSpec,
  type RateMap,
} from '../src/data/instrumentSpecs.ts';
import { marketDataService, type MarketQuote, checkMarketSession } from './marketData.ts';
import { SEEDED_APP_REVIEWS } from './seedReviews.ts';

export interface ClientRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  balance: number;
  currency: string;
  registrationDate: string;
  joinedDate: string;
  isVerified: boolean;
  kycStatus: 'not_started' | 'in_progress' | 'approved';
  country: string;
  accountNumber: string;
  createdAt: string;
  updatedAt: string;
  role: 'client';
  referralCode: string;
  referredBy?: string;
  referralCount?: number;
  referralBalance?: number;
  referralProfit?: number;
  firstDepositBonusClaimed?: boolean;
  firstDepositBonusAmount?: number;
  bonusBalance?: number;
  demoBalance?: number;
  favorites?: string[];
}

export interface AdminRecord {
  id: string;
  email: string;
  passwordHash: string;
  role: 'admin';
  lastLogin?: string;
}

export interface BalanceTransactionRecord {
  id: string;
  clientId: string;
  clientEmail: string;
  type: 'deposit' | 'withdrawal' | 'adjustment';
  amount: number;
  previousBalance: number;
  newBalance: number;
  note: string;
  performedBy: string; // admin email or 'system'
  timestamp: string;
}

export interface CopyApplicationRecord {
  id: string;
  clientId: string;
  clientEmail: string;
  strategyId: string;
  strategyName: string;
  status: 'approved' | 'pending';
  copyCode: string;
  appliedAt: string;
  authorizedAt?: string;
  note?: string;
}

export interface CopiedStrategyRecord {
  id: string;
  clientId: string;
  strategyId: string;
  strategyName: string;
  amount: number;
  copiedAt: string;
  status: 'active' | 'stopped';
}

export interface TradePositionRecord {
  id: string;
  userId: string;
  accountId: string;
  accountType?: 'real' | 'demo';
  environment?: 'real' | 'demo';
  symbol: string;
  type: 'BUY' | 'SELL';
  volume: number;
  openPrice: number;
  currentPrice: number;
  closePrice?: number;
  sl?: number;
  tp?: number;
  pnl: number;
  netPnl?: number;
  margin: number;
  swap: number;
  openTime: string;
  openedAt: string;
  updatedAt?: string;
  closedAt?: string;
  clientOrderId?: string;
  status: 'OPEN' | 'CLOSED';
}

export interface ClosedTradeRecord {
  id: string;
  userId: string;
  accountId: string;
  accountType?: 'real' | 'demo';
  environment?: 'real' | 'demo';
  symbol: string;
  type: 'BUY' | 'SELL';
  volume: number;
  openPrice: number;
  closePrice: number;
  pnl: number;
  netPnl: number;
  fees: number;
  swap: number;
  openTime: string;
  closeTime: string;
  openedAt: string;
  closedAt: string;
  status: 'CLOSED';
}

export interface PendingOrderRecord {
  id: string;
  userId: string;
  accountId: string;
  accountType?: 'real' | 'demo';
  environment?: 'real' | 'demo';
  symbol: string;
  type: 'BUY_LIMIT' | 'SELL_LIMIT' | 'BUY_STOP' | 'SELL_STOP';
  volume: number;
  orderPrice: number;
  currentPrice: number;
  sl?: number;
  tp?: number;
  status: 'PENDING' | 'TRIGGERED' | 'CANCELLED';
  createdAt: string;
  updatedAt?: string;
}

export interface SupportChatMessage {
  id: string;
  clientId: string;
  clientName: string;
  accountNumber: string;
  sender: 'client' | 'admin';
  senderName: string;
  text: string;
  timestamp: string;
  readByClient: boolean;
  readByAdmin: boolean;
  createdAt: number;
}

export interface SupportChatSession {
  clientId: string;
  clientName: string;
  clientEmail: string;
  accountNumber: string;
  lastMessage: string;
  lastMessageSender: 'client' | 'admin';
  lastMessageTimestamp: string;
  lastMessageAt: number;
  unreadCountAdmin: number;
  unreadCountClient: number;
  status: 'active' | 'resolved';
}

export interface AppReviewRecord {
  id: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedUser: boolean;
  helpfulYes: number;
  helpfulNo: number;
  voterKeys?: string[];
  createdAt: string;
  updatedAt: string;
}

interface DatabaseSchema {
  clients: ClientRecord[];
  admins: AdminRecord[];
  transactions: BalanceTransactionRecord[];
  copyApplications?: CopyApplicationRecord[];
  copiedStrategies?: CopiedStrategyRecord[];
  positions?: TradePositionRecord[];
  tradeHistory?: ClosedTradeRecord[];
  pendingOrders?: PendingOrderRecord[];
  chatSessions?: SupportChatSession[];
  chatMessages?: SupportChatMessage[];
  appReviews?: AppReviewRecord[];
  reviewsSeeded?: boolean;
}

// --------------------------------------------------------------------------
// FIREBASE FIRESTORE CONNECTION
// --------------------------------------------------------------------------
let firestoreDb: Firestore | null = null;
try {
  const firebaseApp = !getApps().length ? initializeApp(firebaseConfig) : getApp();
  firestoreDb = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
  console.log('[Firestore] Connected to database:', firebaseConfig.firestoreDatabaseId);
} catch (err) {
  console.warn('[Firestore] Failed to initialize Firestore, running with local disk store:', err);
}

// Password hashing utilities using Node's native crypto (scrypt)
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password.trim(), salt, 64);
  return `${salt}:${derivedKey.toString('hex')}`;
}

export function verifyPassword(password: string, storedHash?: string): boolean {
  if (!storedHash || !password) return false;
  const cleanPassword = password.trim();
  const cleanStored = storedHash.trim();

  // 1. Direct match (plain text or legacy representation)
  if (cleanStored === cleanPassword || cleanStored === password) {
    return true;
  }

  // 2. Direct match case-insensitive
  if (cleanStored.toLowerCase() === cleanPassword.toLowerCase()) {
    return true;
  }

  // 3. Scrypt hash verification (salt:derivedKeyHex)
  try {
    const parts = cleanStored.split(':');
    if (parts.length === 2) {
      const [salt, key] = parts;
      const keyBuffer = Buffer.from(key, 'hex');

      // Test with trimmed password
      const derivedKeyClean = crypto.scryptSync(cleanPassword, salt, 64);
      if (crypto.timingSafeEqual(keyBuffer, derivedKeyClean)) {
        return true;
      }

      // Test with raw password if different
      if (cleanPassword !== password) {
        const derivedKeyRaw = crypto.scryptSync(password, salt, 64);
        if (crypto.timingSafeEqual(keyBuffer, derivedKeyRaw)) {
          return true;
        }
      }
    }
  } catch {
    // Ignore comparison errors and return false
  }

  return false;
}

// Database directory & file path
function getDbFilePath(): string {
  const isServerless = process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME;
  if (isServerless) {
    const tmpDir = path.join('/tmp', 'apex_db');
    if (!fs.existsSync(tmpDir)) {
      try {
        fs.mkdirSync(tmpDir, { recursive: true });
      } catch (err) {
        console.error('Failed to create tmp dir', err);
      }
    }
    return path.join(tmpDir, 'database.json');
  }

  const dataDir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
    } catch (err) {
      console.error('Failed to create data dir', err);
    }
  }
  return path.join(dataDir, 'database.json');
}

// Memory cache for superfast response times with disk persistence
let dbCache: DatabaseSchema | null = null;
let lastReviewsFirestoreSync = 0;

function getInitialData(): DatabaseSchema {
  const adminEmail = 'kipkemoiharon4@gmail.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Slate#1206';
  const adminPasswordHash = hashPassword(adminPassword);

  return {
    admins: [
      {
        id: 'admin-1',
        email: adminEmail,
        passwordHash: adminPasswordHash,
        role: 'admin',
      },
    ],
    clients: [],
    transactions: [],
  };
}

// Referral code generation
export function generateReferralCode(name: string): string {
  const letters = name.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase();
  const prefix = (letters.length >= 3 ? letters : 'EXN').slice(0, 4);
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${randomNum}`;
}

export function loadDatabase(): DatabaseSchema {
  if (dbCache) {
    return dbCache;
  }

  const dbPath = getDbFilePath();
  try {
    if (fs.existsSync(dbPath)) {
      const content = fs.readFileSync(dbPath, 'utf-8');
      const parsed = JSON.parse(content) as DatabaseSchema;

      // Ensure admin exists
      const targetAdminEmail = 'kipkemoiharon4@gmail.com';
      const hasAdmin = parsed.admins && parsed.admins.some(
        (a) => a.email.toLowerCase() === targetAdminEmail.toLowerCase()
      );

      if (!hasAdmin) {
        if (!parsed.admins) parsed.admins = [];
        const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@ApexMarkets2026!';
        parsed.admins.push({
          id: 'admin-1',
          email: targetAdminEmail,
          passwordHash: hashPassword(adminPassword),
          role: 'admin',
        });
      }

      // Ensure all clients have referralCode and referral tracking properties
      if (parsed.clients) {
        parsed.clients.forEach((c) => {
          if (!c.referralCode) {
            c.referralCode = generateReferralCode(c.fullName || c.email);
          }
          if (c.referralCount === undefined) c.referralCount = 0;
          if (c.referralBalance === undefined) c.referralBalance = 0;
          if (c.referralProfit === undefined) c.referralProfit = 0;
          if (c.firstDepositBonusClaimed === undefined) c.firstDepositBonusClaimed = false;
          if (c.firstDepositBonusAmount === undefined) c.firstDepositBonusAmount = 0;
          if (c.bonusBalance === undefined) c.bonusBalance = 0;
          if (c.demoBalance === undefined) c.demoBalance = 10000.00;
        });
      }

      if (!parsed.copyApplications) parsed.copyApplications = [];
      if (!parsed.copiedStrategies) parsed.copiedStrategies = [];
      if (!parsed.positions) parsed.positions = [];
      if (!parsed.tradeHistory) parsed.tradeHistory = [];
      if (!parsed.pendingOrders) parsed.pendingOrders = [];
      if (!parsed.chatSessions) parsed.chatSessions = [];
      if (!parsed.chatMessages) parsed.chatMessages = [];
      if (!parsed.appReviews) parsed.appReviews = [];

      if (!parsed.reviewsSeeded) {
        const existingIds = new Set(parsed.appReviews.map((r) => r.id));
        for (const seed of SEEDED_APP_REVIEWS) {
          if (!existingIds.has(seed.id)) {
            parsed.appReviews.push(seed);
          }
        }
        parsed.reviewsSeeded = true;
        dbCache = parsed;
        saveDatabase(parsed);
        return dbCache;
      }

      dbCache = parsed;
      return dbCache;
    }
  } catch (err) {
    console.error('Error reading database file, initializing fresh store:', err);
  }

  // Initialize fresh database
  dbCache = getInitialData();
  dbCache.copyApplications = [];
  dbCache.copiedStrategies = [];
  dbCache.positions = [];
  dbCache.tradeHistory = [];
  dbCache.pendingOrders = [];
  dbCache.chatSessions = [];
  dbCache.chatMessages = [];
  dbCache.appReviews = [...SEEDED_APP_REVIEWS];
  dbCache.reviewsSeeded = true;
  saveDatabase(dbCache);
  return dbCache;
}

export function saveDatabase(data: DatabaseSchema): void {
  dbCache = data;
  const dbPath = getDbFilePath();
  try {
    const json = JSON.stringify(data, null, 2);
    const tempPath = `${dbPath}.${Date.now()}.tmp`;
    fs.writeFileSync(tempPath, json, 'utf-8');
    fs.renameSync(tempPath, dbPath);
  } catch (err) {
    console.error('Error saving database file:', err);
  }
}

// --------------------------------------------------------------------------
// FIRESTORE BACKGROUND SYNC
// --------------------------------------------------------------------------
export async function syncFromFirestore(): Promise<void> {
  if (!firestoreDb) return;
  try {
    const db = loadDatabase();
    let dirty = false;

    // 1. Pull clients from Firestore
    const clientsSnap = await getDocs(collection(firestoreDb, 'clients'));
    clientsSnap.forEach((d) => {
      const remoteClient = d.data() as ClientRecord;
      if (!remoteClient || (!remoteClient.id && !remoteClient.email)) return;
      const remoteEmail = (remoteClient.email || '').trim().toLowerCase();
      const idx = db.clients.findIndex(
        (c) =>
          (remoteClient.id && c.id === remoteClient.id) ||
          (remoteEmail && (c.email || '').trim().toLowerCase() === remoteEmail)
      );
      if (idx !== -1) {
        // Once verified = true, it must remain true unless an authorized backend/admin action explicitly changes it.
        const isVerified = Boolean(db.clients[idx].isVerified || remoteClient.isVerified);
        const kycStatus = isVerified ? 'approved' : (remoteClient.kycStatus || db.clients[idx].kycStatus || 'not_started');
        db.clients[idx] = { ...db.clients[idx], ...remoteClient, isVerified, kycStatus };
      } else if (remoteClient.id && remoteEmail) {
        db.clients.push(remoteClient);
      }
      dirty = true;
    });

    // 2. Upload any local clients that don't exist yet in Firestore
    for (const client of db.clients) {
      try {
        const clientRef = doc(firestoreDb, 'clients', client.id);
        await setDoc(clientRef, client, { merge: true });
      } catch (e) {
        console.warn(`[Firestore] Failed to sync client ${client.id}:`, e);
      }
    }

    // 3. Pull transactions from Firestore
    const txnsSnap = await getDocs(collection(firestoreDb, 'transactions'));
    txnsSnap.forEach((d) => {
      const remoteTxn = d.data() as BalanceTransactionRecord;
      if (!db.transactions.some((t) => t.id === remoteTxn.id)) {
        db.transactions.unshift(remoteTxn);
        dirty = true;
      }
    });

    // 3b. Upload local transactions to Firestore
    for (const txn of db.transactions) {
      try {
        const cleanTxn = Object.fromEntries(Object.entries(txn).filter(([_, v]) => v !== undefined));
        await setDoc(doc(firestoreDb, 'transactions', txn.id), cleanTxn, { merge: true });
      } catch (e) {
        console.warn(`[Firestore] Failed to sync txn ${txn.id}:`, e);
      }
    }

    // 4. Pull positions from Firestore
    const posSnap = await getDocs(collection(firestoreDb, 'positions'));
    posSnap.forEach((d) => {
      const remotePos = d.data() as TradePositionRecord;
      if (!db.positions) db.positions = [];
      const idx = db.positions.findIndex((p) => p.id === remotePos.id);
      if (idx !== -1) {
        db.positions[idx] = { ...db.positions[idx], ...remotePos };
      } else if (remotePos.status === 'OPEN') {
        db.positions.push(remotePos);
      }
      dirty = true;
    });

    // 4b. Upload local positions to Firestore
    if (db.positions && db.positions.length > 0) {
      for (const pos of db.positions) {
        try {
          const cleanPos = Object.fromEntries(Object.entries(pos).filter(([_, v]) => v !== undefined));
          await setDoc(doc(firestoreDb, 'positions', pos.id), cleanPos, { merge: true });
        } catch (e) {
          console.warn(`[Firestore] Failed to sync position ${pos.id}:`, e);
        }
      }
    }

    // 5. Pull pending orders from Firestore
    const pendingSnap = await getDocs(collection(firestoreDb, 'pendingOrders'));
    pendingSnap.forEach((d) => {
      const remoteOrder = d.data() as PendingOrderRecord;
      if (!db.pendingOrders) db.pendingOrders = [];
      const idx = db.pendingOrders.findIndex((o) => o.id === remoteOrder.id);
      if (idx !== -1) {
        db.pendingOrders[idx] = { ...db.pendingOrders[idx], ...remoteOrder };
      } else if (remoteOrder.status === 'PENDING') {
        db.pendingOrders.push(remoteOrder);
      }
      dirty = true;
    });

    // 5b. Upload local pending orders to Firestore
    if (db.pendingOrders && db.pendingOrders.length > 0) {
      for (const ord of db.pendingOrders) {
        try {
          const cleanOrd = Object.fromEntries(Object.entries(ord).filter(([_, v]) => v !== undefined));
          await setDoc(doc(firestoreDb, 'pendingOrders', ord.id), cleanOrd, { merge: true });
        } catch (e) {
          console.warn(`[Firestore] Failed to sync pending order ${ord.id}:`, e);
        }
      }
    }

    // 6. Pull closed trade history from Firestore
    const historySnap = await getDocs(collection(firestoreDb, 'tradeHistory'));
    historySnap.forEach((d) => {
      const remoteTrade = d.data() as ClosedTradeRecord;
      if (!db.tradeHistory) db.tradeHistory = [];
      const idx = db.tradeHistory.findIndex((t) => t.id === remoteTrade.id);
      if (idx !== -1) {
        db.tradeHistory[idx] = { ...db.tradeHistory[idx], ...remoteTrade };
      } else {
        db.tradeHistory.unshift(remoteTrade);
      }
      dirty = true;
    });

    // 6b. Upload local closed trade history to Firestore
    if (db.tradeHistory && db.tradeHistory.length > 0) {
      for (const trade of db.tradeHistory) {
        try {
          const cleanTrade = Object.fromEntries(Object.entries(trade).filter(([_, v]) => v !== undefined));
          await setDoc(doc(firestoreDb, 'tradeHistory', trade.id), cleanTrade, { merge: true });
        } catch (e) {
          console.warn(`[Firestore] Failed to sync tradeHistory ${trade.id}:`, e);
        }
      }
    }

    // 7. Pull app reviews from Firestore
    const reviewsSnap = await getDocs(collection(firestoreDb, 'app_reviews'));
    const remoteReviewIds = new Set<string>();
    reviewsSnap.forEach((d) => {
      const remoteReview = d.data() as AppReviewRecord;
      if (!db.appReviews) db.appReviews = [];
      if (!remoteReview?.id) return;
      remoteReviewIds.add(remoteReview.id);
      const idx = db.appReviews.findIndex((r) => r.id === remoteReview.id);
      if (idx !== -1) {
        db.appReviews[idx] = { ...db.appReviews[idx], ...remoteReview };
      } else {
        db.appReviews.push(remoteReview);
      }
      dirty = true;
    });

    if (db.appReviews && db.appReviews.length > 0) {
      for (const rev of db.appReviews) {
        if (remoteReviewIds.has(rev.id)) continue;
        try {
          const cleanRev = Object.fromEntries(Object.entries(rev).filter(([_, v]) => v !== undefined));
          await setDoc(doc(firestoreDb, 'app_reviews', rev.id), cleanRev, { merge: true });
        } catch (e) {
          console.warn(`[Firestore] Failed to sync app review ${rev.id}:`, e);
        }
      }
    }
    lastReviewsFirestoreSync = Date.now();

    if (dirty) {
      saveDatabase(db);
    }
  } catch (err) {
    console.warn('[Firestore] syncFromFirestore warning:', err);
  }
}


// Trigger initial sync on startup asynchronously
syncFromFirestore().catch((err) => console.warn('[Firestore] Initial sync failed:', err));

// --------------------------------------------------------------------------
// CLIENT QUERIES AND MUTATIONS
// --------------------------------------------------------------------------
export async function getAllClients(): Promise<Omit<ClientRecord, 'passwordHash'>[]> {
  const db = loadDatabase();
  // Attempt to refresh from Firestore if available
  if (firestoreDb) {
    try {
      const snap = await getDocs(collection(firestoreDb, 'clients'));
      snap.forEach((d) => {
        const remote = d.data() as ClientRecord;
        const idx = db.clients.findIndex((c) => c.id === remote.id);
        if (idx !== -1) {
          const isVerified = Boolean(db.clients[idx].isVerified || remote.isVerified);
          const kycStatus = isVerified ? 'approved' : (remote.kycStatus || db.clients[idx].kycStatus || 'not_started');
          db.clients[idx] = { ...db.clients[idx], ...remote, isVerified, kycStatus };
        } else {
          db.clients.push(remote);
        }
      });
      saveDatabase(db);
    } catch {
      // ignore
    }
  }
  return db.clients.map(({ passwordHash: _p, ...client }) => client);
}

export async function getClientById(id: string): Promise<ClientRecord | undefined> {
  const db = loadDatabase();
  let local = db.clients.find((c) => c.id === id);

  if (firestoreDb) {
    try {
      const snap = await getDoc(doc(firestoreDb, 'clients', id));
      if (snap.exists()) {
        const remote = snap.data() as ClientRecord;
        const isVerified = Boolean(remote.isVerified || local?.isVerified);
        const kycStatus = isVerified ? 'approved' : (remote.kycStatus || local?.kycStatus || 'not_started');
        const merged: ClientRecord = {
          ...(local || {}),
          ...remote,
          isVerified,
          kycStatus,
        };
        const idx = db.clients.findIndex((c) => c.id === id);
        if (idx !== -1) {
          db.clients[idx] = merged;
        } else {
          db.clients.push(merged);
        }
        saveDatabase(db);
        return merged;
      }
    } catch {
      // ignore
    }
  }

  return local;
}

export async function getClientByEmail(emailOrIdentifier: string): Promise<ClientRecord | undefined> {
  const db = loadDatabase();
  const normalized = emailOrIdentifier.trim().toLowerCase();
  const digitsOnly = emailOrIdentifier.replace(/[^0-9]/g, '');

  let local = db.clients.find(
    (c) =>
      c.email.trim().toLowerCase() === normalized ||
      c.accountNumber === normalized ||
      (digitsOnly && c.accountNumber === digitsOnly) ||
      c.id.toLowerCase() === normalized
  );

  if (firestoreDb) {
    try {
      let q = query(collection(firestoreDb, 'clients'), where('email', '==', normalized));
      let snap = await getDocs(q);
      if (snap.empty && digitsOnly) {
        q = query(collection(firestoreDb, 'clients'), where('accountNumber', '==', digitsOnly));
        snap = await getDocs(q);
      }
      if (!snap.empty) {
        const remote = snap.docs[0].data() as ClientRecord;
        const isVerified = Boolean(remote.isVerified || local?.isVerified);
        const kycStatus = isVerified ? 'approved' : (remote.kycStatus || local?.kycStatus || 'not_started');
        const merged: ClientRecord = {
          ...(local || {}),
          ...remote,
          isVerified,
          kycStatus,
        };
        const remoteEmail = (remote.email || '').trim().toLowerCase();
        const idx = db.clients.findIndex(
          (c) => c.id === remote.id || (remoteEmail && (c.email || '').trim().toLowerCase() === remoteEmail)
        );
        if (idx !== -1) {
          db.clients[idx] = merged;
        } else {
          db.clients.push(merged);
        }
        saveDatabase(db);
        return merged;
      }
    } catch (err) {
      console.warn('[Firestore] getClientByEmail error:', err);
    }
  }

  return local;
}

export async function getClientByPhone(phone: string): Promise<ClientRecord | undefined> {
  const db = loadDatabase();
  const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
  const local = db.clients.find((c) => c.phone.replace(/[\s\-\(\)]/g, '') === cleanPhone);
  if (local) return local;

  if (firestoreDb) {
    try {
      const q = query(collection(firestoreDb, 'clients'), where('phone', '==', phone.trim()));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const remote = snap.docs[0].data() as ClientRecord;
        db.clients.push(remote);
        saveDatabase(db);
        return remote;
      }
    } catch {
      // ignore
    }
  }

  return undefined;
}

export interface CreateClientInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  country?: string;
  initialBalance?: number;
  referralCode?: string;
}

export async function createClient(input: CreateClientInput): Promise<{
  success: boolean;
  client?: Omit<ClientRecord, 'passwordHash'>;
  error?: string;
  conflictField?: 'email' | 'phone';
}> {
  const db = loadDatabase();

  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanPhone = input.phone.replace(/[\s\-\(\)]/g, '');

  // 1. Check duplicate email in local cache or Firestore
  const existingEmail = await getClientByEmail(normalizedEmail);
  if (existingEmail) {
    return {
      success: false,
      conflictField: 'email',
      error: 'This email is already registered. Please proceed to log in.',
    };
  }

  // 2. Check duplicate phone in local cache or Firestore
  const existingPhone = await getClientByPhone(input.phone);
  if (existingPhone) {
    return {
      success: false,
      conflictField: 'phone',
      error: 'This phone number is already registered. Please proceed to log in.',
    };
  }

  // 3. Process optional referral code relationship
  let referredByCode: string | undefined = undefined;
  if (input.referralCode && input.referralCode.trim()) {
    const searchCode = input.referralCode.trim().toUpperCase();
    const referrer = db.clients.find(
      (c) => (c.referralCode && c.referralCode.toUpperCase() === searchCode) ||
             (c.accountNumber && c.accountNumber === searchCode)
    );
    if (referrer) {
      referredByCode = referrer.referralCode || searchCode;
      referrer.referralCount = (referrer.referralCount || 0) + 1;
      referrer.referralProfit = Number(((referrer.referralProfit || 0) + 25.0).toFixed(2));
      referrer.referralBalance = Number(((referrer.referralBalance || 0) + 25.0).toFixed(2));
      if (firestoreDb) {
        setDoc(doc(firestoreDb, 'clients', referrer.id), referrer, { merge: true }).catch(() => null);
      }
    }
  }

  // Generate a unique referral code for the new account
  let newClientReferralCode = generateReferralCode(input.fullName);
  while (db.clients.some((c) => c.referralCode === newClientReferralCode)) {
    newClientReferralCode = generateReferralCode(input.fullName);
  }

  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const joinedDate = `${months[now.getMonth()]} ${now.getFullYear()}`;

  // Random 9-digit institutional account number
  const accountNumber = `224${Math.floor(100000 + Math.random() * 900000)}`;

  const newClient: ClientRecord = {
    id: `usr-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 90 + 10)}`,
    fullName: input.fullName.trim(),
    email: normalizedEmail,
    phone: input.phone.trim(),
    passwordHash: hashPassword(input.password),
    balance: Number(input.initialBalance !== undefined ? input.initialBalance : 0.00),
    currency: 'USD',
    registrationDate: dateStr,
    joinedDate,
    isVerified: false,
    kycStatus: 'not_started',
    country: input.country || 'Global',
    accountNumber,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    role: 'client',
    referralCode: newClientReferralCode,
    referredBy: referredByCode,
    referralCount: 0,
    referralBalance: 0.00,
    referralProfit: 0.00,
    firstDepositBonusClaimed: false,
    firstDepositBonusAmount: 0.00,
    bonusBalance: 0.00,
    demoBalance: 10000.00,
    favorites: ['BTC', 'XAU/USD', 'XAG/USD', 'EUR/USD', 'GBP/USD', 'USD/JPY', 'USOIL', 'USTEC', 'AAPL'],
  };

  // Save to memory cache & disk
  db.clients.push(newClient);
  saveDatabase(db);

  // Save permanently to Firebase Firestore
  if (firestoreDb) {
    try {
      await setDoc(doc(firestoreDb, 'clients', newClient.id), newClient);
      console.log(`[Firestore] Successfully persisted client: ${newClient.email} (${newClient.id})`);
    } catch (err) {
      console.error('[Firestore] Failed to save client document:', err);
    }
  }

  const { passwordHash: _p, ...safeClient } = newClient;
  return {
    success: true,
    client: safeClient,
  };
}

export async function updateClientFavorites(
  clientId: string,
  favorites: string[]
): Promise<{ success: boolean; favorites?: string[]; error?: string }> {
  const db = loadDatabase();
  let client = db.clients.find(
    (c) => c.id === clientId || c.accountNumber === clientId || c.email?.toLowerCase() === clientId.toLowerCase()
  );

  if (!client && firestoreDb) {
    try {
      const snap = await getDoc(doc(firestoreDb, 'clients', clientId));
      if (snap.exists()) {
        client = snap.data() as ClientRecord;
        db.clients.push(client);
      }
    } catch {
      // ignore
    }
  }

  if (!client) {
    return { success: false, error: 'Client not found in database.' };
  }

  const normalizedFavorites = Array.from(
    new Set(
      (favorites || [])
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean)
    )
  );

  client.favorites = normalizedFavorites;
  client.updatedAt = new Date().toISOString();
  saveDatabase(db);

  if (firestoreDb) {
    try {
      await Promise.race([
        setDoc(
          doc(firestoreDb, 'clients', client.id),
          {
            favorites: normalizedFavorites,
            updatedAt: client.updatedAt,
          },
          { merge: true }
        ),
        new Promise<null>((r) => setTimeout(() => r(null), 2500)),
      ]);
    } catch (err) {
      console.warn('[Firestore] Failed to persist favorites:', err);
    }
  }

  return {
    success: true,
    favorites: normalizedFavorites,
  };
}

export async function updateClientBalance(
  clientId: string,
  options: {
    action: 'add' | 'set';
    amount: number;
    note?: string;
    adminEmail?: string;
  }
): Promise<{
  success: boolean;
  client?: Omit<ClientRecord, 'passwordHash'>;
  previousBalance?: number;
  newBalance?: number;
  error?: string;
}> {
  const db = loadDatabase();
  let client = db.clients.find((c) => c.id === clientId);

  if (!client && firestoreDb) {
    try {
      const snap = await getDoc(doc(firestoreDb, 'clients', clientId));
      if (snap.exists()) {
        client = snap.data() as ClientRecord;
        db.clients.push(client);
      }
    } catch {
      // ignore
    }
  }

  if (!client) {
    return { success: false, error: 'Client not found in database.' };
  }

  const prevBalance = client.balance;
  let targetBalance = prevBalance;

  if (options.action === 'add') {
    targetBalance = Number((prevBalance + options.amount).toFixed(2));
  } else if (options.action === 'set') {
    targetBalance = Number(options.amount.toFixed(2));
  }

  client.balance = targetBalance;
  client.updatedAt = new Date().toISOString();

  // Record transaction
  const txnRecord: BalanceTransactionRecord = {
    id: `TXN-${Date.now().toString().slice(-6)}`,
    clientId: client.id,
    clientEmail: client.email,
    type: targetBalance >= prevBalance ? 'deposit' : 'withdrawal',
    amount: Math.abs(targetBalance - prevBalance),
    previousBalance: prevBalance,
    newBalance: targetBalance,
    note: options.note || `Admin Balance Adjustment (${options.action === 'add' ? '+' : ''}${options.amount})`,
    performedBy: options.adminEmail || 'kipkemoiharon4@gmail.com',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
  };

  db.transactions.unshift(txnRecord);
  saveDatabase(db);

  // Sync to Firestore
  if (firestoreDb) {
    try {
      await updateDoc(doc(firestoreDb, 'clients', client.id), {
        balance: targetBalance,
        updatedAt: client.updatedAt,
      });
      await setDoc(doc(firestoreDb, 'transactions', txnRecord.id), txnRecord);
    } catch (err) {
      console.warn('[Firestore] Failed to update balance in Firestore:', err);
    }
  }

  const { passwordHash: _p, ...safeClient } = client;
  return {
    success: true,
    client: safeClient,
    previousBalance: prevBalance,
    newBalance: targetBalance,
  };
}

export async function updateClientDemoBalance(
  clientId: string,
  options: {
    action: 'add' | 'set';
    amount: number;
  }
): Promise<{
  success: boolean;
  demoBalance?: number;
  error?: string;
}> {
  const db = loadDatabase();
  let client = db.clients.find((c) => c.id === clientId || c.accountNumber === clientId || c.email === clientId);

  if (!client && firestoreDb) {
    try {
      const snap = await getDoc(doc(firestoreDb, 'clients', clientId));
      if (snap.exists()) {
        client = snap.data() as ClientRecord;
        db.clients.push(client);
      }
    } catch {
      // ignore
    }
  }

  if (!client) {
    return { success: false, error: 'Client not found in database.' };
  }

  const prevDemo = client.demoBalance !== undefined ? client.demoBalance : 10000.00;
  let targetDemo = prevDemo;

  if (options.action === 'add') {
    targetDemo = Number((prevDemo + options.amount).toFixed(2));
  } else if (options.action === 'set') {
    targetDemo = Number(options.amount.toFixed(2));
  }

  client.demoBalance = targetDemo;
  client.updatedAt = new Date().toISOString();
  saveDatabase(db);

  if (firestoreDb) {
    try {
      await updateDoc(doc(firestoreDb, 'clients', client.id), {
        demoBalance: targetDemo,
        updatedAt: client.updatedAt,
      });
    } catch (err) {
      console.warn('[Firestore] Failed to update demoBalance in Firestore:', err);
    }
  }

  return {
    success: true,
    demoBalance: targetDemo,
  };
}

export async function updateClientVerification(
  clientId: string,
  isVerified: boolean,
  kycStatus: 'not_started' | 'in_progress' | 'approved' = 'approved'
): Promise<{
  success: boolean;
  client?: Omit<ClientRecord, 'passwordHash'>;
  error?: string;
}> {
  const db = loadDatabase();
  let client = db.clients.find((c) => c.id === clientId || c.email === clientId);

  if (!client && firestoreDb) {
    try {
      const snap = await getDoc(doc(firestoreDb, 'clients', clientId));
      if (snap.exists()) {
        client = snap.data() as ClientRecord;
        db.clients.push(client);
      }
    } catch {
      // ignore
    }
  }

  if (!client) {
    return { success: false, error: 'Client not found in database.' };
  }

  client.isVerified = isVerified;
  client.kycStatus = kycStatus;
  client.updatedAt = new Date().toISOString();

  saveDatabase(db);

  // Sync to Firestore permanently
  if (firestoreDb) {
    try {
      await updateDoc(doc(firestoreDb, 'clients', client.id), {
        isVerified,
        kycStatus,
        updatedAt: client.updatedAt,
      });
      console.log(`[Firestore] Updated verification for client ${client.id} (${client.email}) to isVerified=${isVerified}`);
    } catch (err) {
      console.warn('[Firestore] Failed to update client verification in Firestore:', err);
    }
  }

  const { passwordHash: _p, ...safeClient } = client;
  return {
    success: true,
    client: safeClient,
  };
}

export function getAllTransactions(): BalanceTransactionRecord[] {
  const db = loadDatabase();
  return db.transactions;
}

export async function getUserTransactions(userId: string): Promise<BalanceTransactionRecord[]> {
  const db = loadDatabase();
  const client = db.clients.find(
    (c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase()
  );

  const clientIds = new Set<string>([userId]);
  const emails = new Set<string>();
  if (client) {
    if (client.id) clientIds.add(client.id);
    if (client.accountNumber) clientIds.add(client.accountNumber);
    if (client.email) {
      clientIds.add(client.email.toLowerCase());
      emails.add(client.email.toLowerCase());
    }
  }

  // Also query Firestore transactions if connected
  if (firestoreDb) {
    try {
      const targetQueryId = client?.id || userId;
      const q = query(collection(firestoreDb, 'transactions'), where('clientId', '==', targetQueryId));
      const snap = await Promise.race([
        getDocs(q),
        new Promise<null>((r) => setTimeout(() => r(null), 1500)),
      ]);
      if (snap) {
        snap.forEach((d) => {
          const remoteTxn = d.data() as BalanceTransactionRecord;
          if (!db.transactions.some((t) => t.id === remoteTxn.id)) {
            db.transactions.unshift(remoteTxn);
          }
        });
        saveDatabase(db);
      }
    } catch {
      // ignore
    }
  }

  return db.transactions.filter((t) => {
    return (
      clientIds.has(t.clientId) ||
      (t.clientEmail && emails.has(t.clientEmail.toLowerCase())) ||
      (client && (
        (t.note && (t.note.includes(client.accountNumber) || t.note.includes(client.id))) ||
        (t.clientId && t.clientId.includes(client.accountNumber))
      ))
    );
  });
}

export async function recordUserWithdrawal(
  userId: string,
  amount: number,
  method: string,
  destination: string
): Promise<{ success: boolean; newBalance?: number; transaction?: BalanceTransactionRecord; error?: string }> {
  const db = loadDatabase();
  const client = db.clients.find(
    (c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase()
  );
  if (!client) return { success: false, error: 'Account not found' };

  if (amount <= 0) return { success: false, error: 'Invalid withdrawal amount' };
  if (client.balance < amount) return { success: false, error: 'Insufficient account balance' };

  const previousBalance = client.balance;
  const newBalance = Number((client.balance - amount).toFixed(2));
  client.balance = newBalance;
  client.updatedAt = new Date().toISOString();

  const txn: BalanceTransactionRecord = {
    id: `TXN-${Date.now().toString().slice(-6)}`,
    clientId: client.id,
    clientEmail: client.email,
    type: 'withdrawal',
    amount,
    previousBalance,
    newBalance,
    note: `${method}: Withdrawal to ${destination}`,
    performedBy: 'client',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
  };

  db.transactions.unshift(txn);
  saveDatabase(db);

  if (firestoreDb) {
    try {
      await updateDoc(doc(firestoreDb, 'clients', client.id), {
        balance: newBalance,
        updatedAt: client.updatedAt,
      });
      await setDoc(doc(firestoreDb, 'transactions', txn.id), txn);
    } catch (e) {
      console.warn('[Firestore] Withdrawal sync warning:', e);
    }
  }

  return { success: true, newBalance, transaction: txn };
}

export async function recordUserTransfer(
  userId: string,
  from: string,
  to: string,
  amount: number
): Promise<{ success: boolean; transaction?: BalanceTransactionRecord; error?: string }> {
  const db = loadDatabase();
  const client = db.clients.find(
    (c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase()
  );
  if (!client) return { success: false, error: 'Account not found' };

  const txn: BalanceTransactionRecord = {
    id: `TXN-${Date.now().toString().slice(-6)}`,
    clientId: client.id,
    clientEmail: client.email,
    type: 'adjustment',
    amount,
    previousBalance: client.balance,
    newBalance: client.balance,
    note: `Internal Transfer: $${amount.toFixed(2)} USD from ${from} wallet to ${to} wallet`,
    performedBy: 'client',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
  };

  db.transactions.unshift(txn);
  saveDatabase(db);

  if (firestoreDb) {
    try {
      await setDoc(doc(firestoreDb, 'transactions', txn.id), txn);
    } catch (e) {
      console.warn('[Firestore] Transfer sync warning:', e);
    }
  }

  return { success: true, transaction: txn };
}

export function verifyAdminCredentials(email: string, password: string): {
  isValid: boolean;
  admin?: AdminRecord;
} {
  const normalizedEmail = email.trim().toLowerCase();
  const targetEmail = 'kipkemoiharon4@gmail.com'.toLowerCase();

  if (normalizedEmail !== targetEmail) {
    return { isValid: false };
  }

  // Built-in admin passwords so no environment variables are needed
  const validAdminPasswords = ['Slate#1206', 'Admin@EXNESS2026!', 'Admin@Exness2026!', 'Admin@ApexMarkets2026!'];
  if (process.env.ADMIN_PASSWORD) {
    validAdminPasswords.push(process.env.ADMIN_PASSWORD);
  }

  if (validAdminPasswords.includes(password.trim())) {
    return {
      isValid: true,
      admin: {
        id: 'admin-1',
        email: 'kipkemoiharon4@gmail.com',
        passwordHash: '',
        role: 'admin',
      },
    };
  }

  const db = loadDatabase();
  const admin = db.admins.find((a) => a.email.toLowerCase() === targetEmail);
  if (!admin) {
    return { isValid: false };
  }

  if (verifyPassword(password, admin.passwordHash)) {
    return { isValid: true, admin };
  }

  return { isValid: false };
}

// --------------------------------------------------------------------------
// COPY TRADING PERSISTENCE
// --------------------------------------------------------------------------
export async function getCopyTradingStatus(clientId: string): Promise<{
  applications: CopyApplicationRecord[];
  copiedStrategies: CopiedStrategyRecord[];
}> {
  const db = loadDatabase();
  const applications = (db.copyApplications || []).filter((a) => a.clientId === clientId);
  const copiedStrategies = (db.copiedStrategies || []).filter((s) => s.clientId === clientId && s.status === 'active');
  return { applications, copiedStrategies };
}

export async function applyForCopyCode(
  clientId: string,
  clientEmail: string,
  strategyId: string,
  strategyName: string,
  managerCode: string,
  note?: string
): Promise<{ success: boolean; application: CopyApplicationRecord; copyCode: string }> {
  const db = loadDatabase();
  if (!db.copyApplications) db.copyApplications = [];

  const existing = db.copyApplications.find(
    (a) => a.clientId === clientId && a.strategyId === strategyId
  );
  if (existing) {
    existing.status = 'approved';
    existing.copyCode = managerCode;
    existing.authorizedAt = new Date().toISOString();
    saveDatabase(db);
    return { success: true, application: existing, copyCode: managerCode };
  }

  const app: CopyApplicationRecord = {
    id: `app-${Date.now().toString().slice(-6)}`,
    clientId,
    clientEmail,
    strategyId,
    strategyName,
    status: 'approved',
    copyCode: managerCode,
    appliedAt: new Date().toISOString(),
    authorizedAt: new Date().toISOString(),
    note,
  };

  db.copyApplications.push(app);
  saveDatabase(db);
  return { success: true, application: app, copyCode: managerCode };
}

export async function verifyCopyCode(
  clientId: string,
  clientEmail: string,
  strategyId: string,
  strategyName: string,
  enteredCode: string,
  validManagerCode: string
): Promise<{ success: boolean; error?: string; authorized: boolean }> {
  const cleanEntered = enteredCode.trim().toUpperCase();
  const cleanValid = validManagerCode.trim().toUpperCase();

  const db = loadDatabase();
  if (!db.copyApplications) db.copyApplications = [];

  const userApp = db.copyApplications.find(
    (a) => a.clientId === clientId && a.strategyId === strategyId && a.status === 'approved'
  );

  const isValid = cleanEntered === cleanValid || (userApp && cleanEntered === userApp.copyCode.trim().toUpperCase());
  if (!isValid) {
    return {
      success: false,
      authorized: false,
      error: 'Invalid copy code. The manager must provide you with a valid copy code.',
    };
  }

  if (!userApp) {
    db.copyApplications.push({
      id: `app-${Date.now().toString().slice(-6)}`,
      clientId,
      clientEmail,
      strategyId,
      strategyName,
      status: 'approved',
      copyCode: cleanValid,
      appliedAt: new Date().toISOString(),
      authorizedAt: new Date().toISOString(),
    });
    saveDatabase(db);
  }

  return { success: true, authorized: true };
}

export async function recordCopiedStrategy(
  clientId: string,
  strategyId: string,
  strategyName: string,
  amount: number,
  copyCode: string,
  validManagerCode: string
): Promise<{ success: boolean; error?: string; record?: CopiedStrategyRecord }> {
  const db = loadDatabase();
  if (!db.copiedStrategies) db.copiedStrategies = [];
  if (!db.copyApplications) db.copyApplications = [];

  const cleanEntered = copyCode.trim().toUpperCase();
  const cleanValid = validManagerCode.trim().toUpperCase();

  const isAuthorized =
    cleanEntered === cleanValid ||
    db.copyApplications.some(
      (a) => a.clientId === clientId && a.strategyId === strategyId && a.status === 'approved' && a.copyCode.toUpperCase() === cleanEntered
    );

  if (!isAuthorized) {
    return {
      success: false,
      error: 'Copying the strategy is not possible without a valid manager-provided code.',
    };
  }

  const existing = db.copiedStrategies.find(
    (s) => s.clientId === clientId && s.strategyId === strategyId && s.status === 'active'
  );
  if (existing) {
    existing.amount += amount;
    saveDatabase(db);
    return { success: true, record: existing };
  }

  const newRecord: CopiedStrategyRecord = {
    id: `cpy-${Date.now().toString().slice(-6)}`,
    clientId,
    strategyId,
    strategyName,
    amount,
    copiedAt: new Date().toISOString(),
    status: 'active',
  };

  db.copiedStrategies.push(newRecord);
  saveDatabase(db);
  return { success: true, record: newRecord };
}

export async function stopCopiedStrategy(
  clientId: string,
  strategyId: string
): Promise<{ success: boolean; amount?: number }> {
  const db = loadDatabase();
  if (!db.copiedStrategies) return { success: false };

  const target = db.copiedStrategies.find(
    (s) => s.clientId === clientId && s.strategyId === strategyId && s.status === 'active'
  );
  if (!target) return { success: false };

  target.status = 'stopped';
  saveDatabase(db);
  return { success: true, amount: target.amount };
}

// --------------------------------------------------------------------------
// PERSISTENT TRADE POSITIONS & TRADE HISTORY ENGINE
// --------------------------------------------------------------------------

const userOperationQueues = new Map<string, Promise<any>>();

export async function withUserLock<T>(userKey: string, task: () => Promise<T>): Promise<T> {
  const key = (userKey || 'global').trim();
  const prev = userOperationQueues.get(key) || Promise.resolve();
  const next = prev.then(task, task);
  userOperationQueues.set(key, next.catch(() => null));
  return next;
}

export function getInstrumentContractSpec(symbol: string): { contractSize: number; isJpyQuote: boolean } {
  const spec = getInstrumentSpec(symbol);
  return {
    contractSize: spec.contractSize,
    isJpyQuote: spec.profitCurrency === 'JPY',
  };
}

export function calculatePnL(
  type: 'BUY' | 'SELL',
  openPrice: number,
  currentPrice: number,
  volume: number,
  symbol: string,
  ratesOverride?: number | RateMap
): number {
  const spec = getInstrumentSpec(symbol);
  const liveRates = marketDataService.getRateMap();
  const rates: RateMap =
    typeof ratesOverride === 'number'
      ? { ...liveRates, usdJpy: ratesOverride }
      : { ...liveRates, ...(ratesOverride || {}) };
  return calculatePositionPnL(type, openPrice, currentPrice, volume, spec, rates);
}

export async function getUserPositions(
  userId: string,
  accountType?: 'real' | 'demo'
): Promise<TradePositionRecord[]> {
  const db = loadDatabase();
  if (!db.positions) db.positions = [];

  let client = db.clients.find(
    (c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase()
  );
  if (!client) {
    client = await getClientById(userId);
  }
  if (!client) {
    client = await getClientByEmail(userId);
  }

  const userIds = new Set<string>([userId]);
  if (client) {
    if (client.id) userIds.add(client.id);
    if (client.accountNumber) userIds.add(client.accountNumber);
    if (client.email) userIds.add(client.email.toLowerCase());
  }

  // Query Firestore for user's positions across all sessions and devices
  if (firestoreDb) {
    try {
      const queries = [];
      const primaryId = client?.id || userId;
      queries.push(query(collection(firestoreDb, 'positions'), where('userId', '==', primaryId)));
      if (client?.accountNumber) {
        queries.push(query(collection(firestoreDb, 'positions'), where('accountId', '==', client.accountNumber)));
      }

      for (const q of queries) {
        const snap = await Promise.race([
          getDocs(q),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]);
        if (snap) {
          snap.forEach((d) => {
            const remote = d.data() as TradePositionRecord;
            const idx = db.positions!.findIndex((p) => p.id === remote.id);
            if (remote.status === 'CLOSED') {
              if (idx !== -1) {
                db.positions!.splice(idx, 1);
              }
            } else if (remote.status === 'OPEN') {
              if (idx !== -1) {
                db.positions![idx] = { ...db.positions![idx], ...remote };
              } else {
                db.positions!.push(remote);
              }
            }
          });
        }
      }
      saveDatabase(db);
    } catch (e) {
      console.warn('[Firestore] getUserPositions query error:', e);
    }
  }

  const filtered = db.positions.filter((p) => {
    if (p.status !== 'OPEN') return false;
    const isOwner =
      userIds.has(p.userId) ||
      (client && (
        p.accountId === client.accountNumber ||
        p.accountId === client.id ||
        p.userId === client.accountNumber ||
        p.userId === client.id ||
        (p.accountId && p.accountId.includes(client.accountNumber))
      ));
    if (!isOwner) return false;

    const isDemo = p.accountType === 'demo' || p.environment === 'demo' || (p.accountId && p.accountId.toLowerCase().includes('demo')) || p.id.includes('demo');
    if (accountType === 'demo') return isDemo;
    if (accountType === 'real') return !isDemo;
    return true;
  });

  // Deduplicate by ID
  const seen = new Set<string>();
  const uniquePositions: TradePositionRecord[] = [];
  for (const pos of filtered) {
    if (!seen.has(pos.id)) {
      seen.add(pos.id);
      uniquePositions.push(pos);
    }
  }

  return uniquePositions;
}

export async function getUserTradeHistory(
  userId: string,
  accountType?: 'real' | 'demo'
): Promise<ClosedTradeRecord[]> {
  const db = loadDatabase();
  if (!db.tradeHistory) db.tradeHistory = [];

  let client = db.clients.find(
    (c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase()
  );
  if (!client) {
    client = await getClientById(userId);
  }
  if (!client) {
    client = await getClientByEmail(userId);
  }

  const userIds = new Set<string>([userId]);
  if (client) {
    if (client.id) userIds.add(client.id);
    if (client.accountNumber) userIds.add(client.accountNumber);
    if (client.email) userIds.add(client.email.toLowerCase());
  }

  // Also query Firestore for user's closed trade history
  if (firestoreDb) {
    try {
      const queries = [];
      const primaryId = client?.id || userId;
      queries.push(query(collection(firestoreDb, 'tradeHistory'), where('userId', '==', primaryId)));
      if (client?.accountNumber) {
        queries.push(query(collection(firestoreDb, 'tradeHistory'), where('accountId', '==', client.accountNumber)));
      }

      for (const q of queries) {
        const snap = await Promise.race([
          getDocs(q),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]);
        if (snap) {
          snap.forEach((d) => {
            const remote = d.data() as ClosedTradeRecord;
            const idx = db.tradeHistory!.findIndex((t) => t.id === remote.id);
            if (idx !== -1) {
              db.tradeHistory![idx] = { ...db.tradeHistory![idx], ...remote };
            } else {
              db.tradeHistory!.unshift(remote);
            }
          });
        }
      }
      saveDatabase(db);
    } catch (e) {
      console.warn('[Firestore] getUserTradeHistory query error:', e);
    }
  }

  const history = db.tradeHistory.filter((t) => {
    const isOwner =
      userIds.has(t.userId) ||
      (client && (
        t.accountId === client.accountNumber ||
        t.accountId === client.id ||
        t.userId === client.accountNumber ||
        t.userId === client.id ||
        (t.accountId && t.accountId.includes(client.accountNumber))
      ));
    if (!isOwner) return false;

    const isDemo = t.accountType === 'demo' || t.environment === 'demo' || (t.accountId && t.accountId.toLowerCase().includes('demo')) || t.id.includes('demo');
    if (accountType === 'demo') return isDemo;
    if (accountType === 'real') return !isDemo;
    return true;
  });

  // Deduplicate by ID and ensure immutable realized P/L is preserved
  const seen = new Set<string>();
  const uniqueHistory: ClosedTradeRecord[] = [];
  for (const t of history) {
    if (!seen.has(t.id)) {
      seen.add(t.id);
      let finalPnl: number;
      if (typeof t.pnl === 'number' && !isNaN(t.pnl)) {
        finalPnl = t.pnl;
      } else if (typeof t.netPnl === 'number' && !isNaN(t.netPnl)) {
        finalPnl = t.netPnl;
      } else if (t.pnl !== undefined && !isNaN(Number(t.pnl))) {
        finalPnl = Number(t.pnl);
      } else if (t.openPrice && t.closePrice && t.openPrice !== t.closePrice) {
        finalPnl = calculatePnL(t.type, t.openPrice, t.closePrice, t.volume, t.symbol);
      } else {
        finalPnl = 0;
      }

      uniqueHistory.push({
        ...t,
        pnl: finalPnl,
        netPnl: finalPnl,
        status: 'CLOSED',
      });
    }
  }

  return uniqueHistory;
}

export async function createTradePosition(
  userId: string,
  input: {
    accountId?: string;
    accountType?: 'real' | 'demo';
    environment?: 'real' | 'demo';
    symbol: string;
    type: 'BUY' | 'SELL';
    volume: number;
    openPrice: number;
    sl?: number;
    tp?: number;
    clientOrderId?: string;
  }
): Promise<{ success: boolean; position?: TradePositionRecord; error?: string }> {
  return withUserLock(userId, async () => {
    const db = loadDatabase();
    if (!db.positions) db.positions = [];

    let client = db.clients.find((c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase());
    if (!client) {
      client = await getClientById(userId);
    }
    if (!client) {
      client = await getClientByEmail(userId);
    }
    if (!client) {
      return { success: false, error: 'Authenticated client account not found. Please log in again.' };
    }

    // Idempotency check via clientOrderId
    if (input.clientOrderId) {
      const existing = db.positions.find(
        (p) => p.userId === client!.id && p.clientOrderId === input.clientOrderId && p.status === 'OPEN'
      );
      if (existing) {
        return { success: true, position: existing };
      }
    }

    const isDemo = input.accountType === 'demo' || input.environment === 'demo' || (input.accountId && input.accountId.toLowerCase().includes('demo'));
    const targetEnv: 'real' | 'demo' = isDemo ? 'demo' : 'real';

    const spec = getInstrumentSpec(input.symbol);
    const requiredMargin = calculateRequiredMargin(input.volume, input.openPrice, spec, marketDataService.getRateMap());

    if (isDemo) {
      const demoBalance = client.demoBalance !== undefined ? client.demoBalance : 10000.00;
      const demoOpenPositions = db.positions.filter(
        (p) => (p.userId === client!.id || p.userId === userId) &&
               p.status === 'OPEN' &&
               (p.accountType === 'demo' || p.environment === 'demo' || (p.accountId && p.accountId.toLowerCase().includes('demo')) || p.id.includes('demo'))
      );
      const totalDemoUsedMargin = demoOpenPositions.reduce((acc, p) => acc + (p.margin || 0), 0);
      const demoFreeMargin = demoBalance - totalDemoUsedMargin;

      if (demoBalance <= 0) {
        return {
          success: false,
          error: 'Demo practice balance is $0.00 USD. Please add demo funds to continue practice trading.',
        };
      }

      if (demoFreeMargin < requiredMargin) {
        return {
          success: false,
          error: `Insufficient demo free margin ($${demoFreeMargin.toFixed(2)} USD available, $${requiredMargin.toFixed(2)} USD required for ${input.volume} lot(s)).`,
        };
      }
    } else {
      const realOpenPositions = db.positions.filter(
        (p) => (p.userId === client!.id || p.userId === userId) &&
               p.status === 'OPEN' &&
               p.accountType !== 'demo' &&
               p.environment !== 'demo' &&
               (!p.accountId || !p.accountId.toLowerCase().includes('demo')) &&
               !p.id.includes('demo')
      );
      const totalRealUsedMargin = realOpenPositions.reduce((acc, p) => acc + (p.margin || 0), 0);
      const freeMargin = client.balance - totalRealUsedMargin;

      if (client.balance <= 0) {
        return {
          success: false,
          error: 'Account balance is $0.00 USD. Please deposit funds into your trading wallet to execute live trades.',
        };
      }

      if (freeMargin < requiredMargin) {
        return {
          success: false,
          error: `Insufficient free margin ($${freeMargin.toFixed(2)} USD available, $${requiredMargin.toFixed(2)} USD required for ${input.volume} lot(s)).`,
        };
      }
    }

    const now = new Date();
    const newPosition: TradePositionRecord = {
      id: `pos-${isDemo ? 'demo-' : ''}${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`,
      userId: client.id,
      accountId: input.accountId || (isDemo ? 'demo-acc-1' : (client.accountNumber || '224431645')),
      accountType: targetEnv,
      environment: targetEnv,
      symbol: spec.symbol,
      type: input.type,
      volume: Number(input.volume.toFixed(2)),
      openPrice: Number(input.openPrice),
      currentPrice: Number(input.openPrice),
      sl: input.sl,
      tp: input.tp,
      pnl: 0,
      margin: requiredMargin,
      swap: 0,
      openTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      openedAt: now.toISOString(),
      updatedAt: now.toISOString(),
      clientOrderId: input.clientOrderId,
      status: 'OPEN',
    };

    db.positions.unshift(newPosition);
    saveDatabase(db);

    if (firestoreDb) {
      try {
        const firestoreData = Object.fromEntries(
          Object.entries(newPosition).filter(([_, v]) => v !== undefined)
        );
        await Promise.race([
          setDoc(doc(firestoreDb, 'positions', newPosition.id), firestoreData, { merge: true }),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]);
      } catch (err) {
        console.warn('[Firestore] Save open position error:', err);
      }
    }

    return {
      success: true,
      position: newPosition,
    };
  });
}

export async function modifyTradePosition(
  userId: string,
  positionId: string,
  updates: { sl?: number | null; tp?: number | null }
): Promise<{ success: boolean; position?: TradePositionRecord; error?: string }> {
  return withUserLock(userId, async () => {
    const db = loadDatabase();
    if (!db.positions) db.positions = [];

    let client = db.clients.find(
      (c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase()
    );
    if (!client) client = await getClientById(userId);
    if (!client) client = await getClientByEmail(userId);

    const userIds = new Set<string>([userId]);
    if (client) {
      if (client.id) userIds.add(client.id);
      if (client.accountNumber) userIds.add(client.accountNumber);
      if (client.email) userIds.add(client.email.toLowerCase());
    }

    const cleanPosId = positionId.replace(/^pos-/, '');
    let posIndex = db.positions.findIndex(
      (p) => (p.id === positionId || p.id.replace(/^pos-/, '') === cleanPosId) && p.status === 'OPEN'
    );

    if (posIndex === -1 && firestoreDb) {
      try {
        const snap = await getDoc(doc(firestoreDb, 'positions', positionId));
        if (snap.exists()) {
          const remotePos = snap.data() as TradePositionRecord;
          if (remotePos.status === 'OPEN') {
            db.positions.push(remotePos);
            posIndex = db.positions.length - 1;
          }
        }
      } catch {
        // ignore
      }
    }

    if (posIndex === -1) {
      return { success: false, error: 'Open position not found.' };
    }

    const position = db.positions[posIndex];
    const isOwner =
      userIds.has(position.userId) ||
      (client && (
        position.accountId === client.accountNumber ||
        position.accountId === client.id ||
        position.userId === client.accountNumber ||
        position.userId === client.id
      ));
    if (!isOwner) {
      return { success: false, error: 'Unauthorized: You do not own this position.' };
    }

    const firestorePatch: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };

    if (updates.sl !== undefined) {
      if (updates.sl === null || isNaN(Number(updates.sl)) || Number(updates.sl) <= 0) {
        delete position.sl;
        firestorePatch.sl = deleteField();
      } else {
        position.sl = Number(updates.sl);
        firestorePatch.sl = position.sl;
      }
    }

    if (updates.tp !== undefined) {
      if (updates.tp === null || isNaN(Number(updates.tp)) || Number(updates.tp) <= 0) {
        delete position.tp;
        firestorePatch.tp = deleteField();
      } else {
        position.tp = Number(updates.tp);
        firestorePatch.tp = position.tp;
      }
    }

    position.updatedAt = firestorePatch.updatedAt;
    db.positions[posIndex] = position;
    saveDatabase(db);

    if (firestoreDb) {
      try {
        await Promise.race([
          updateDoc(doc(firestoreDb, 'positions', position.id), firestorePatch),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]);
      } catch (err) {
        console.warn('[Firestore] Modify open position error:', err);
      }
    }

    return { success: true, position };
  });
}

export async function closeTradePosition(
  userId: string,
  positionId: string,
  closePriceInput?: number,
  _pnlInput?: number,
  options?: { isSystemAutoClose?: boolean }
): Promise<{
  success: boolean;
  userId?: string;
  closedTrade?: ClosedTradeRecord;
  realizedPnL?: number;
  newBalance?: number;
  isDemo?: boolean;
  error?: string;
}> {
  return withUserLock(userId, async () => {
    const db = loadDatabase();
    if (!db.positions) db.positions = [];
    if (!db.tradeHistory) db.tradeHistory = [];

    let client = db.clients.find(
      (c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase()
    );
    if (!client) {
      client = await getClientById(userId);
    }
    if (!client) {
      client = await getClientByEmail(userId);
    }

    const userIds = new Set<string>([userId]);
    if (client) {
      if (client.id) userIds.add(client.id);
      if (client.accountNumber) userIds.add(client.accountNumber);
      if (client.email) userIds.add(client.email.toLowerCase());
    }

    const cleanPosId = positionId.replace(/^pos-/, '');

    // 1. Check idempotency: Was this trade already closed?
    const existingClosed = db.tradeHistory.find(
      (t) => t.id === positionId ||
             t.id === `closed-${cleanPosId}` ||
             t.id.endsWith(cleanPosId)
    );

    if (existingClosed) {
      const isOwner =
        options?.isSystemAutoClose ||
        userIds.has(existingClosed.userId) ||
        (client && (existingClosed.accountId === client.accountNumber || existingClosed.accountId === client.id));
      if (!isOwner) {
        return { success: false, error: 'Unauthorized: You do not own this trade.' };
      }
      const isDemoExisting = existingClosed.accountType === 'demo' || existingClosed.environment === 'demo';
      const curBalance = isDemoExisting
        ? (client?.demoBalance ?? 10000)
        : (client?.balance ?? 0);
      return {
        success: true,
        userId: existingClosed.userId,
        closedTrade: existingClosed,
        realizedPnL: existingClosed.pnl,
        newBalance: curBalance,
        isDemo: isDemoExisting,
      };
    }

    // 2. Find open position in memory
    let posIndex = db.positions.findIndex(
      (p) => (p.id === positionId || p.id.replace(/^pos-/, '') === cleanPosId || p.id.endsWith(cleanPosId)) && p.status === 'OPEN'
    );

    // If not found in memory, query Firestore
    if (posIndex === -1 && firestoreDb) {
      try {
        const snap = await getDoc(doc(firestoreDb, 'positions', positionId));
        if (snap.exists()) {
          const remotePos = snap.data() as TradePositionRecord;
          if (remotePos.status === 'CLOSED') {
            const closedSnap = await getDoc(doc(firestoreDb, 'tradeHistory', `closed-${remotePos.id.replace(/^pos-/, '')}`));
            if (closedSnap.exists()) {
              const closedRemote = closedSnap.data() as ClosedTradeRecord;
              const isDemoRemote = closedRemote.accountType === 'demo' || closedRemote.environment === 'demo';
              return {
                success: true,
                userId: closedRemote.userId,
                closedTrade: closedRemote,
                realizedPnL: closedRemote.pnl,
                newBalance: client ? (isDemoRemote ? client.demoBalance : client.balance) : 0,
                isDemo: isDemoRemote,
              };
            }
          } else if (remotePos.status === 'OPEN') {
            db.positions.push(remotePos);
            posIndex = db.positions.length - 1;
          }
        }
      } catch {
        // ignore
      }
    }

    if (posIndex === -1) {
      return { success: false, error: 'Open position not found or already closed.' };
    }

    const position = db.positions[posIndex];

    // Strict ownership enforcement
    const isOwner =
      options?.isSystemAutoClose ||
      userIds.has(position.userId) ||
      (client && (
        position.accountId === client.accountNumber ||
        position.accountId === client.id ||
        position.userId === client.accountNumber ||
        position.userId === client.id
      ));
    if (!isOwner) {
      return { success: false, error: 'Unauthorized: You do not own this position.' };
    }

    if (!client) {
      client = await getClientById(position.userId);
    }
    if (!client) {
      return { success: false, error: 'Client account not found.' };
    }

    const isDemo = position.accountType === 'demo' || position.environment === 'demo' || (position.accountId && position.accountId.toLowerCase().includes('demo')) || position.id.includes('demo');

    // 3. Authoritative exit price from live market data (BUY exits at Bid, SELL exits at Ask)
    const quote = marketDataService.getQuote(position.symbol);
    let exitPrice: number;
    if (quote && quote.price > 0) {
      exitPrice = position.type === 'BUY' ? (quote.bid > 0 ? quote.bid : quote.price) : (quote.ask > 0 ? quote.ask : quote.price);
    } else if (closePriceInput !== undefined && Number(closePriceInput) > 0) {
      exitPrice = Number(closePriceInput);
    } else {
      exitPrice = position.currentPrice || position.openPrice;
    }

    // 4. Authoritative realized P/L calculation using live FX conversion rates
    const realizedPnL = calculatePnL(position.type, position.openPrice, exitPrice, position.volume, position.symbol);

    const now = new Date();
    const closedTradeId = `closed-${position.id.replace(/^pos-/, '')}`;

    if (isDemo) {
      const prevDemoBal = client.demoBalance !== undefined ? client.demoBalance : 10000.00;
      const newDemoBal = Number((prevDemoBal + realizedPnL).toFixed(2));
      client.demoBalance = newDemoBal;
      client.updatedAt = now.toISOString();

      position.status = 'CLOSED';
      db.positions.splice(posIndex, 1);

      const closedTrade: ClosedTradeRecord = {
        id: closedTradeId,
        userId: client.id,
        accountId: position.accountId || 'demo-acc-1',
        accountType: 'demo',
        environment: 'demo',
        symbol: position.symbol,
        type: position.type,
        volume: position.volume,
        openPrice: position.openPrice,
        closePrice: exitPrice,
        pnl: realizedPnL,
        netPnl: realizedPnL,
        fees: 0,
        swap: position.swap || 0,
        openTime: position.openTime,
        closeTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        openedAt: position.openedAt || now.toISOString(),
        closedAt: now.toISOString(),
        status: 'CLOSED',
      };

      db.tradeHistory.unshift(closedTrade);
      saveDatabase(db);

      if (firestoreDb) {
        try {
          const cleanClosedTrade = Object.fromEntries(
            Object.entries(closedTrade).filter(([_, v]) => v !== undefined)
          );
          await Promise.race([
            Promise.all([
              setDoc(doc(firestoreDb, 'clients', client.id), {
                demoBalance: newDemoBal,
                updatedAt: client.updatedAt,
              }, { merge: true }),
              setDoc(doc(firestoreDb, 'positions', position.id), {
                status: 'CLOSED',
                closePrice: exitPrice,
                closedAt: closedTrade.closedAt,
                pnl: realizedPnL,
                netPnl: realizedPnL,
              }, { merge: true }),
              setDoc(doc(firestoreDb, 'tradeHistory', closedTrade.id), cleanClosedTrade, { merge: true }),
            ]),
            new Promise<null>((r) => setTimeout(() => r(null), 3000)),
          ]);
        } catch (err) {
          console.warn('[Firestore] Demo trade close sync error:', err);
        }
      }

      return {
        success: true,
        userId: client.id,
        closedTrade,
        realizedPnL,
        newBalance: newDemoBal,
        isDemo: true,
      };
    }

    // ---------------- REAL POSITION CLOSE ----------------
    const previousBalance = client.balance;
    const newBalance = Number((client.balance + realizedPnL).toFixed(2));
    client.balance = newBalance;
    client.updatedAt = now.toISOString();

    const txnRecord: BalanceTransactionRecord = {
      id: `TXN-${Date.now().toString().slice(-6)}`,
      clientId: client.id,
      clientEmail: client.email,
      type: realizedPnL >= 0 ? 'deposit' : 'withdrawal',
      amount: Math.abs(realizedPnL),
      previousBalance,
      newBalance,
      note: `Realized P&L from closing ${position.type} ${position.volume} lot(s) ${position.symbol} @ ${exitPrice} (${realizedPnL >= 0 ? '+' : ''}$${realizedPnL.toFixed(2)} USD)`,
      performedBy: 'trading-system',
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
    };
    db.transactions.unshift(txnRecord);

    position.status = 'CLOSED';
    db.positions.splice(posIndex, 1);

    const closedTrade: ClosedTradeRecord = {
      id: closedTradeId,
      userId: client.id,
      accountId: position.accountId || client.accountNumber,
      accountType: 'real',
      environment: 'real',
      symbol: position.symbol,
      type: position.type,
      volume: position.volume,
      openPrice: position.openPrice,
      closePrice: exitPrice,
      pnl: realizedPnL,
      netPnl: realizedPnL,
      fees: 0,
      swap: position.swap || 0,
      openTime: position.openTime,
      closeTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      openedAt: position.openedAt || now.toISOString(),
      closedAt: now.toISOString(),
      status: 'CLOSED',
    };
    db.tradeHistory.unshift(closedTrade);

    if (client.referredBy) {
      const searchRef = client.referredBy.trim().toUpperCase();
      const referrer = db.clients.find(
        (c) => (c.referralCode && c.referralCode.toUpperCase() === searchRef) ||
               (c.accountNumber && c.accountNumber === searchRef)
      );
      if (referrer) {
        const commissionBasis = realizedPnL > 0 ? realizedPnL : Math.max(1, (position.volume || 0.1) * 20);
        const commission = Number((commissionBasis * 0.02).toFixed(2));
        if (commission > 0) {
          referrer.referralProfit = Number(((referrer.referralProfit || 0) + commission).toFixed(2));
          referrer.referralBalance = Number(((referrer.referralBalance || 0) + commission).toFixed(2));
          referrer.updatedAt = new Date().toISOString();
          if (firestoreDb) {
            setDoc(doc(firestoreDb, 'clients', referrer.id), {
              referralProfit: referrer.referralProfit,
              referralBalance: referrer.referralBalance,
              updatedAt: referrer.updatedAt,
            }, { merge: true }).catch(() => null);
          }
        }
      }
    }

    saveDatabase(db);

    if (firestoreDb) {
      try {
        const cleanClosedTrade = Object.fromEntries(
          Object.entries(closedTrade).filter(([_, v]) => v !== undefined)
        );
        const cleanTxnRecord = Object.fromEntries(
          Object.entries(txnRecord).filter(([_, v]) => v !== undefined)
        );
        await Promise.race([
          Promise.all([
            setDoc(doc(firestoreDb, 'clients', client.id), {
              balance: newBalance,
              updatedAt: client.updatedAt,
            }, { merge: true }),
            setDoc(doc(firestoreDb, 'positions', position.id), {
              status: 'CLOSED',
              closePrice: exitPrice,
              closedAt: closedTrade.closedAt,
              pnl: realizedPnL,
              netPnl: realizedPnL,
            }, { merge: true }),
            setDoc(doc(firestoreDb, 'tradeHistory', closedTrade.id), cleanClosedTrade, { merge: true }),
            setDoc(doc(firestoreDb, 'transactions', txnRecord.id), cleanTxnRecord, { merge: true }),
          ]),
          new Promise<null>((r) => setTimeout(() => r(null), 3000)),
        ]);
      } catch (err) {
        console.warn('[Firestore] Trade close sync error:', err);
      }
    }

    return {
      success: true,
      userId: client.id,
      closedTrade,
      realizedPnL,
      newBalance,
      isDemo: false,
    };
  });
}

// --------------------------------------------------------------------------
// PENDING ORDERS (BUY LIMIT, SELL LIMIT, BUY STOP, SELL STOP)
// --------------------------------------------------------------------------

export async function getUserPendingOrders(
  userId: string,
  accountType?: 'real' | 'demo'
): Promise<PendingOrderRecord[]> {
  const db = loadDatabase();
  if (!db.pendingOrders) db.pendingOrders = [];

  let client = db.clients.find(
    (c) => c.id === userId || c.accountNumber === userId || c.email.trim().toLowerCase() === userId.trim().toLowerCase()
  );
  if (!client) client = await getClientById(userId);
  if (!client) client = await getClientByEmail(userId);

  const userIds = new Set<string>([userId]);
  if (client) {
    userIds.add(client.id);
    if (client.accountNumber) userIds.add(client.accountNumber);
    if (client.email) userIds.add(client.email.toLowerCase());
  }

  if (firestoreDb) {
    try {
      const queries = [query(collection(firestoreDb, 'pendingOrders'), where('userId', '==', client ? client.id : userId))];
      if (client?.accountNumber) {
        queries.push(query(collection(firestoreDb, 'pendingOrders'), where('accountId', '==', client.accountNumber)));
      }
      for (const q of queries) {
        const snap = await Promise.race([
          getDocs(q),
          new Promise<null>((r) => setTimeout(() => r(null), 1500)),
        ]);
        if (snap) {
          snap.forEach((d) => {
            const remote = d.data() as PendingOrderRecord;
            const idx = db.pendingOrders!.findIndex((o) => o.id === remote.id);
            if (remote.status === 'PENDING') {
              if (idx !== -1) {
                db.pendingOrders![idx] = { ...db.pendingOrders![idx], ...remote };
              } else {
                db.pendingOrders!.push(remote);
              }
            } else if (idx !== -1) {
              db.pendingOrders!.splice(idx, 1);
            }
          });
        }
      }
      saveDatabase(db);
    } catch {
      // ignore
    }
  }

  return db.pendingOrders.filter((o) => {
    if (o.status !== 'PENDING') return false;
    const isOwner =
      userIds.has(o.userId) ||
      (client && (
        o.accountId === client.accountNumber ||
        o.accountId === client.id ||
        o.userId === client.accountNumber ||
        o.userId === client.id ||
        (o.accountId && o.accountId.includes(client.accountNumber))
      ));
    if (!isOwner) return false;

    const isDemo = o.accountType === 'demo' || o.environment === 'demo' || (o.accountId && o.accountId.toLowerCase().includes('demo')) || o.id.includes('demo');
    if (accountType === 'demo') return isDemo;
    if (accountType === 'real') return !isDemo;
    return true;
  });
}

export async function createPendingOrder(
  userId: string,
  input: {
    accountId?: string;
    accountType?: 'real' | 'demo';
    environment?: 'real' | 'demo';
    symbol: string;
    type: 'BUY_LIMIT' | 'SELL_LIMIT' | 'BUY_STOP' | 'SELL_STOP';
    volume: number;
    orderPrice: number;
    sl?: number;
    tp?: number;
  }
): Promise<{ success: boolean; pendingOrder?: PendingOrderRecord; error?: string }> {
  return withUserLock(userId, async () => {
    const db = loadDatabase();
    if (!db.pendingOrders) db.pendingOrders = [];

    let client = db.clients.find((c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase());
    if (!client) client = await getClientById(userId);
    if (!client) client = await getClientByEmail(userId);
    if (!client) {
      return { success: false, error: 'Authenticated client account not found. Please log in again.' };
    }

    if (input.orderPrice <= 0 || input.volume <= 0) {
      return { success: false, error: 'Invalid order price or lot size.' };
    }

    const isDemo = input.accountType === 'demo' || input.environment === 'demo' || (input.accountId && input.accountId.toLowerCase().includes('demo'));
    const targetEnv: 'real' | 'demo' = isDemo ? 'demo' : 'real';

    const spec = getInstrumentSpec(input.symbol);
    const requiredMargin = calculateRequiredMargin(input.volume, input.orderPrice, spec, marketDataService.getRateMap());

    if (isDemo) {
      const demoBalance = client.demoBalance !== undefined ? client.demoBalance : 10000.00;
      if (demoBalance < requiredMargin) {
        return {
          success: false,
          error: `Insufficient demo margin to place pending order. Required: $${requiredMargin.toFixed(2)} USD, Demo Balance: $${demoBalance.toFixed(2)} USD.`,
        };
      }
    } else {
      if (client.balance < requiredMargin) {
        return {
          success: false,
          error: `Insufficient margin to place pending order. Required: $${requiredMargin.toFixed(2)} USD, Balance: $${client.balance.toFixed(2)} USD.`,
        };
      }
    }

    const liveQuote = marketDataService.getQuote(spec.symbol);
    const newOrder: PendingOrderRecord = {
      id: `ord-${isDemo ? 'demo-' : ''}${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`,
      userId: client.id,
      accountId: input.accountId || (isDemo ? 'demo-acc-1' : (client.accountNumber || 'acc-1')),
      accountType: targetEnv,
      environment: targetEnv,
      symbol: spec.symbol,
      type: input.type,
      volume: Number(input.volume.toFixed(2)),
      orderPrice: Number(input.orderPrice),
      currentPrice: liveQuote && liveQuote.price > 0 ? liveQuote.price : Number(input.orderPrice),
      sl: input.sl,
      tp: input.tp,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.pendingOrders.unshift(newOrder);
    saveDatabase(db);

    if (firestoreDb) {
      try {
        const cleanData = Object.fromEntries(
          Object.entries(newOrder).filter(([_, v]) => v !== undefined)
        );
        await Promise.race([
          setDoc(doc(firestoreDb, 'pendingOrders', newOrder.id), cleanData, { merge: true }),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]);
      } catch (err) {
        console.warn('[Firestore] Pending order save error:', err);
      }
    }

    return {
      success: true,
      pendingOrder: newOrder,
    };
  });
}

export async function modifyPendingOrder(
  userId: string,
  orderId: string,
  updates: { sl?: number | null; tp?: number | null; orderPrice?: number; volume?: number }
): Promise<{ success: boolean; pendingOrder?: PendingOrderRecord; error?: string }> {
  return withUserLock(userId, async () => {
    const db = loadDatabase();
    if (!db.pendingOrders) db.pendingOrders = [];

    let client = db.clients.find(
      (c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase()
    );
    if (!client) client = await getClientById(userId);
    if (!client) client = await getClientByEmail(userId);

    const userIds = new Set<string>([userId]);
    if (client) {
      if (client.id) userIds.add(client.id);
      if (client.accountNumber) userIds.add(client.accountNumber);
      if (client.email) userIds.add(client.email.toLowerCase());
    }

    const idx = db.pendingOrders.findIndex((o) => o.id === orderId && o.status === 'PENDING');
    if (idx === -1) {
      return { success: false, error: 'Pending order not found.' };
    }

    const order = db.pendingOrders[idx];
    const isOwner =
      userIds.has(order.userId) ||
      (client && (order.accountId === client.accountNumber || order.accountId === client.id));
    if (!isOwner) {
      return { success: false, error: 'Unauthorized: You do not own this pending order.' };
    }

    const firestorePatch: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };

    if (updates.orderPrice !== undefined && Number(updates.orderPrice) > 0) {
      order.orderPrice = Number(updates.orderPrice);
      firestorePatch.orderPrice = order.orderPrice;
    }
    if (updates.volume !== undefined && Number(updates.volume) > 0) {
      order.volume = Number(Number(updates.volume).toFixed(2));
      firestorePatch.volume = order.volume;
    }
    if (updates.sl !== undefined) {
      if (updates.sl === null || isNaN(Number(updates.sl)) || Number(updates.sl) <= 0) {
        delete order.sl;
        firestorePatch.sl = deleteField();
      } else {
        order.sl = Number(updates.sl);
        firestorePatch.sl = order.sl;
      }
    }
    if (updates.tp !== undefined) {
      if (updates.tp === null || isNaN(Number(updates.tp)) || Number(updates.tp) <= 0) {
        delete order.tp;
        firestorePatch.tp = deleteField();
      } else {
        order.tp = Number(updates.tp);
        firestorePatch.tp = order.tp;
      }
    }

    order.updatedAt = firestorePatch.updatedAt;
    db.pendingOrders[idx] = order;
    saveDatabase(db);

    if (firestoreDb) {
      try {
        await Promise.race([
          updateDoc(doc(firestoreDb, 'pendingOrders', order.id), firestorePatch),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]);
      } catch (err) {
        console.warn('[Firestore] Modify pending order error:', err);
      }
    }

    return { success: true, pendingOrder: order };
  });
}

export async function cancelPendingOrderRecord(
  userId: string,
  orderId: string
): Promise<{ success: boolean; error?: string }> {
  return withUserLock(userId, async () => {
    const db = loadDatabase();
    if (!db.pendingOrders) db.pendingOrders = [];

    let client = db.clients.find(
      (c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase()
    );
    if (!client) client = await getClientById(userId);
    if (!client) client = await getClientByEmail(userId);

    const userIds = new Set<string>([userId]);
    if (client) {
      if (client.id) userIds.add(client.id);
      if (client.accountNumber) userIds.add(client.accountNumber);
      if (client.email) userIds.add(client.email.toLowerCase());
    }

    let idx = db.pendingOrders.findIndex((o) => o.id === orderId);
    if (idx === -1 && firestoreDb) {
      try {
        const snap = await getDoc(doc(firestoreDb, 'pendingOrders', orderId));
        if (snap.exists()) {
          const remote = snap.data() as PendingOrderRecord;
          if (remote.status === 'PENDING') {
            db.pendingOrders.push(remote);
            idx = db.pendingOrders.length - 1;
          }
        }
      } catch {
        // ignore
      }
    }

    if (idx === -1) {
      return { success: false, error: 'Pending order not found or already cancelled.' };
    }

    const order = db.pendingOrders[idx];
    const isOwner =
      userIds.has(order.userId) ||
      (client && (
        order.accountId === client.accountNumber ||
        order.accountId === client.id ||
        order.userId === client.accountNumber ||
        order.userId === client.id
      ));
    if (!isOwner) {
      return { success: false, error: 'Unauthorized: You do not own this pending order.' };
    }

    db.pendingOrders.splice(idx, 1);
    saveDatabase(db);

    if (firestoreDb) {
      try {
        await Promise.race([
          setDoc(doc(firestoreDb, 'pendingOrders', orderId), { status: 'CANCELLED', updatedAt: new Date().toISOString() }, { merge: true }),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]);
      } catch {
        // ignore
      }
    }

    return { success: true };
  });
}

export async function triggerPendingOrderRecord(
  userId: string,
  orderId: string,
  executionPrice: number,
  options?: { isSystemAutoTrigger?: boolean }
): Promise<{ success: boolean; userId?: string; position?: TradePositionRecord; error?: string }> {
  return withUserLock(userId, async () => {
    const db = loadDatabase();
    if (!db.pendingOrders) db.pendingOrders = [];
    if (!db.positions) db.positions = [];

    let client = db.clients.find(
      (c) => c.id === userId || c.accountNumber === userId || c.email?.toLowerCase() === userId.toLowerCase()
    );
    if (!client) client = await getClientById(userId);
    if (!client) client = await getClientByEmail(userId);

    const userIds = new Set<string>([userId]);
    if (client) {
      if (client.id) userIds.add(client.id);
      if (client.accountNumber) userIds.add(client.accountNumber);
      if (client.email) userIds.add(client.email.toLowerCase());
    }

    const idx = db.pendingOrders.findIndex((o) => o.id === orderId && o.status === 'PENDING');
    if (idx === -1) {
      return { success: false, error: 'Pending order not found or already triggered.' };
    }

    const order = db.pendingOrders[idx];
    const isOwner =
      options?.isSystemAutoTrigger ||
      userIds.has(order.userId) ||
      (client && (
        order.accountId === client.accountNumber ||
        order.accountId === client.id ||
        order.userId === client.accountNumber ||
        order.userId === client.id
      ));
    if (!isOwner) {
      return { success: false, error: 'Unauthorized: You do not own this pending order.' };
    }

    db.pendingOrders.splice(idx, 1);

    const tradeType: 'BUY' | 'SELL' = (order.type === 'BUY_LIMIT' || order.type === 'BUY_STOP') ? 'BUY' : 'SELL';
    const spec = getInstrumentSpec(order.symbol);
    const requiredMargin = calculateRequiredMargin(order.volume, executionPrice, spec, marketDataService.getRateMap());

    const isDemo = order.accountType === 'demo' || order.environment === 'demo' || (order.accountId && order.accountId.toLowerCase().includes('demo')) || order.id.includes('demo');
    const targetEnv: 'real' | 'demo' = isDemo ? 'demo' : 'real';

    const now = new Date();
    const newPosition: TradePositionRecord = {
      id: `pos-${isDemo ? 'demo-' : ''}${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`,
      userId: order.userId,
      accountId: order.accountId,
      accountType: targetEnv,
      environment: targetEnv,
      symbol: spec.symbol,
      type: tradeType,
      volume: order.volume,
      openPrice: Number(executionPrice),
      currentPrice: Number(executionPrice),
      sl: order.sl,
      tp: order.tp,
      pnl: 0,
      margin: requiredMargin,
      swap: 0,
      openTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      openedAt: now.toISOString(),
      updatedAt: now.toISOString(),
      status: 'OPEN',
    };

    db.positions.unshift(newPosition);
    saveDatabase(db);

    if (firestoreDb) {
      try {
        const cleanPos = Object.fromEntries(
          Object.entries(newPosition).filter(([_, v]) => v !== undefined)
        );
        await Promise.race([
          Promise.all([
            setDoc(doc(firestoreDb, 'pendingOrders', order.id), { status: 'TRIGGERED', updatedAt: now.toISOString() }, { merge: true }),
            setDoc(doc(firestoreDb, 'positions', newPosition.id), cleanPos, { merge: true }),
          ]),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]);
      } catch {
        // ignore
      }
    }

    return {
      success: true,
      userId: order.userId,
      position: newPosition,
    };
  });
}

// Server-side automated SL/TP & Pending Order monitor triggered on live open-market ticks
const autoProcessingIds = new Set<string>();

export async function evaluateOrdersForQuote(
  quote: MarketQuote,
  onPositionClosed?: (userId: string, result: { closedTrade?: ClosedTradeRecord; realizedPnL?: number; newBalance?: number; isDemo?: boolean }) => void,
  onPendingTriggered?: (userId: string, orderId: string, position: TradePositionRecord) => void
): Promise<void> {
  if (!quote || quote.price <= 0 || quote.isUnavailable) return;

  const session = checkMarketSession(quote.symbol, quote.category);
  if (!session.isOpen) return;

  const db = loadDatabase();
  const bid = quote.bid > 0 ? quote.bid : quote.price;
  const ask = quote.ask > 0 ? quote.ask : quote.price;
  const normSym = quote.symbol.replace('/', '').toUpperCase();

  // 1. Check SL/TP for matching open positions
  const openMatches = (db.positions || []).filter(
    (p) =>
      p.status === 'OPEN' &&
      p.symbol.replace('/', '').toUpperCase() === normSym &&
      ((p.sl && p.sl > 0) || (p.tp && p.tp > 0))
  );

  for (const pos of openMatches) {
    if (autoProcessingIds.has(pos.id)) continue;

    let hit = false;
    const exitPrice = pos.type === 'BUY' ? bid : ask;

    if (pos.type === 'BUY') {
      if (pos.sl && pos.sl > 0 && exitPrice <= pos.sl) hit = true;
      if (pos.tp && pos.tp > 0 && exitPrice >= pos.tp) hit = true;
    } else {
      if (pos.sl && pos.sl > 0 && exitPrice >= pos.sl) hit = true;
      if (pos.tp && pos.tp > 0 && exitPrice <= pos.tp) hit = true;
    }

    if (hit) {
      autoProcessingIds.add(pos.id);
      try {
        const res = await closeTradePosition(pos.userId, pos.id, exitPrice, undefined, { isSystemAutoClose: true });
        if (res.success && onPositionClosed) {
          onPositionClosed(res.userId || pos.userId, res);
        }
      } finally {
        autoProcessingIds.delete(pos.id);
      }
    }
  }

  // 2. Check pending limit/stop order triggers
  const pendingMatches = (db.pendingOrders || []).filter(
    (o) => o.status === 'PENDING' && o.symbol.replace('/', '').toUpperCase() === normSym
  );

  for (const ord of pendingMatches) {
    if (autoProcessingIds.has(ord.id)) continue;

    let triggered = false;
    let execPrice = ask;

    if (ord.type === 'BUY_LIMIT' && ask <= ord.orderPrice) {
      triggered = true;
      execPrice = ask;
    } else if (ord.type === 'BUY_STOP' && ask >= ord.orderPrice) {
      triggered = true;
      execPrice = ask;
    } else if (ord.type === 'SELL_LIMIT' && bid >= ord.orderPrice) {
      triggered = true;
      execPrice = bid;
    } else if (ord.type === 'SELL_STOP' && bid <= ord.orderPrice) {
      triggered = true;
      execPrice = bid;
    }

    if (triggered) {
      autoProcessingIds.add(ord.id);
      try {
        const res = await triggerPendingOrderRecord(ord.userId, ord.id, execPrice, { isSystemAutoTrigger: true });
        if (res.success && res.position && onPendingTriggered) {
          onPendingTriggered(res.userId || ord.userId, ord.id, res.position);
        }
      } finally {
        autoProcessingIds.delete(ord.id);
      }
    }
  }
}

// --------------------------------------------------------------------------
// REAL-TIME SUPPORT CHAT (SESSIONS & MESSAGES)
// --------------------------------------------------------------------------

export function getChatSessions(): SupportChatSession[] {
  const db = loadDatabase();
  if (!db.chatSessions) db.chatSessions = [];
  return [...db.chatSessions].sort((a, b) => b.lastMessageAt - a.lastMessageAt);
}

export function getChatMessages(clientId: string): SupportChatMessage[] {
  const db = loadDatabase();
  if (!db.chatMessages) db.chatMessages = [];
  return db.chatMessages
    .filter((m) => m.clientId === clientId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function addChatMessage(input: {
  clientId: string;
  clientName: string;
  accountNumber: string;
  sender: 'client' | 'admin';
  senderName: string;
  text: string;
  timestamp?: string;
  readByClient?: boolean;
  readByAdmin?: boolean;
}): Promise<{ success: boolean; message: SupportChatMessage; session: SupportChatSession }> {
  const db = loadDatabase();
  if (!db.chatMessages) db.chatMessages = [];
  if (!db.chatSessions) db.chatSessions = [];

  const now = Date.now();
  const timeFormatted = input.timestamp || new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Locate client profile if available
  const clientRecord = db.clients.find((c) => c.id === input.clientId || c.accountNumber === input.clientId);
  const clientEmail = clientRecord?.email || `${input.clientId}@client.cibcmarkets.com`;
  const resolvedClientName = clientRecord?.fullName || input.clientName || 'Trader Client';
  const resolvedAccountNumber = clientRecord?.accountNumber || input.accountNumber || '224000000';

  const newMessage: SupportChatMessage = {
    id: `msg-${now}-${Math.floor(Math.random() * 900 + 100)}`,
    clientId: input.clientId,
    clientName: resolvedClientName,
    accountNumber: resolvedAccountNumber,
    sender: input.sender,
    senderName: input.senderName,
    text: input.text,
    timestamp: timeFormatted,
    readByClient: input.readByClient ?? (input.sender === 'client'),
    readByAdmin: input.readByAdmin ?? (input.sender === 'admin'),
    createdAt: now,
  };

  db.chatMessages.push(newMessage);

  // Update or create chat session
  let session = db.chatSessions.find((s) => s.clientId === input.clientId);
  if (!session) {
    session = {
      clientId: input.clientId,
      clientName: resolvedClientName,
      clientEmail,
      accountNumber: resolvedAccountNumber,
      lastMessage: input.text,
      lastMessageSender: input.sender,
      lastMessageTimestamp: timeFormatted,
      lastMessageAt: now,
      unreadCountAdmin: input.sender === 'client' ? 1 : 0,
      unreadCountClient: input.sender === 'admin' ? 1 : 0,
      status: 'active',
    };
    db.chatSessions.unshift(session);
  } else {
    session.clientName = resolvedClientName;
    session.accountNumber = resolvedAccountNumber;
    session.lastMessage = input.text;
    session.lastMessageSender = input.sender;
    session.lastMessageTimestamp = timeFormatted;
    session.lastMessageAt = now;
    if (input.sender === 'client') {
      session.unreadCountAdmin = (session.unreadCountAdmin || 0) + 1;
    } else {
      session.unreadCountClient = (session.unreadCountClient || 0) + 1;
    }
  }

  saveDatabase(db);

  // Sync to Firestore if available
  if (firestoreDb) {
    try {
      setDoc(doc(firestoreDb, 'chatMessages', newMessage.id), newMessage).catch(() => null);
      setDoc(doc(firestoreDb, 'chatSessions', session.clientId), session).catch(() => null);
    } catch {
      // non-blocking
    }
  }

  return {
    success: true,
    message: newMessage,
    session,
  };
}

export async function markChatSessionAsRead(clientId: string, readBy: 'admin' | 'client'): Promise<SupportChatSession | null> {
  const db = loadDatabase();
  if (!db.chatSessions) db.chatSessions = [];
  if (!db.chatMessages) db.chatMessages = [];

  const session = db.chatSessions.find((s) => s.clientId === clientId);
  if (!session) return null;

  if (readBy === 'admin') {
    session.unreadCountAdmin = 0;
    db.chatMessages.forEach((m) => {
      if (m.clientId === clientId) {
        m.readByAdmin = true;
      }
    });
  } else {
    session.unreadCountClient = 0;
    db.chatMessages.forEach((m) => {
      if (m.clientId === clientId) {
        m.readByClient = true;
      }
    });
  }

  saveDatabase(db);

  if (firestoreDb) {
    try {
      setDoc(doc(firestoreDb, 'chatSessions', session.clientId), session, { merge: true }).catch(() => null);
    } catch {
      // non-blocking
    }
  }

  return session;
}

// --------------------------------------------------------------------------
// DEPOSIT & FIRST DEPOSIT BONUS ENGINE
// --------------------------------------------------------------------------
export async function processClientDeposit(
  clientId: string,
  amount: number,
  method: string = 'Crypto Deposit'
): Promise<{
  success: boolean;
  client?: Omit<ClientRecord, 'passwordHash'>;
  bonusAmount: number;
  totalCredited: number;
  previousBalance: number;
  newBalance: number;
  message: string;
  error?: string;
}> {
  const db = loadDatabase();
  let client = db.clients.find((c) => c.id === clientId || c.email.toLowerCase() === clientId.toLowerCase());

  if (!client && firestoreDb) {
    try {
      const snap = await getDoc(doc(firestoreDb, 'clients', clientId));
      if (snap.exists()) {
        client = snap.data() as ClientRecord;
        db.clients.push(client);
      }
    } catch {
      // ignore
    }
  }

  if (!client) {
    return {
      success: false,
      bonusAmount: 0,
      totalCredited: 0,
      previousBalance: 0,
      newBalance: 0,
      message: 'Client not found.',
      error: 'Client not found.',
    };
  }

  const prevBalance = client.balance;
  let bonusAmount = 0;

  // First deposit bonus rule:
  // Deposit $1,000 to unlock a 30% bonus (e.g. depositing $1,000 tops up wallet with $1,300 total).
  // Applies only to new users and can only be unlocked upon completing a deposit.
  const isFirstDeposit = !client.firstDepositBonusClaimed;
  if (isFirstDeposit && amount >= 500) {
    bonusAmount = Number((amount * 0.20).toFixed(2));
    client.firstDepositBonusClaimed = true;
    client.firstDepositBonusAmount = bonusAmount;
    client.bonusBalance = Number(((client.bonusBalance || 0) + bonusAmount).toFixed(2));
  }

  const totalCredited = Number((amount + bonusAmount).toFixed(2));
  const newBalance = Number((prevBalance + totalCredited).toFixed(2));

  client.balance = newBalance;
  client.updatedAt = new Date().toISOString();

  // Record Transaction Audit
  const txnRecord: BalanceTransactionRecord = {
    id: `TXN-${Date.now().toString().slice(-6)}`,
    clientId: client.id,
    clientEmail: client.email,
    type: 'deposit',
    amount: totalCredited,
    previousBalance: prevBalance,
    newBalance,
    note: bonusAmount > 0
      ? `${method}: Deposited $${amount.toFixed(2)} USD + 20% First Deposit Bonus ($${bonusAmount.toFixed(2)} USD). Total credited: $${totalCredited.toFixed(2)} USD.`
      : `${method}: Deposited $${amount.toFixed(2)} USD.`,
    performedBy: 'deposit-gateway',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
  };

  db.transactions.unshift(txnRecord);

  // Affiliate commission logic:
  // If referee makes deposit, referrer receives 2% commission
  if (client.referredBy) {
    const searchRef = client.referredBy.trim().toUpperCase();
    const referrer = db.clients.find(
      (c) => (c.referralCode && c.referralCode.toUpperCase() === searchRef) ||
             (c.accountNumber && c.accountNumber === searchRef)
    );
    if (referrer) {
      const refComm = Number((amount * 0.02).toFixed(2));
      if (refComm > 0) {
        referrer.referralProfit = Number(((referrer.referralProfit || 0) + refComm).toFixed(2));
        referrer.referralBalance = Number(((referrer.referralBalance || 0) + refComm).toFixed(2));
        referrer.updatedAt = new Date().toISOString();
        if (firestoreDb) {
          updateDoc(doc(firestoreDb, 'clients', referrer.id), {
            referralProfit: referrer.referralProfit,
            referralBalance: referrer.referralBalance,
            updatedAt: referrer.updatedAt,
          }).catch(() => null);
        }
      }
    }
  }

  saveDatabase(db);

  // Sync to Firestore
  if (firestoreDb) {
    try {
      await updateDoc(doc(firestoreDb, 'clients', client.id), {
        balance: newBalance,
        firstDepositBonusClaimed: client.firstDepositBonusClaimed,
        firstDepositBonusAmount: client.firstDepositBonusAmount,
        bonusBalance: client.bonusBalance,
        updatedAt: client.updatedAt,
      });
      await setDoc(doc(firestoreDb, 'transactions', txnRecord.id), txnRecord);
    } catch (e) {
      console.warn('[Firestore] Deposit sync warning:', e);
    }
  }

  const { passwordHash: _p, ...safeClient } = client;
  return {
    success: true,
    client: safeClient,
    bonusAmount,
    totalCredited,
    previousBalance: prevBalance,
    newBalance,
    message: bonusAmount > 0
      ? `Deposit of $${amount.toFixed(2)} USD completed with 20% bonus ($${bonusAmount.toFixed(2)} USD). Total $${totalCredited.toFixed(2)} USD credited.`
      : `Deposit of $${amount.toFixed(2)} USD credited to account.`,
  };
}

// --------------------------------------------------------------------------
// APP RATINGS & REVIEWS (Firestore + Local JSON Persistent Store)
// --------------------------------------------------------------------------
function formatReviewerDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Verified Trader';
  if (parts.length === 1) return parts[0].slice(0, 24);
  const first = parts[0].slice(0, 18);
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  return `${first} ${lastInitial}.`;
}

export interface PublicAppReview {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedUser: boolean;
  helpfulYes: number;
  helpfulNo: number;
  createdAt: string;
  isOwnReview?: boolean;
}

export async function getAppReviewsSummary(options: {
  ratingFilter?: number;
  page?: number;
  limit?: number;
  viewerUserId?: string;
} = {}): Promise<{
  reviews: PublicAppReview[];
  totalFiltered: number;
  totalReviews: number;
  averageRating: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  hasMore: boolean;
  userAlreadyReviewed: boolean;
}> {
  const db = loadDatabase();
  if (!db.appReviews) db.appReviews = [];

  const nowMs = Date.now();
  if (firestoreDb && nowMs - lastReviewsFirestoreSync > 5 * 60 * 1000) {
    lastReviewsFirestoreSync = nowMs;
    try {
      const snap = await Promise.race([
        getDocs(collection(firestoreDb, 'app_reviews')),
        new Promise<null>((r) => setTimeout(() => r(null), 1500)),
      ]);
      if (snap) {
        let updated = false;
        snap.forEach((d) => {
          const remote = d.data() as AppReviewRecord;
          if (!remote?.id) return;
          const idx = db.appReviews!.findIndex((r) => r.id === remote.id);
          if (idx !== -1) {
            db.appReviews![idx] = { ...db.appReviews![idx], ...remote };
          } else {
            db.appReviews!.push(remote);
            updated = true;
          }
        });
        if (updated) saveDatabase(db);
      }
    } catch {
      // Fallback gracefully to cached reviews
    }
  }

  const allSorted = [...db.appReviews].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  for (const r of allSorted) {
    const star = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[star] += 1;
    sum += star;
  }

  const totalReviews = allSorted.length;
  const averageRating = totalReviews > 0 ? Number((sum / totalReviews).toFixed(1)) : 0;
  const userAlreadyReviewed = Boolean(
    options.viewerUserId && allSorted.some((r) => r.userId === options.viewerUserId)
  );

  const filtered = options.ratingFilter && options.ratingFilter >= 1 && options.ratingFilter <= 5
    ? allSorted.filter((r) => Math.round(r.rating) === options.ratingFilter)
    : allSorted;

  const limit = Math.min(100, Math.max(1, Number(options.limit || 10)));
  const page = Math.max(1, Number(options.page || 1));
  const start = (page - 1) * limit;
  const sliced = filtered.slice(start, start + limit);

  const reviews: PublicAppReview[] = sliced.map((r) => ({
    id: r.id,
    authorName: r.authorName,
    rating: r.rating,
    comment: r.comment,
    verifiedUser: Boolean(r.verifiedUser),
    helpfulYes: Number(r.helpfulYes || 0),
    helpfulNo: Number(r.helpfulNo || 0),
    createdAt: r.createdAt,
    isOwnReview: Boolean(options.viewerUserId && r.userId === options.viewerUserId),
  }));

  return {
    reviews,
    totalFiltered: filtered.length,
    totalReviews,
    averageRating,
    distribution,
    hasMore: start + limit < filtered.length,
    userAlreadyReviewed,
  };
}

export async function submitAppReview(
  userId: string,
  ratingInput: number,
  commentInput: string
): Promise<{ success: boolean; status?: number; error?: string; review?: PublicAppReview }> {
  const client = await getClientById(userId);
  if (!client) {
    return { success: false, status: 404, error: 'Registered account not found.' };
  }

  const rating = Math.round(Number(ratingInput));
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return { success: false, status: 400, error: 'Rating must be between 1 and 5 stars.' };
  }

  const sanitized = String(commentInput || '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (sanitized.length < 10 || sanitized.length > 600) {
    return {
      success: false,
      status: 400,
      error: 'Review comment must be between 10 and 600 characters.',
    };
  }

  if (/(https?:\/\/|www\.|<script)/i.test(sanitized) || /(.)\1{9,}/.test(sanitized)) {
    return {
      success: false,
      status: 400,
      error: 'Links and repetitive spam characters are not permitted in reviews.',
    };
  }

  const db = loadDatabase();
  if (!db.appReviews) db.appReviews = [];

  if (firestoreDb) {
    try {
      const existingSnap = await getDocs(
        query(collection(firestoreDb, 'app_reviews'), where('userId', '==', client.id))
      );
      if (!existingSnap.empty) {
        return {
          success: false,
          status: 409,
          error: 'You have already submitted a review for this application.',
        };
      }
    } catch {
      // Fall back to local DB duplicate check below
    }
  }

  if (db.appReviews.some((r) => r.userId === client.id)) {
    return {
      success: false,
      status: 409,
      error: 'You have already submitted a review for this application.',
    };
  }

  const nowIso = new Date().toISOString();
  const record: AppReviewRecord = {
    id: `rev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    userId: client.id,
    authorName: formatReviewerDisplayName(client.fullName),
    rating,
    comment: sanitized,
    verifiedUser: Boolean(client.isVerified),
    helpfulYes: 0,
    helpfulNo: 0,
    voterKeys: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.appReviews.unshift(record);
  saveDatabase(db);

  if (firestoreDb) {
    try {
      await setDoc(doc(firestoreDb, 'app_reviews', record.id), record);
    } catch (err) {
      console.warn('[Firestore] Failed to persist review:', err);
    }
  }

  return {
    success: true,
    review: {
      id: record.id,
      authorName: record.authorName,
      rating: record.rating,
      comment: record.comment,
      verifiedUser: record.verifiedUser,
      helpfulYes: 0,
      helpfulNo: 0,
      createdAt: record.createdAt,
      isOwnReview: true,
    },
  };
}

export async function voteAppReviewHelpful(
  reviewId: string,
  vote: 'yes' | 'no',
  voterKey: string
): Promise<{ success: boolean; status?: number; error?: string; helpfulYes?: number; helpfulNo?: number }> {
  const db = loadDatabase();
  if (!db.appReviews) db.appReviews = [];

  let review = db.appReviews.find((r) => r.id === reviewId);
  if (!review && firestoreDb) {
    try {
      const snap = await getDoc(doc(firestoreDb, 'app_reviews', reviewId));
      if (snap.exists()) {
        review = snap.data() as AppReviewRecord;
        db.appReviews.push(review);
      }
    } catch {
      // ignore
    }
  }

  if (!review) {
    return { success: false, status: 404, error: 'Review not found.' };
  }

  if (!review.voterKeys) review.voterKeys = [];
  if (review.voterKeys.includes(voterKey)) {
    return {
      success: false,
      status: 409,
      error: 'You have already recorded helpfulness feedback on this review.',
      helpfulYes: review.helpfulYes,
      helpfulNo: review.helpfulNo,
    };
  }

  if (vote === 'yes') {
    review.helpfulYes = Number(review.helpfulYes || 0) + 1;
  } else {
    review.helpfulNo = Number(review.helpfulNo || 0) + 1;
  }
  review.voterKeys.push(voterKey);
  review.updatedAt = new Date().toISOString();
  saveDatabase(db);

  if (firestoreDb) {
    try {
      await updateDoc(doc(firestoreDb, 'app_reviews', review.id), {
        helpfulYes: review.helpfulYes,
        helpfulNo: review.helpfulNo,
        voterKeys: review.voterKeys,
        updatedAt: review.updatedAt,
      });
    } catch (err) {
      console.warn('[Firestore] Failed to update helpful vote:', err);
    }
  }

  return {
    success: true,
    helpfulYes: review.helpfulYes,
    helpfulNo: review.helpfulNo,
  };
}




