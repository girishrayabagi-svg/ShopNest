import { useEffect, useState } from 'react';
import { Check, Package, Search, Truck, XCircle } from 'lucide-react';
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_SEQUENCE,
  formatInr,
  type Order,
} from '../../shared/store';
import { api } from '../lib/api';
import { ProductArtwork } from './ProductArtwork';

interface TrackOrderViewProps {
  initialCode?: string;
  initialPhone?: string;
  userToken?: string | null;
  onOrderCancelled?: () => void;
  onToast: (kind: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function TrackOrderView({
  initialCode = '',
  initialPhone = '',
  userToken,
  onOrderCancelled,
  onToast,
}: TrackOrderViewProps) {
  const [orderCode, setOrderCode] = useState(initialCode);
  const [phone, setPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<(Order & { verified?: boolean; customerPhoneHint?: string }) | null>(null);
  const [cancelling, setCancelling] = useState(false);

  async function lookup(codeToFetch: string, phoneToFetch: string) {
    const clean = codeToFetch.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.trackOrder(clean, phoneToFetch.trim() || undefined, userToken);
      setTracked(res.order);
    } catch (err) {
      setTracked(null);
      setError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialCode) {
      setOrderCode(initialCode);
      setPhone(initialPhone);
      void lookup(initialCode, initialPhone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode, initialPhone]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await lookup(orderCode, phone);
  }

  async function handleCancel() {
    if (!tracked) return;
    setCancelling(true);
    try {
      const res = await api.cancelOrder(tracked.orderCode, phone.trim() || undefined, userToken);
      setTracked(res.order);
      onOrderCancelled?.();
      onToast('info', 'Order cancelled', `${tracked.orderCode} has been cancelled and stock restored.`);
    } catch (err) {
      onToast('error', 'Cannot cancel order', err instanceof Error ? err.message : 'Please verify your phone number.');
    } finally {
      setCancelling(false);
    }
  }

  const currentStageIndex = tracked ? ORDER_STATUS_SEQUENCE.indexOf(tracked.orderStatus) : -1;
  const canCancel = tracked && (tracked.orderStatus === 'placed' || tracked.orderStatus === 'confirmed');

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-slate-900">Track Your Order</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Enter your ShopNest order code to check real-time fulfillment status, delivery timeline, and receipt details.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-[1fr_1fr_auto]"
      >
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Order Code *</span>
          <input
            type="text"
            required
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
            placeholder="SN10004281"
            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-mono text-sm uppercase outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Phone Number (optional for full address)</span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9876543210"
            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          />
        </label>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60 sm:w-auto"
          >
            <Search className="h-4 w-4" />
            {loading ? 'Searching...' : 'Track'}
          </button>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span>Try sample order:</span>
        <button
          type="button"
          onClick={() => {
            setOrderCode('SN10004281');
            setPhone('9876543210');
            void lookup('SN10004281', '9876543210');
          }}
          className="font-mono font-semibold text-brand-700 underline underline-offset-2 hover:text-brand-800"
        >
          SN10004281
        </button>
        <span aria-hidden="true">·</span>
        <span>Phone: <span className="font-mono">9876543210</span></span>
      </div>

      {error ? (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {tracked ? (
        <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs font-medium text-slate-500">Order Reference</p>
              <h2 className="mt-0.5 font-mono text-2xl font-bold text-slate-900">{tracked.orderCode}</h2>
              <p className="mt-1 text-xs text-slate-500">
                Placed on {new Date(tracked.createdAt).toLocaleString('en-IN')} · {tracked.paymentMethod.toUpperCase()} ({tracked.paymentStatus})
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                  tracked.orderStatus === 'cancelled'
                    ? 'text-red-700'
                    : tracked.orderStatus === 'delivered'
                      ? 'text-emerald-700'
                      : 'text-brand-700'
                }`}
              >
                {tracked.orderStatus === 'cancelled' ? (
                  <XCircle className="h-4 w-4" />
                ) : tracked.orderStatus === 'shipped' ? (
                  <Truck className="h-4 w-4" />
                ) : (
                  <Package className="h-4 w-4" />
                )}
                {ORDER_STATUS_LABEL[tracked.orderStatus]}
              </span>
              {canCancel && (tracked.verified || userToken) ? (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => void handleCancel()}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  {cancelling ? 'Cancelling...' : 'Cancel Order'}
                </button>
              ) : null}
            </div>
          </div>

          {tracked.orderStatus !== 'cancelled' ? (
            <div className="grid grid-cols-5 gap-2">
              {ORDER_STATUS_SEQUENCE.map((st, index) => {
                const done = currentStageIndex >= index;
                return (
                  <div key={st} className="flex flex-col items-center text-center">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                        done ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {done ? <Check className="h-4 w-4" /> : index + 1}
                    </div>
                    <span className={`mt-2 text-[11px] font-semibold sm:text-xs ${done ? 'text-slate-900' : 'text-slate-400'}`}>
                      {ORDER_STATUS_LABEL[st]}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-6 border-t border-slate-100 pt-6 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Updates Timeline</h3>
              <ol className="mt-3 space-y-3">
                {[...tracked.timeline].reverse().map((entry, idx) => (
                  <li key={`${entry.status}-${idx}`} className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{entry.label}</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(entry.timestamp).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{entry.note}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Shipping Details</h3>
              <div className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">{tracked.customerName}</p>
                {tracked.verified ? (
                  <p className="mt-0.5">{tracked.addressLine}</p>
                ) : (
                  <p className="mt-0.5 text-xs text-slate-500">Enter your 10-digit phone above to view full street address.</p>
                )}
                <p className="mt-0.5">
                  {tracked.city}, {tracked.state} — <span className="font-mono">{tracked.pincode}</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Phone: {tracked.verified ? tracked.customerPhone : tracked.customerPhoneHint}
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Items Ordered</h3>
            <div className="mt-3 divide-y divide-slate-100">
              {tracked.items.map((item) => (
                <div key={item.productId} className="flex items-center gap-3 py-3">
                  <ProductArtwork
                    artworkKey={item.artworkKey}
                    imageUrl={item.imageUrl}
                    alt={item.name}
                    className="h-12 w-12 shrink-0 rounded-lg p-1"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Qty {item.qty} × {formatInr(item.price)}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {formatInr(item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-sm tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatInr(tracked.subtotal)}</span>
              </div>
              {tracked.discount > 0 ? (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount {tracked.couponCode ? `(${tracked.couponCode})` : ''}</span>
                  <span>-{formatInr(tracked.discount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span>{tracked.shipping === 0 ? 'FREE' : formatInr(tracked.shipping)}</span>
              </div>
              <div className="flex justify-between font-display text-base font-bold text-slate-900">
                <span>Total</span>
                <span>{formatInr(tracked.total)}</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
