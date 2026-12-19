import { useEffect, useState } from 'react';
import { LogOut, Package, User } from 'lucide-react';
import { ORDER_STATUS_LABEL, formatInr, type Order, type UserProfile } from '../../shared/store';
import { api } from '../lib/api';

interface AccountViewProps {
  user: UserProfile | null;
  token: string | null;
  wishlistCount: number;
  onAuthSuccess: (token: string, user: UserProfile) => void;
  onLogout: () => void;
  onTrackOrder: (orderCode: string, phone: string) => void;
  onOpenWishlist: () => void;
  onToast: (kind: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function AccountView({
  user,
  token,
  wishlistCount,
  onAuthSuccess,
  onLogout,
  onTrackOrder,
  onOpenWishlist,
  onToast,
}: AccountViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    if (!user || !token) {
      setOrders([]);
      return;
    }
    let cancelled = false;
    setLoadingOrders(true);
    api
      .getMyOrders(token)
      .then((res) => {
        if (!cancelled) setOrders(res.orders);
      })
      .catch(() => {
        if (!cancelled) setOrders([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingOrders(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'register') {
        const res = await api.register({ name, email, phone: phone || undefined, password });
        onAuthSuccess(res.token, res.user);
        onToast('success', 'Account created', `Welcome to ShopNest, ${res.user.name}.`);
      } else {
        const res = await api.login({ email, password });
        onAuthSuccess(res.token, res.user);
        onToast('success', 'Signed in', `Welcome back, ${res.user.name}.`);
      }
      setPassword('');
    } catch (err) {
      onToast('error', mode === 'register' ? 'Registration failed' : 'Sign in failed', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!user || !token) {
    return (
      <section className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                {mode === 'login' ? 'Customer Sign In' : 'Create Account'}
              </h1>
              <p className="text-xs text-slate-500">Save wishlist items and view your order history.</p>
            </div>
          </div>

          <div className="mt-5 flex gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === 'register' ? (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Full Name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Priya Sharma"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                />
              </label>
            ) : null}

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">Email Address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
            </label>

            {mode === 'register' ? (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Phone Number (optional)</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98765 43210"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                />
              </label>
            ) : null}

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">Password</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
            >
              {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900">{user.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user.email}
            {user.phone ? ` · ${user.phone}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenWishlist}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Wishlist ({wishlistCount})
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="mt-8">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900">
          <Package className="h-5 w-5 text-brand-700" />
          Order History ({orders.length})
        </h2>

        {loadingOrders ? (
          <p className="mt-4 text-sm text-slate-500">Loading your orders...</p>
        ) : orders.length === 0 ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-700">No orders placed under this account yet.</p>
            <p className="mt-1 text-xs text-slate-500">Orders placed while signed in appear here automatically.</p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {orders.map((order) => (
              <div
                key={order.orderCode}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <p className="font-mono text-sm font-bold text-slate-900">{order.orderCode}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {new Date(order.createdAt).toLocaleDateString('en-IN')} · {order.items.length} item(s) ·{' '}
                    {ORDER_STATUS_LABEL[order.orderStatus]}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-display text-base font-bold text-slate-900 tabular-nums">
                    {formatInr(order.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onTrackOrder(order.orderCode, order.customerPhone)}
                    className="rounded-lg bg-brand-50 px-3.5 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    Track Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
