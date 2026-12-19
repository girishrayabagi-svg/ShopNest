import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  CATEGORIES,
  ORDER_STATUS_LABEL,
  formatInr,
  type OrderStatus,
  type Product,
  type ProductCategory,
} from '../../shared/store';
import { api, type AdminOverviewResponse } from '../lib/api';

interface AdminViewProps {
  token: string | null;
  onTokenChange: (token: string | null) => void;
  onCatalogChanged: () => void;
  onToast: (kind: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const ARTWORK_OPTIONS = [
  'smartphone', 'earbuds', 'laptop', 'shirt', 'mixer', 'serum', 'smartwatch',
  'shoes', 'dumbbells', 'diffuser', 'dress', 'watch', 'speaker', 'rice',
  'yogamat', 'chair', 'sunglasses', 'band', 'default',
];

export function AdminView({ token, onTokenChange, onCatalogChanged, onToast }: AdminViewProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [tab, setTab] = useState<'orders' | 'products' | 'coupons' | 'inbox'>('orders');

  // New product form
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newCategory, setNewCategory] = useState<ProductCategory>('Electronics');
  const [newPrice, setNewPrice] = useState('');
  const [newWas, setNewWas] = useState('');
  const [newStock, setNewStock] = useState('20');
  const [newArtwork, setNewArtwork] = useState('default');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newDeal, setNewDeal] = useState(true);

  // New coupon form
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'flat' | 'freeship'>('percent');
  const [couponValue, setCouponValue] = useState('15');
  const [couponMin, setCouponMin] = useState('999');

  const refreshOverview = useCallback(
    async (activeToken: string) => {
      setLoadingData(true);
      try {
        const overview = await api.getAdminOverview(activeToken);
        setData(overview);
      } catch (err) {
        onTokenChange(null);
        setData(null);
        onToast('error', 'Admin session expired', err instanceof Error ? err.message : 'Please sign in again.');
      } finally {
        setLoadingData(false);
      }
    },
    [onTokenChange, onToast],
  );

  useEffect(() => {
    let cancelled = false;
    setStatusLoading(true);
    api
      .getAdminStatus(token)
      .then((res) => {
        if (cancelled) return;
        setNeedsSetup(res.needsSetup);
        if (res.authenticated && token) {
          void refreshOverview(token);
        }
      })
      .catch(() => {
        if (!cancelled) setNeedsSetup(false);
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, refreshOverview]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const res = needsSetup ? await api.setupAdmin(password) : await api.loginAdmin(password);
      onTokenChange(res.token);
      setNeedsSetup(false);
      setPassword('');
      onToast('success', needsSetup ? 'Admin password created' : 'Signed in to Admin Console');
    } catch (err) {
      onToast('error', 'Access denied', err instanceof Error ? err.message : 'Check your password.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    if (token) {
      try {
        await api.logoutAdmin(token);
      } catch {
        // ignore network error on logout
      }
    }
    onTokenChange(null);
    setData(null);
  }

  async function handleOrderStatus(code: string, status: OrderStatus) {
    if (!token) return;
    try {
      await api.updateOrderStatus(code, status, '', token);
      await refreshOverview(token);
      onCatalogChanged();
      onToast('success', 'Order updated', `${code} → ${ORDER_STATUS_LABEL[status]}`);
    } catch (err) {
      onToast('error', 'Update failed', err instanceof Error ? err.message : 'Could not update order.');
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    try {
      await api.createProduct(
        {
          name: newName,
          brand: newBrand,
          category: newCategory,
          price: Number(newPrice),
          was: newWas ? Number(newWas) : undefined,
          stock: Number(newStock),
          artworkKey: newArtwork,
          imageUrl: newImageUrl || undefined,
          isDeal: newDeal,
          isNewArrival: true,
        },
        token,
      );
      setNewName('');
      setNewBrand('');
      setNewPrice('');
      setNewWas('');
      setNewImageUrl('');
      await refreshOverview(token);
      onCatalogChanged();
      onToast('success', 'Product added', 'Now live on the ShopNest storefront.');
    } catch (err) {
      onToast('error', 'Could not add product', err instanceof Error ? err.message : 'Check product fields.');
    }
  }

  async function handleQuickStockAdjust(product: Product, delta: number) {
    if (!token) return;
    const nextStock = Math.max(0, product.stock + delta);
    try {
      await api.updateProduct(product.id, { stock: nextStock }, token);
      await refreshOverview(token);
      onCatalogChanged();
    } catch (err) {
      onToast('error', 'Stock update failed', err instanceof Error ? err.message : 'Try again.');
    }
  }

  async function handleDeleteProduct(id: string) {
    if (!token) return;
    try {
      await api.deleteProduct(id, token);
      await refreshOverview(token);
      onCatalogChanged();
      onToast('info', 'Product removed');
    } catch (err) {
      onToast('error', 'Delete failed', err instanceof Error ? err.message : 'Try again.');
    }
  }

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    try {
      await api.createCoupon(
        {
          code: couponCode,
          type: couponType,
          value: Number(couponValue),
          minSubtotal: Number(couponMin),
        },
        token,
      );
      setCouponCode('');
      await refreshOverview(token);
      onToast('success', 'Coupon created');
    } catch (err) {
      onToast('error', 'Coupon error', err instanceof Error ? err.message : 'Try again.');
    }
  }

  async function handleToggleCoupon(code: string, active: boolean) {
    if (!token) return;
    await api.toggleCoupon(code, active, token);
    await refreshOverview(token);
  }

  async function handleDeleteCoupon(code: string) {
    if (!token) return;
    await api.deleteCoupon(code, token);
    await refreshOverview(token);
    onToast('info', 'Coupon deleted');
  }

  async function handleResolveInquiry(id: string, nextStatus: 'open' | 'resolved') {
    if (!token) return;
    await api.updateInquiryStatus(id, nextStatus, token);
    await refreshOverview(token);
  }

  if (statusLoading) {
    return (
      <section className="mx-auto max-w-md px-4 py-16 text-center text-sm text-slate-500">
        Checking admin console access...
      </section>
    );
  }

  if (!token) {
    return (
      <section className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                {needsSetup ? 'Set Up Admin Console' : 'Admin Sign In'}
              </h1>
              <p className="text-xs text-slate-500">
                {needsSetup
                  ? 'First-run setup: choose a password (min 6 characters) to protect store management.'
                  : 'Enter your store admin password to manage orders, products, and coupons.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">
                {needsSetup ? 'New Admin Password' : 'Admin Password'}
              </span>
              <input
                type="password"
                required
                minLength={needsSetup ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={needsSetup ? 'At least 6 characters' : 'Enter password'}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
            </label>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {authBusy ? 'Verifying...' : needsSetup ? 'Create Password & Enter' : 'Sign In'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Store Admin Console</h1>
          <p className="text-xs text-slate-500">Manage live orders, inventory, promo coupons, and customer messages.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshOverview(token)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {data ? (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              { label: 'Active Revenue', value: formatInr(data.stats.revenue) },
              { label: 'Total Orders', value: `${data.stats.totalOrders} (${data.stats.pendingOrders} pending)` },
              { label: 'Catalog Products', value: `${data.stats.productCount} (${data.stats.lowStockProducts} low stock)` },
              { label: 'Subscribers & Open Inbox', value: `${data.stats.subscriberCount} / ${data.stats.openInquiries}` },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">{kpi.label}</p>
                <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">{kpi.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap gap-1 rounded-xl bg-slate-200/70 p-1">
            {[
              { id: 'orders' as const, label: `Orders (${data.orders.length})` },
              { id: 'products' as const, label: `Products (${data.products.length})` },
              { id: 'coupons' as const, label: `Coupons (${data.coupons.length})` },
              { id: 'inbox' as const, label: `Inbox & Newsletter (${data.inquiries.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${
                  tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'orders' ? (
            <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.orders.map((order) => (
                    <tr key={order.orderCode} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-slate-900">{order.orderCode}</p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(order.createdAt).toLocaleDateString('en-IN')} · {order.items.length} item(s)
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{order.customerName}</p>
                        <p className="text-xs text-slate-500">
                          {order.customerPhone} · {order.city}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 uppercase">
                        {order.paymentMethod} · {order.paymentStatus}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                        {formatInr(order.total)}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Update status for ${order.orderCode}`}
                          value={order.orderStatus}
                          onChange={(e) => void handleOrderStatus(order.orderCode, e.target.value as OrderStatus)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-brand-500"
                        >
                          {(['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_LABEL[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {tab === 'products' ? (
            <div className="mt-5 space-y-6">
              <form
                onSubmit={handleCreateProduct}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-4"
              >
                <h3 className="font-display text-sm font-bold text-slate-900 sm:col-span-4">Add New Product</h3>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Product name *"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
                />
                <input
                  required
                  value={newBrand}
                  onChange={(e) => setNewBrand(e.target.value)}
                  placeholder="Brand *"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min={1}
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="Price (₹) *"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={newWas}
                  onChange={(e) => setNewWas(e.target.value)}
                  placeholder="MRP (₹)"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  required
                  type="number"
                  min={0}
                  value={newStock}
                  onChange={(e) => setNewStock(e.target.value)}
                  placeholder="Stock *"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <select
                  value={newArtwork}
                  onChange={(e) => setNewArtwork(e.target.value)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {ARTWORK_OPTIONS.map((key) => (
                    <option key={key} value={key}>
                      Artwork: {key}
                    </option>
                  ))}
                </select>
                <input
                  type="url"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="Optional image URL (https://...)"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
                />
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input type="checkbox" checked={newDeal} onChange={(e) => setNewDeal(e.target.checked)} />
                  Mark as Deal
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" />
                  Add Product
                </button>
              </form>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Price</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.products.map((product) => (
                      <tr key={product.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{product.name}</p>
                          <p className="text-xs text-slate-500">{product.brand}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{product.category}</td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">
                          {formatInr(product.price)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleQuickStockAdjust(product, -5)}
                              className="rounded border border-slate-200 px-2 py-0.5 text-xs hover:bg-slate-100"
                            >
                              -5
                            </button>
                            <span
                              className={`min-w-8 text-center font-mono text-xs font-bold tabular-nums ${
                                product.stock <= 5 ? 'text-amber-700' : 'text-slate-900'
                              }`}
                            >
                              {product.stock}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleQuickStockAdjust(product, 5)}
                              className="rounded border border-slate-200 px-2 py-0.5 text-xs hover:bg-slate-100"
                            >
                              +5
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteProduct(product.id)}
                            aria-label={`Delete ${product.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {tab === 'coupons' ? (
            <div className="mt-5 space-y-5">
              <form
                onSubmit={handleCreateCoupon}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-5"
              >
                <input
                  required
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Code (e.g. FEST15)"
                  className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm uppercase"
                />
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as 'percent' | 'flat' | 'freeship')}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="percent">% Off</option>
                  <option value="flat">Flat ₹ Off</option>
                  <option value="freeship">Free Delivery</option>
                </select>
                <input
                  type="number"
                  min={0}
                  disabled={couponType === 'freeship'}
                  value={couponValue}
                  onChange={(e) => setCouponValue(e.target.value)}
                  placeholder="Value"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100"
                />
                <input
                  type="number"
                  min={0}
                  value={couponMin}
                  onChange={(e) => setCouponMin(e.target.value)}
                  placeholder="Min subtotal ₹"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  Add Coupon
                </button>
              </form>

              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                {data.coupons.map((coupon) => (
                  <div key={coupon.code} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-mono text-sm font-bold text-slate-900">{coupon.code}</p>
                      <p className="text-xs text-slate-500">{coupon.description}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleCoupon(coupon.code, !coupon.active)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          coupon.active
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {coupon.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCoupon(coupon.code)}
                        aria-label={`Delete coupon ${coupon.code}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {tab === 'inbox' ? (
            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Customer Inquiries ({data.inquiries.length})
                </h3>
                {data.inquiries.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No support messages yet.</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {data.inquiries.map((inq) => (
                      <div key={inq.id} className="rounded-xl bg-slate-50 p-4 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{inq.name}</span>
                          <span className="text-xs text-slate-500 uppercase">{inq.topic}</span>
                        </div>
                        <p className="text-xs text-slate-500">{inq.email}</p>
                        <p className="mt-2 text-xs leading-relaxed text-slate-700">{inq.message}</p>
                        <button
                          type="button"
                          onClick={() =>
                            void handleResolveInquiry(inq.id, inq.status === 'resolved' ? 'open' : 'resolved')
                          }
                          className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {inq.status === 'resolved' ? 'Reopen Ticket' : 'Mark Resolved'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Newsletter Subscribers ({data.newsletter.length})
                </h3>
                {data.newsletter.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No newsletter signups yet.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-100 text-sm">
                    {data.newsletter.map((sub) => (
                      <li key={sub.email} className="flex items-center justify-between py-2.5">
                        <span className="text-slate-800">{sub.email}</span>
                        <span className="text-xs text-slate-400">
                          {new Date(sub.subscribedAt).toLocaleDateString('en-IN')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
