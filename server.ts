import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  CATEGORIES,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_SEQUENCE,
  calculateOrderTotals,
  discountPercent,
  evaluateCoupon,
  isValidEmail,
  isValidIndianPhone,
  isValidPincode,
  matchesCategoryFilter,
  normalizeIndianPhone,
  sanitizeImageUrl,
  type DeliveryMethod,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type Product,
  type ProductCategory,
} from './shared/store';
import {
  extractBearerToken,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
  verifySecretEquals,
} from './server/auth';
import { getDb, getPublicUser, purgeExpiredSessions, saveDb, type StoredSession, type StoredUser } from './server/db';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const ALLOWED_DELIVERY = new Set<DeliveryMethod>(['standard', 'express', 'sameday']);
const ALLOWED_PAYMENT = new Set<PaymentMethod>(['razorpay', 'upi', 'card', 'cod']);
const ALLOWED_STATUS = new Set<OrderStatus>(['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled']);
const ALLOWED_CATEGORIES = new Set<ProductCategory>(CATEGORIES);

interface AuthRequest extends Request {
  session?: StoredSession;
  authUser?: StoredUser;
}

function getSessionFromRequest(req: Request): { session: StoredSession; user?: StoredUser } | null {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) return null;
  const db = getDb();
  purgeExpiredSessions(db);
  const tokenHash = hashSessionToken(token);
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  if (session.role === 'user' && session.userId) {
    const user = db.users.find((u) => u.id === session.userId);
    if (!user) return null;
    return { session, user };
  }
  return { session };
}

function requireUser(req: AuthRequest, res: Response, next: NextFunction) {
  const found = getSessionFromRequest(req);
  if (!found || found.session.role !== 'user' || !found.user) {
    res.status(401).json({ error: 'Please sign in to access your account.' });
    return;
  }
  req.session = found.session;
  req.authUser = found.user;
  next();
}

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  const found = getSessionFromRequest(req);
  if (!found || found.session.role !== 'admin') {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  req.session = found.session;
  next();
}

function createSession(role: 'user' | 'admin', userId?: string): string {
  const db = getDb();
  purgeExpiredSessions(db);
  const token = generateSessionToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  db.sessions.push({
    tokenHash: hashSessionToken(token),
    role,
    userId,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  });
  saveDb();
  return token;
}

function generateOrderCode(): string {
  const db = getDb();
  for (let i = 0; i < 10; i++) {
    const rand = crypto.randomInt(10000000, 99999999);
    const code = `SN${rand}`;
    if (!db.orders.some((o) => o.orderCode === code)) {
      return code;
    }
  }
  return `SN${Date.now().toString().slice(-8)}`;
}

function redactOrderForPublicTrack(order: Order) {
  const last4 = order.customerPhone.slice(-4);
  return {
    orderCode: order.orderCode,
    customerName: order.customerName.split(' ')[0] + ' •••',
    customerPhoneHint: `••••••${last4}`,
    city: order.city,
    state: order.state,
    pincode: order.pincode,
    items: order.items,
    subtotal: order.subtotal,
    discount: order.discount,
    couponCode: order.couponCode,
    shipping: order.shipping,
    total: order.total,
    deliveryMethod: order.deliveryMethod,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    timeline: order.timeline,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    verified: false,
  };
}

function restoreOrderStock(order: Order) {
  const db = getDb();
  for (const item of order.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (product) {
      product.stock += item.qty;
    }
  }
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  // Initialize DB immediately on startup
  getDb();

  // ---- Health ----
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'shopnest', time: new Date().toISOString() });
  });

  // ---- Products ----
  app.get('/api/products', (req, res) => {
    const db = getDb();
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const collection = String(req.query.collection || 'all').trim().toLowerCase();
    const sort = String(req.query.sort || 'featured').trim().toLowerCase();
    const inStockOnly = req.query.inStock === 'true';
    const maxPriceRaw = Number(req.query.maxPrice);
    const maxPrice = Number.isFinite(maxPriceRaw) && maxPriceRaw > 0 ? maxPriceRaw : null;

    let list = db.products.filter((product) => {
      if (category && !matchesCategoryFilter(product, category)) return false;
      if (collection === 'deals' && !product.isDeal && discountPercent(product.was, product.price) < 15) return false;
      if (collection === 'best' && !product.isBestSeller && product.rating < 4.5) return false;
      if (collection === 'new' && !product.isNewArrival) return false;
      if (inStockOnly && product.stock <= 0) return false;
      if (maxPrice !== null && product.price > maxPrice) return false;
      if (q) {
        const haystack = `${product.name} ${product.brand} ${product.category} ${product.subcategory || ''} ${product.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list = [...list];
    switch (sort) {
      case 'price_asc':
        list.sort((a, b) => a.price - b.price);
        break;
      case 'price_desc':
        list.sort((a, b) => b.price - a.price);
        break;
      case 'rating':
        list.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
        break;
      case 'discount':
        list.sort((a, b) => discountPercent(b.was, b.price) - discountPercent(a.was, a.price));
        break;
      default:
        break;
    }

    res.json({ products: list, total: list.length });
  });

  app.get('/api/products/:id', (req, res) => {
    const db = getDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const reviews = db.reviews
      .filter((r) => r.productId === product.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    res.json({ product, reviews });
  });

  app.post('/api/products/:id/reviews', (req, res) => {
    const db = getDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const author = String(req.body?.author || '').trim();
    const title = String(req.body?.title || '').trim();
    const comment = String(req.body?.comment || '').trim();
    const rating = Math.round(Number(req.body?.rating));

    if (!author || author.length < 2 || author.length > 60) {
      res.status(400).json({ error: 'Please enter your name (2–60 characters).' });
      return;
    }
    if (!title || title.length < 3 || title.length > 80) {
      res.status(400).json({ error: 'Please enter a short review headline.' });
      return;
    }
    if (!comment || comment.length < 10 || comment.length > 600) {
      res.status(400).json({ error: 'Please write at least 10 characters in your review.' });
      return;
    }
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }

    const session = getSessionFromRequest(req);
    const verifiedPurchase = Boolean(
      session?.user &&
        db.orders.some(
          (o) =>
            o.userId === session.user?.id &&
            o.orderStatus !== 'cancelled' &&
            o.items.some((item) => item.productId === product.id),
        ),
    );

    const review = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      author,
      rating,
      title,
      comment,
      verifiedPurchase,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);

    const productReviews = db.reviews.filter((r) => r.productId === product.id);
    const avg = productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length;
    product.rating = Math.round(avg * 10) / 10;
    product.reviews = productReviews.length;
    saveDb();

    res.status(201).json({ review, product });
  });

  // ---- Public Coupons ----
  app.get('/api/coupons', (_req, res) => {
    const db = getDb();
    res.json({ coupons: db.coupons.filter((c) => c.active) });
  });

  app.post('/api/coupons/validate', (req, res) => {
    const db = getDb();
    const code = String(req.body?.code || '').trim().toUpperCase();
    const deliveryMethod = String(req.body?.deliveryMethod || 'standard') as DeliveryMethod;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!ALLOWED_DELIVERY.has(deliveryMethod)) {
      res.status(400).json({ error: 'Invalid delivery method.' });
      return;
    }

    let subtotal = 0;
    if (rawItems.length > 0) {
      for (const line of rawItems) {
        const product = db.products.find((p) => p.id === String(line?.productId || line?.id || ''));
        const qty = Math.floor(Number(line?.qty));
        if (product && Number.isFinite(qty) && qty > 0) {
          subtotal += product.price * qty;
        }
      }
    } else if (Number.isFinite(Number(req.body?.subtotal))) {
      subtotal = Math.max(0, Math.round(Number(req.body.subtotal)));
    }

    const coupon = db.coupons.find((c) => c.code.toUpperCase() === code);
    const result = evaluateCoupon(coupon, subtotal, deliveryMethod);
    if (!result.valid) {
      res.status(400).json({ ...result, error: result.message });
      return;
    }
    const totals = calculateOrderTotals([{ price: subtotal, qty: 1 }], deliveryMethod, coupon);
    res.json({ ...result, coupon, totals });
  });

  // ---- Orders ----
  app.post('/api/orders', (req, res) => {
    const db = getDb();
    const customerName = String(req.body?.customerName || '').trim();
    const customerPhoneRaw = String(req.body?.customerPhone || '').trim();
    const customerEmail = String(req.body?.customerEmail || '').trim();
    const addressLine = String(req.body?.addressLine || '').trim();
    const city = String(req.body?.city || '').trim();
    const state = String(req.body?.state || '').trim();
    const pincode = String(req.body?.pincode || '').trim();
    const deliveryMethod = String(req.body?.deliveryMethod || 'standard') as DeliveryMethod;
    const paymentMethod = String(req.body?.paymentMethod || 'razorpay') as PaymentMethod;
    const couponCodeRaw = String(req.body?.couponCode || '').trim().toUpperCase();
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!customerName || customerName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidIndianPhone(customerPhoneRaw)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian phone number.' });
      return;
    }
    if (customerEmail && !isValidEmail(customerEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!addressLine || addressLine.length < 5) {
      res.status(400).json({ error: 'Please enter your full delivery address.' });
      return;
    }
    if (!city || !state) {
      res.status(400).json({ error: 'City and state are required.' });
      return;
    }
    if (!isValidPincode(pincode)) {
      res.status(400).json({ error: 'Please enter a valid 6-digit PIN code.' });
      return;
    }
    if (!ALLOWED_DELIVERY.has(deliveryMethod)) {
      res.status(400).json({ error: 'Invalid delivery method.' });
      return;
    }
    if (!ALLOWED_PAYMENT.has(paymentMethod)) {
      res.status(400).json({ error: 'Invalid payment method.' });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }

    // Aggregate & validate items against authoritative DB stock & pricing
    const qtyByProductId = new Map<string, number>();
    for (const line of rawItems) {
      const productId = String(line?.productId || line?.id || '').trim();
      const qty = Math.floor(Number(line?.qty));
      if (!productId || !Number.isFinite(qty) || qty < 1 || qty > 50) {
        res.status(400).json({ error: 'Invalid cart item quantity.' });
        return;
      }
      qtyByProductId.set(productId, (qtyByProductId.get(productId) || 0) + qty);
    }

    const orderItems: OrderItem[] = [];
    for (const [productId, qty] of qtyByProductId.entries()) {
      const product = db.products.find((p) => p.id === productId);
      if (!product) {
        res.status(400).json({ error: 'One or more products are no longer available.' });
        return;
      }
      if (product.stock < qty) {
        res.status(409).json({
          error: `Only ${product.stock} unit${product.stock === 1 ? '' : 's'} of "${product.name}" available.`,
        });
        return;
      }
      orderItems.push({
        productId: product.id,
        name: product.name,
        brand: product.brand,
        price: product.price,
        qty,
        artworkKey: product.artworkKey,
        imageUrl: product.imageUrl,
      });
    }

    const preliminarySubtotal = orderItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    let appliedCoupon = undefined;
    if (couponCodeRaw) {
      const candidate = db.coupons.find((c) => c.code.toUpperCase() === couponCodeRaw);
      const check = evaluateCoupon(candidate, preliminarySubtotal, deliveryMethod);
      if (!check.valid) {
        res.status(400).json({ error: check.message });
        return;
      }
      appliedCoupon = candidate;
    }

    const totals = calculateOrderTotals(orderItems, deliveryMethod, appliedCoupon);

    // Deduct stock atomically inside the synchronous Node turn
    for (const item of orderItems) {
      const product = db.products.find((p) => p.id === item.productId);
      if (product) {
        product.stock = Math.max(0, product.stock - item.qty);
      }
    }

    const session = getSessionFromRequest(req);
    const now = new Date().toISOString();
    const orderCode = generateOrderCode();
    const isCod = paymentMethod === 'cod';
    const normalizedPhone = normalizeIndianPhone(customerPhoneRaw);

    const newOrder: Order = {
      orderCode,
      userId: session?.user ? session.user.id : null,
      customerName,
      customerPhone: normalizedPhone,
      customerEmail: customerEmail || session?.user?.email || null,
      addressLine,
      city,
      state,
      pincode,
      items: orderItems,
      subtotal: totals.subtotal,
      discount: totals.discount,
      couponCode: appliedCoupon ? appliedCoupon.code : null,
      shipping: totals.shipping,
      total: totals.total,
      deliveryMethod,
      paymentMethod,
      paymentStatus: isCod ? 'pending' : 'paid',
      orderStatus: 'placed',
      timeline: [
        {
          status: 'placed',
          label: 'Order Placed',
          note: isCod
            ? 'Cash on Delivery order confirmed. Pay when your package arrives.'
            : `Payment simulated and verified via ${paymentMethod.toUpperCase()}.`,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    db.orders.unshift(newOrder);
    saveDb();

    res.status(201).json({ order: newOrder });
  });

  app.get('/api/orders/track/:code', (req, res) => {
    const db = getDb();
    const code = String(req.params.code || '').trim().toUpperCase();
    const phoneParam = normalizeIndianPhone(String(req.query.phone || ''));
    const order = db.orders.find((o) => o.orderCode.toUpperCase() === code);
    if (!order) {
      res.status(404).json({ error: `No order found with ID "${code}".` });
      return;
    }

    const session = getSessionFromRequest(req);
    const isOwner = Boolean(session?.user && order.userId && order.userId === session.user.id);
    const isAdmin = Boolean(session?.session.role === 'admin');
    const phoneMatches =
      phoneParam.length === 10
        ? order.customerPhone === phoneParam
        : phoneParam.length === 4 && order.customerPhone.endsWith(phoneParam);

    if (isOwner || isAdmin || phoneMatches) {
      res.json({ order: { ...order, verified: true } });
      return;
    }
    res.json({ order: redactOrderForPublicTrack(order) });
  });

  app.post('/api/orders/:code/cancel', (req, res) => {
    const db = getDb();
    const code = String(req.params.code || '').trim().toUpperCase();
    const phoneParam = normalizeIndianPhone(String(req.body?.phone || ''));
    const order = db.orders.find((o) => o.orderCode.toUpperCase() === code);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const session = getSessionFromRequest(req);
    const isOwner = Boolean(session?.user && order.userId && order.userId === session.user.id);
    const isAdmin = Boolean(session?.session.role === 'admin');
    const phoneMatches = phoneParam.length === 10 && order.customerPhone === phoneParam;

    if (!isOwner && !isAdmin && !phoneMatches) {
      res.status(403).json({ error: 'Please verify your 10-digit order phone number to cancel.' });
      return;
    }
    if (order.orderStatus !== 'placed' && order.orderStatus !== 'confirmed') {
      res.status(400).json({ error: `Orders that are already ${ORDER_STATUS_LABEL[order.orderStatus].toLowerCase()} cannot be cancelled.` });
      return;
    }

    const now = new Date().toISOString();
    order.orderStatus = 'cancelled';
    if (order.paymentStatus === 'paid') {
      order.paymentStatus = 'refunded';
    }
    order.timeline.push({
      status: 'cancelled',
      label: 'Cancelled',
      note: 'Order cancelled and stock returned to inventory.',
      timestamp: now,
    });
    order.updatedAt = now;
    restoreOrderStock(order);
    saveDb();

    res.json({ order: { ...order, verified: true } });
  });

  // ---- Customer Auth ----
  app.post('/api/auth/register', (req, res) => {
    const db = getDb();
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phoneRaw = String(req.body?.phone || '').trim();
    const password = String(req.body?.password || '');

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (phoneRaw && !isValidIndianPhone(phoneRaw)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit phone number.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const user: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 10)}`,
      name,
      email,
      phone: phoneRaw ? normalizeIndianPhone(phoneRaw) : undefined,
      passwordHash: hashPassword(password),
      wishlist: [],
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    const token = createSession('user', user.id);
    saveDb();

    res.status(201).json({ token, user: getPublicUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const db = getDb();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Incorrect email or password.' });
      return;
    }
    const token = createSession('user', user.id);
    res.json({ token, user: getPublicUser(user) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    if (token) {
      const db = getDb();
      const tokenHash = hashSessionToken(token);
      db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
      saveDb();
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireUser, (req: AuthRequest, res) => {
    res.json({ user: getPublicUser(req.authUser!) });
  });

  app.get('/api/account/orders', requireUser, (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const orders = db.orders.filter(
      (o) => o.userId === user.id || (o.customerEmail && o.customerEmail.toLowerCase() === user.email),
    );
    res.json({ orders });
  });

  app.put('/api/account/wishlist', requireUser, (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const rawList = Array.isArray(req.body?.wishlist) ? req.body.wishlist : [];
    const validIds = new Set(db.products.map((p) => p.id));
    user.wishlist = Array.from(
      new Set(rawList.map((id: unknown) => String(id)).filter((id: string) => validIds.has(id))),
    );
    saveDb();
    res.json({ wishlist: user.wishlist });
  });

  // ---- Newsletter & Support Inquiries ----
  app.post('/api/newsletter', (req, res) => {
    const db = getDb();
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const existing = db.newsletter.find((n) => n.email === email);
    if (existing) {
      res.json({ ok: true, alreadySubscribed: true, message: 'You are already subscribed to ShopNest updates.' });
      return;
    }
    db.newsletter.unshift({ email, subscribedAt: new Date().toISOString() });
    saveDb();
    res.status(201).json({ ok: true, alreadySubscribed: false, message: 'Subscribed! Use code WELCOME10 for 10% off your first order.' });
  });

  app.post('/api/contact', (req, res) => {
    const db = getDb();
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phoneRaw = String(req.body?.phone || '').trim();
    const topicRaw = String(req.body?.topic || 'general');
    const orderCode = String(req.body?.orderCode || '').trim().toUpperCase();
    const message = String(req.body?.message || '').trim();

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Please enter your name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!message || message.length < 10) {
      res.status(400).json({ error: 'Please describe how we can help (at least 10 characters).' });
      return;
    }

    const topic = (['order', 'return', 'product', 'general'].includes(topicRaw)
      ? topicRaw
      : 'general') as 'order' | 'return' | 'product' | 'general';

    const inquiry = {
      id: `inq-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email,
      phone: phoneRaw ? normalizeIndianPhone(phoneRaw) : undefined,
      topic,
      orderCode: orderCode || undefined,
      message,
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    db.inquiries.unshift(inquiry);
    saveDb();

    res.status(201).json({ inquiry });
  });

  // ---- Admin Auth & Setup ----
  app.get('/api/admin/status', (req, res) => {
    const db = getDb();
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const session = getSessionFromRequest(req);
    const authenticated = Boolean(session && session.session.role === 'admin');
    res.json({
      configuredViaEnv: envConfigured,
      needsSetup: !envConfigured && !db.adminPasswordHash,
      authenticated,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    const db = getDb();
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    if (envConfigured) {
      res.status(409).json({ error: 'Admin passcode is managed via server environment.' });
      return;
    }
    if (db.adminPasswordHash) {
      res.status(409).json({ error: 'Admin password is already set up. Please sign in.' });
      return;
    }
    const password = String(req.body?.password || '');
    if (password.length < 6) {
      res.status(400).json({ error: 'Choose an admin password with at least 6 characters.' });
      return;
    }
    db.adminPasswordHash = hashPassword(password);
    const token = createSession('admin');
    saveDb();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const db = getDb();
    const password = String(req.body?.password || '');
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    if (envPasscode) {
      if (!verifySecretEquals(password, envPasscode)) {
        res.status(401).json({ error: 'Invalid admin password.' });
        return;
      }
      const token = createSession('admin');
      res.json({ token });
      return;
    }

    if (!db.adminPasswordHash) {
      res.status(400).json({ error: 'Admin password has not been set up yet.' });
      return;
    }
    if (!verifyPassword(password, db.adminPasswordHash)) {
      res.status(401).json({ error: 'Invalid admin password.' });
      return;
    }
    const token = createSession('admin');
    res.json({ token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    if (token) {
      const db = getDb();
      const tokenHash = hashSessionToken(token);
      db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
      saveDb();
    }
    res.json({ ok: true });
  });

  // ---- Admin Protected Routes ----
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const db = getDb();
    const activeOrders = db.orders.filter((o) => o.orderStatus !== 'cancelled');
    const revenue = activeOrders.reduce((sum, o) => sum + o.total, 0);
    const pendingOrders = db.orders.filter((o) => o.orderStatus === 'placed' || o.orderStatus === 'confirmed').length;
    const lowStockProducts = db.products.filter((p) => p.stock <= 5).length;
    res.json({
      stats: {
        revenue,
        totalOrders: db.orders.length,
        pendingOrders,
        productCount: db.products.length,
        lowStockProducts,
        subscriberCount: db.newsletter.length,
        openInquiries: db.inquiries.filter((i) => i.status === 'open').length,
      },
      orders: db.orders,
      products: db.products,
      coupons: db.coupons,
      newsletter: db.newsletter,
      inquiries: db.inquiries,
    });
  });

  app.patch('/api/admin/orders/:code/status', requireAdmin, (req, res) => {
    const db = getDb();
    const code = String(req.params.code || '').trim().toUpperCase();
    const nextStatus = String(req.body?.status || '') as OrderStatus;
    const note = String(req.body?.note || '').trim();

    if (!ALLOWED_STATUS.has(nextStatus)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    const order = db.orders.find((o) => o.orderCode.toUpperCase() === code);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const prevStatus = order.orderStatus;
    if (prevStatus === nextStatus) {
      res.json({ order });
      return;
    }
    const now = new Date().toISOString();
    if (nextStatus === 'cancelled' && prevStatus !== 'cancelled') {
      restoreOrderStock(order);
      if (order.paymentStatus === 'paid') {
        order.paymentStatus = 'refunded';
      }
    } else if (nextStatus === 'delivered' && order.paymentStatus === 'pending') {
      order.paymentStatus = 'paid';
    }

    order.orderStatus = nextStatus;
    order.timeline.push({
      status: nextStatus,
      label: ORDER_STATUS_LABEL[nextStatus],
      note: note || `Status updated to ${ORDER_STATUS_LABEL[nextStatus]} by store admin.`,
      timestamp: now,
    });
    order.updatedAt = now;
    saveDb();
    res.json({ order, statusSequence: ORDER_STATUS_SEQUENCE });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const db = getDb();
    const name = String(req.body?.name || '').trim();
    const brand = String(req.body?.brand || '').trim();
    const category = String(req.body?.category || '') as ProductCategory;
    const price = Math.round(Number(req.body?.price));
    const wasRaw = req.body?.was ? Math.round(Number(req.body.was)) : undefined;
    const stock = Math.max(0, Math.floor(Number(req.body?.stock)));
    const description = String(req.body?.description || '').trim();
    const artworkKey = String(req.body?.artworkKey || 'default').trim().toLowerCase();
    const imageUrl = sanitizeImageUrl(req.body?.imageUrl);
    const specsRaw = Array.isArray(req.body?.specs)
      ? req.body.specs.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];

    if (!name || !brand) {
      res.status(400).json({ error: 'Product name and brand are required.' });
      return;
    }
    if (!ALLOWED_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Select a valid product category.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'Price must be a positive number.' });
      return;
    }

    const product: Product = {
      id: `p-${crypto.randomUUID().slice(0, 8)}`,
      name,
      brand,
      category,
      price,
      was: wasRaw && wasRaw > price ? wasRaw : undefined,
      rating: 4.5,
      reviews: 0,
      stock: Number.isFinite(stock) ? stock : 0,
      description: description || `${name} by ${brand}, quality-checked and delivered across India.`,
      specs: specsRaw.length > 0 ? specsRaw : ['Authorised Warranty', '7-Day Easy Return', 'Quality Inspected'],
      artworkKey,
      imageUrl,
      isDeal: Boolean(req.body?.isDeal),
      isBestSeller: Boolean(req.body?.isBestSeller),
      isNewArrival: req.body?.isNewArrival !== false,
    };

    db.products.unshift(product);
    saveDb();
    res.status(201).json({ product });
  });

  app.patch('/api/admin/products/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (req.body?.name !== undefined) product.name = String(req.body.name).trim() || product.name;
    if (req.body?.brand !== undefined) product.brand = String(req.body.brand).trim() || product.brand;
    if (req.body?.price !== undefined) {
      const p = Math.round(Number(req.body.price));
      if (!Number.isFinite(p) || p <= 0) {
        res.status(400).json({ error: 'Price must be positive.' });
        return;
      }
      product.price = p;
    }
    if (req.body?.was !== undefined) {
      const w = Math.round(Number(req.body.was));
      product.was = Number.isFinite(w) && w > product.price ? w : undefined;
    }
    if (req.body?.stock !== undefined) {
      const s = Math.floor(Number(req.body.stock));
      if (!Number.isFinite(s) || s < 0) {
        res.status(400).json({ error: 'Stock cannot be negative.' });
        return;
      }
      product.stock = s;
    }
    if (req.body?.category !== undefined && ALLOWED_CATEGORIES.has(req.body.category)) {
      product.category = req.body.category;
    }
    if (req.body?.isDeal !== undefined) product.isDeal = Boolean(req.body.isDeal);
    if (req.body?.isBestSeller !== undefined) product.isBestSeller = Boolean(req.body.isBestSeller);
    if (req.body?.isNewArrival !== undefined) product.isNewArrival = Boolean(req.body.isNewArrival);
    if (req.body?.imageUrl !== undefined) {
      product.imageUrl = sanitizeImageUrl(String(req.body.imageUrl));
    }

    saveDb();
    res.json({ product });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const index = db.products.findIndex((p) => p.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    db.products.splice(index, 1);
    saveDb();
    res.json({ ok: true });
  });

  app.post('/api/admin/coupons', requireAdmin, (req, res) => {
    const db = getDb();
    const code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const type = String(req.body?.type || 'percent') as 'percent' | 'flat' | 'freeship';
    const value = Math.max(0, Math.round(Number(req.body?.value || 0)));
    const minSubtotal = Math.max(0, Math.round(Number(req.body?.minSubtotal || 0)));
    const maxDiscount = req.body?.maxDiscount ? Math.max(0, Math.round(Number(req.body.maxDiscount))) : undefined;
    const description = String(req.body?.description || '').trim();

    if (!code || code.length < 3) {
      res.status(400).json({ error: 'Coupon code must be at least 3 characters.' });
      return;
    }
    if (!['percent', 'flat', 'freeship'].includes(type)) {
      res.status(400).json({ error: 'Invalid coupon type.' });
      return;
    }
    if (db.coupons.some((c) => c.code === code)) {
      res.status(409).json({ error: `Coupon "${code}" already exists.` });
      return;
    }

    const coupon = {
      code,
      type,
      value: type === 'freeship' ? 0 : value,
      minSubtotal,
      maxDiscount: type === 'percent' ? maxDiscount : undefined,
      description:
        description ||
        (type === 'freeship'
          ? `Free delivery on orders of ₹${minSubtotal}+`
          : type === 'percent'
            ? `${value}% off on orders of ₹${minSubtotal}+`
            : `₹${value} off on orders of ₹${minSubtotal}+`),
      active: true,
    };
    db.coupons.unshift(coupon);
    saveDb();
    res.status(201).json({ coupon });
  });

  app.patch('/api/admin/coupons/:code', requireAdmin, (req, res) => {
    const db = getDb();
    const code = String(req.params.code || '').trim().toUpperCase();
    const coupon = db.coupons.find((c) => c.code === code);
    if (!coupon) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    if (req.body?.active !== undefined) coupon.active = Boolean(req.body.active);
    saveDb();
    res.json({ coupon });
  });

  app.delete('/api/admin/coupons/:code', requireAdmin, (req, res) => {
    const db = getDb();
    const code = String(req.params.code || '').trim().toUpperCase();
    const index = db.coupons.findIndex((c) => c.code === code);
    if (index === -1) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    db.coupons.splice(index, 1);
    saveDb();
    res.json({ ok: true });
  });

  app.patch('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const inquiry = db.inquiries.find((i) => i.id === req.params.id);
    if (!inquiry) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    inquiry.status = req.body?.status === 'resolved' ? 'resolved' : 'open';
    saveDb();
    res.json({ inquiry });
  });

  // Unknown API route returns JSON 404
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Static frontend or Vite dev middleware
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  // Centralized error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err.message);
    res.status(500).json({ error: 'Unexpected server error. Please try again.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ShopNest server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start ShopNest server:', err);
  process.exit(1);
});
