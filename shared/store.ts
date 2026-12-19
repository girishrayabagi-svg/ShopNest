export type ProductCategory =
  | 'Electronics'
  | 'Fashion'
  | 'Home & Kitchen'
  | 'Beauty'
  | 'Grocery'
  | 'Sports'
  | 'Accessories';

export type DeliveryMethod = 'standard' | 'express' | 'sameday';
export type PaymentMethod = 'razorpay' | 'upi' | 'card' | 'cod';
export type PaymentStatus = 'pending' | 'paid' | 'refunded';
export type OrderStatus = 'placed' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';

export interface Product {
  id: string;
  name: string;
  brand: string;
  price: number;
  was?: number;
  rating: number;
  reviews: number;
  stock: number;
  category: ProductCategory;
  subcategory?: string;
  description: string;
  specs: string[];
  imageUrl?: string;
  artworkKey: string;
  isDeal?: boolean;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
}

export interface ProductReview {
  id: string;
  productId: string;
  author: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface Coupon {
  code: string;
  type: 'percent' | 'flat' | 'freeship';
  value: number;
  minSubtotal: number;
  maxDiscount?: number;
  description: string;
  active: boolean;
}

export interface OrderItem {
  productId: string;
  name: string;
  brand: string;
  price: number;
  qty: number;
  artworkKey: string;
  imageUrl?: string;
}

export interface OrderTimelineEntry {
  status: OrderStatus;
  label: string;
  note: string;
  timestamp: string;
}

export interface Order {
  orderCode: string;
  userId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string | null;
  shipping: number;
  total: number;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  timeline: OrderTimelineEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  wishlist: string[];
  createdAt: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  topic: 'order' | 'return' | 'product' | 'general';
  orderCode?: string;
  message: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface NewsletterSubscriber {
  email: string;
  subscribedAt: string;
}

export const FREE_SHIPPING_THRESHOLD = 499;
export const STANDARD_SHIPPING_FEE = 49;
export const EXPRESS_SHIPPING_FEE = 99;
export const SAMEDAY_SHIPPING_FEE = 149;

export const CATEGORIES: ProductCategory[] = [
  'Electronics',
  'Fashion',
  'Home & Kitchen',
  'Beauty',
  'Grocery',
  'Sports',
  'Accessories',
];

export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  'placed',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Order Placed',
  confirmed: 'Confirmed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return '₹' + safe.toLocaleString('en-IN');
}

export function discountPercent(mrp: number | undefined, price: number): number {
  if (!mrp || mrp <= price || mrp <= 0) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

export function normalizeIndianPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianPhone(raw: string): boolean {
  const normalized = normalizeIndianPhone(raw);
  return /^[6-9]\d{9}$/.test(normalized) || /^\d{10}$/.test(normalized);
}

export function isValidPincode(raw: string): boolean {
  return /^\d{6}$/.test(String(raw || '').trim());
}

export function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(raw || '').trim());
}

export function calculateBaseShipping(subtotal: number, method: DeliveryMethod): number {
  if (subtotal <= 0) return 0;
  if (method === 'express') return EXPRESS_SHIPPING_FEE;
  if (method === 'sameday') return SAMEDAY_SHIPPING_FEE;
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
}

export interface CouponEvaluation {
  valid: boolean;
  code: string | null;
  discount: number;
  shippingWaived: boolean;
  message: string;
}

export function evaluateCoupon(
  coupon: Coupon | undefined,
  subtotal: number,
  deliveryMethod: DeliveryMethod,
): CouponEvaluation {
  if (!coupon || !coupon.active) {
    return {
      valid: false,
      code: null,
      discount: 0,
      shippingWaived: false,
      message: 'Coupon code is invalid or expired.',
    };
  }
  if (subtotal < coupon.minSubtotal) {
    return {
      valid: false,
      code: null,
      discount: 0,
      shippingWaived: false,
      message: `Add ${formatInr(coupon.minSubtotal - subtotal)} more to use ${coupon.code}.`,
    };
  }
  if (coupon.type === 'freeship') {
    if (deliveryMethod === 'sameday') {
      return {
        valid: false,
        code: null,
        discount: 0,
        shippingWaived: false,
        message: `${coupon.code} applies to Standard and Express delivery only.`,
      };
    }
    return {
      valid: true,
      code: coupon.code,
      discount: 0,
      shippingWaived: true,
      message: `${coupon.code} applied — delivery fee waived.`,
    };
  }
  let discount = 0;
  if (coupon.type === 'percent') {
    discount = Math.round((subtotal * coupon.value) / 100);
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
  } else {
    discount = Math.min(coupon.value, subtotal);
  }
  return {
    valid: true,
    code: coupon.code,
    discount,
    shippingWaived: false,
    message: `${coupon.code} applied — you save ${formatInr(discount)}.`,
  };
}

export interface TotalsBreakdown {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  freeShippingRemaining: number;
}

export function calculateOrderTotals(
  items: Array<{ price: number; qty: number }>,
  deliveryMethod: DeliveryMethod,
  coupon?: Coupon,
): TotalsBreakdown {
  const subtotal = items.reduce((sum, item) => sum + Math.max(0, item.price) * Math.max(0, item.qty), 0);
  const evalResult = coupon ? evaluateCoupon(coupon, subtotal, deliveryMethod) : null;
  const discount = evalResult?.valid ? evalResult.discount : 0;
  const shippingWaived = evalResult?.valid ? evalResult.shippingWaived : false;
  const baseShipping = calculateBaseShipping(subtotal, deliveryMethod);
  const shipping = shippingWaived ? 0 : baseShipping;
  const total = Math.max(0, subtotal - discount + shipping);
  const freeShippingRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  return { subtotal, discount, shipping, total, freeShippingRemaining };
}

/**
 * Matches category navigation filters including sub-filters from the original HTML
 * (e.g. Mobiles, Men's Clothing, Women's Clothing, Beauty & Personal Care).
 */
export function matchesCategoryFilter(product: Product, filter: string): boolean {
  const clean = filter.trim().toLowerCase();
  if (!clean || clean === 'all') return true;
  if (product.category.toLowerCase() === clean) return true;
  if (product.subcategory && product.subcategory.toLowerCase() === clean) return true;

  if (clean === 'beauty & personal care') {
    return product.category === 'Beauty';
  }
  if (clean === 'mobiles') {
    return /phone|mobile|smartphone/i.test(product.name) || product.subcategory === 'Mobiles';
  }
  if (clean === "men's clothing") {
    return product.category === 'Fashion' && /shirt|jeans|shoes|jacket|t-shirt/i.test(product.name);
  }
  if (clean === "women's clothing") {
    return product.category === 'Fashion' && /dress|kurta|saree|top|maxi/i.test(product.name);
  }
  return false;
}

export function sanitizeImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}
