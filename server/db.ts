import fs from 'node:fs';
import path from 'node:path';
import type {
  ContactInquiry,
  Coupon,
  NewsletterSubscriber,
  Order,
  Product,
  ProductReview,
} from '../shared/store';
import { SEED_COUPONS, SEED_ORDERS, SEED_PRODUCTS, SEED_REVIEWS } from './seed';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  wishlist: string[];
  createdAt: string;
}

export interface StoredSession {
  tokenHash: string;
  role: 'user' | 'admin';
  userId?: string;
  createdAt: string;
  expiresAt: string;
}

export interface DatabaseSchema {
  products: Product[];
  reviews: ProductReview[];
  coupons: Coupon[];
  orders: Order[];
  users: StoredUser[];
  sessions: StoredSession[];
  newsletter: NewsletterSubscriber[];
  inquiries: ContactInquiry[];
  adminPasswordHash: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'shopnest.db.json');

function createInitialDb(): DatabaseSchema {
  return {
    products: structuredClone(SEED_PRODUCTS),
    reviews: structuredClone(SEED_REVIEWS),
    coupons: structuredClone(SEED_COUPONS),
    orders: structuredClone(SEED_ORDERS),
    users: [],
    sessions: [],
    newsletter: [],
    inquiries: [],
    adminPasswordHash: null,
  };
}

let dbCache: DatabaseSchema | null = null;

export function getDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDb();
    persistDb(initial);
    dbCache = initial;
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    dbCache = {
      products: Array.isArray(parsed.products) ? parsed.products : structuredClone(SEED_PRODUCTS),
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : structuredClone(SEED_REVIEWS),
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : structuredClone(SEED_COUPONS),
      orders: Array.isArray(parsed.orders) ? parsed.orders : structuredClone(SEED_ORDERS),
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      adminPasswordHash: typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : null,
    };
    purgeExpiredSessions(dbCache);
    return dbCache;
  } catch {
    const fallback = createInitialDb();
    persistDb(fallback);
    dbCache = fallback;
    return fallback;
  }
}

export function persistDb(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function saveDb(): void {
  if (dbCache) {
    persistDb(dbCache);
  }
}

export function purgeExpiredSessions(db: DatabaseSchema): void {
  const now = Date.now();
  db.sessions = db.sessions.filter((session) => Date.parse(session.expiresAt) > now);
}

export function getPublicUser(user: StoredUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    wishlist: user.wishlist,
    createdAt: user.createdAt,
  };
}
