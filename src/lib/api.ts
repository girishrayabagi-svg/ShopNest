import type {
  ContactInquiry,
  Coupon,
  DeliveryMethod,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductCategory,
  ProductReview,
  TotalsBreakdown,
  UserProfile,
} from '../../shared/store';

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  let payload: Record<string, unknown> = {};
  try {
    payload = (await res.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }
  if (!res.ok) {
    const message = typeof payload.error === 'string' ? payload.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return payload as T;
}

export interface ProductFilterParams {
  q?: string;
  category?: string;
  collection?: string;
  sort?: string;
  inStock?: boolean;
  maxPrice?: number;
}

export interface AdminOverviewResponse {
  stats: {
    revenue: number;
    totalOrders: number;
    pendingOrders: number;
    productCount: number;
    lowStockProducts: number;
    subscriberCount: number;
    openInquiries: number;
  };
  orders: Order[];
  products: Product[];
  coupons: Coupon[];
  newsletter: Array<{ email: string; subscribedAt: string }>;
  inquiries: ContactInquiry[];
}

export const api = {
  getProducts(params: ProductFilterParams = {}) {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.category && params.category !== 'All') sp.set('category', params.category);
    if (params.collection && params.collection !== 'all') sp.set('collection', params.collection);
    if (params.sort && params.sort !== 'featured') sp.set('sort', params.sort);
    if (params.inStock) sp.set('inStock', 'true');
    if (params.maxPrice) sp.set('maxPrice', String(params.maxPrice));
    const qs = sp.toString();
    return request<{ products: Product[]; total: number }>(`/api/products${qs ? `?${qs}` : ''}`);
  },

  getProductDetail(id: string) {
    return request<{ product: Product; reviews: ProductReview[] }>(`/api/products/${encodeURIComponent(id)}`);
  },

  submitReview(
    id: string,
    body: { author: string; rating: number; title: string; comment: string },
    token?: string | null,
  ) {
    return request<{ review: ProductReview; product: Product }>(`/api/products/${encodeURIComponent(id)}/reviews`, {
      method: 'POST',
      body,
      token,
    });
  },

  getCoupons() {
    return request<{ coupons: Coupon[] }>('/api/coupons');
  },

  validateCoupon(body: {
    code: string;
    deliveryMethod: DeliveryMethod;
    items: Array<{ productId: string; qty: number }>;
  }) {
    return request<{
      valid: boolean;
      code: string | null;
      discount: number;
      shippingWaived: boolean;
      message: string;
      coupon?: Coupon;
      totals?: TotalsBreakdown;
    }>('/api/coupons/validate', { method: 'POST', body });
  },

  placeOrder(
    body: {
      customerName: string;
      customerPhone: string;
      customerEmail?: string;
      addressLine: string;
      city: string;
      state: string;
      pincode: string;
      deliveryMethod: DeliveryMethod;
      paymentMethod: PaymentMethod;
      couponCode?: string | null;
      items: Array<{ productId: string; qty: number }>;
    },
    token?: string | null,
  ) {
    return request<{ order: Order }>('/api/orders', { method: 'POST', body, token });
  },

  trackOrder(code: string, phone?: string, token?: string | null) {
    const sp = new URLSearchParams();
    if (phone) sp.set('phone', phone);
    const qs = sp.toString();
    return request<{ order: Order & { verified?: boolean; customerPhoneHint?: string } }>(
      `/api/orders/track/${encodeURIComponent(code)}${qs ? `?${qs}` : ''}`,
      { token },
    );
  },

  cancelOrder(code: string, phone?: string, token?: string | null) {
    return request<{ order: Order & { verified?: boolean } }>(
      `/api/orders/${encodeURIComponent(code)}/cancel`,
      { method: 'POST', body: { phone }, token },
    );
  },

  subscribeNewsletter(email: string) {
    return request<{ ok: boolean; alreadySubscribed: boolean; message: string }>('/api/newsletter', {
      method: 'POST',
      body: { email },
    });
  },

  submitInquiry(body: {
    name: string;
    email: string;
    phone?: string;
    topic: 'order' | 'return' | 'product' | 'general';
    orderCode?: string;
    message: string;
  }) {
    return request<{ inquiry: ContactInquiry }>('/api/contact', { method: 'POST', body });
  },

  // Customer auth
  register(body: { name: string; email: string; phone?: string; password: string }) {
    return request<{ token: string; user: UserProfile }>('/api/auth/register', { method: 'POST', body });
  },
  login(body: { email: string; password: string }) {
    return request<{ token: string; user: UserProfile }>('/api/auth/login', { method: 'POST', body });
  },
  logout(token: string) {
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', token });
  },
  getMe(token: string) {
    return request<{ user: UserProfile }>('/api/auth/me', { token });
  },
  getMyOrders(token: string) {
    return request<{ orders: Order[] }>('/api/account/orders', { token });
  },
  syncWishlist(wishlist: string[], token: string) {
    return request<{ wishlist: string[] }>('/api/account/wishlist', {
      method: 'PUT',
      body: { wishlist },
      token,
    });
  },

  // Admin auth & operations
  getAdminStatus(token?: string | null) {
    return request<{ configuredViaEnv: boolean; needsSetup: boolean; authenticated: boolean }>(
      '/api/admin/status',
      { token },
    );
  },
  setupAdmin(password: string) {
    return request<{ token: string }>('/api/admin/setup', { method: 'POST', body: { password } });
  },
  loginAdmin(password: string) {
    return request<{ token: string }>('/api/admin/login', { method: 'POST', body: { password } });
  },
  logoutAdmin(token: string) {
    return request<{ ok: boolean }>('/api/admin/logout', { method: 'POST', token });
  },
  getAdminOverview(token: string) {
    return request<AdminOverviewResponse>('/api/admin/overview', { token });
  },
  updateOrderStatus(code: string, status: OrderStatus, note: string, token: string) {
    return request<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(code)}/status`, {
      method: 'PATCH',
      body: { status, note },
      token,
    });
  },
  createProduct(
    body: {
      name: string;
      brand: string;
      category: ProductCategory;
      price: number;
      was?: number;
      stock: number;
      description?: string;
      artworkKey?: string;
      imageUrl?: string;
      isDeal?: boolean;
      isBestSeller?: boolean;
      isNewArrival?: boolean;
    },
    token: string,
  ) {
    return request<{ product: Product }>('/api/admin/products', { method: 'POST', body, token });
  },
  updateProduct(
    id: string,
    body: Partial<{
      name: string;
      brand: string;
      category: ProductCategory;
      price: number;
      was: number;
      stock: number;
      isDeal: boolean;
      isBestSeller: boolean;
      isNewArrival: boolean;
      imageUrl: string;
    }>,
    token: string,
  ) {
    return request<{ product: Product }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
      token,
    });
  },
  deleteProduct(id: string, token: string) {
    return request<{ ok: boolean }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    });
  },
  createCoupon(
    body: {
      code: string;
      type: 'percent' | 'flat' | 'freeship';
      value: number;
      minSubtotal: number;
      maxDiscount?: number;
      description?: string;
    },
    token: string,
  ) {
    return request<{ coupon: Coupon }>('/api/admin/coupons', { method: 'POST', body, token });
  },
  toggleCoupon(code: string, active: boolean, token: string) {
    return request<{ coupon: Coupon }>(`/api/admin/coupons/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      body: { active },
      token,
    });
  },
  deleteCoupon(code: string, token: string) {
    return request<{ ok: boolean }>(`/api/admin/coupons/${encodeURIComponent(code)}`, {
      method: 'DELETE',
      token,
    });
  },
  updateInquiryStatus(id: string, status: 'open' | 'resolved', token: string) {
    return request<{ inquiry: ContactInquiry }>(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { status },
      token,
    });
  },
};
