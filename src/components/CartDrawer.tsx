import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD,
  calculateOrderTotals,
  formatInr,
  type Coupon,
  type Product,
} from '../../shared/store';
import { api } from '../lib/api';
import { ProductArtwork } from './ProductArtwork';

export interface CartEntry {
  productId: string;
  qty: number;
}

interface CartDrawerProps {
  open: boolean;
  cart: CartEntry[];
  products: Product[];
  appliedCoupon: Coupon | null;
  onApplyCoupon: (coupon: Coupon | null) => void;
  onClose: () => void;
  onChangeQty: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onCheckout: () => void;
  onToast: (kind: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function CartDrawer({
  open,
  cart,
  products,
  appliedCoupon,
  onApplyCoupon,
  onClose,
  onChangeQty,
  onRemove,
  onCheckout,
  onToast,
}: CartDrawerProps) {
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [couponError, setCouponError] = useState(false);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const detailedLines = cart
    .map((line) => ({
      line,
      product: products.find((p) => p.id === line.productId),
    }))
    .filter((item): item is { line: CartEntry; product: Product } => Boolean(item.product));

  const totals = calculateOrderTotals(
    detailedLines.map((d) => ({ price: d.product.price, qty: d.line.qty })),
    'standard',
    appliedCoupon || undefined,
  );
  const progress = Math.min(100, Math.round((totals.subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCheckingCoupon(true);
    setCouponMsg(null);
    setCouponError(false);
    try {
      const res = await api.validateCoupon({
        code,
        deliveryMethod: 'standard',
        items: cart,
      });
      if (res.valid && res.coupon) {
        onApplyCoupon(res.coupon);
        setCouponMsg(res.message);
        setCouponError(false);
        setCouponInput('');
        onToast('success', 'Coupon applied', res.message);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid coupon code.';
      setCouponMsg(message);
      setCouponError(true);
      onApplyCoupon(null);
    } finally {
      setCheckingCoupon(false);
    }
  }

  return (
    <div
      className={`fixed inset-0 z-[75] transition-opacity duration-200 ${
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      aria-hidden={!open}
    >
      <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" onClick={onClose} />
      <aside
        className={`absolute top-0 right-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-brand-700" />
            <h2 className="font-display text-lg font-bold text-slate-900">Your Cart</h2>
            <span className="text-sm text-slate-500 tabular-nums">
              ({detailedLines.reduce((s, d) => s + d.line.qty, 0)})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping cart"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {detailedLines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <h3 className="mt-4 font-display text-lg font-semibold text-slate-900">Your cart is empty</h3>
            <p className="mt-1 max-w-xs text-sm text-slate-500">
              Browse electronics, fashion, home essentials, and more to fill your bag.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              Continue Shopping
            </button>
          </div>
        ) : (
          <>
            <div className="border-b border-slate-100 bg-brand-50/60 px-5 py-3">
              <p className="text-xs font-medium text-brand-900">
                {totals.freeShippingRemaining > 0
                  ? `Add ${formatInr(totals.freeShippingRemaining)} more for free standard delivery.`
                  : 'You unlocked free standard delivery!'}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-brand-100">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto px-5">
              {detailedLines.map(({ line, product }) => (
                <div key={product.id} className="flex gap-3.5 py-4">
                  <ProductArtwork
                    artworkKey={product.artworkKey}
                    imageUrl={product.imageUrl}
                    alt={product.name}
                    className="h-18 w-18 shrink-0 rounded-lg border border-slate-100 p-1.5"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">{product.brand}</p>
                    <p className="line-clamp-2 text-sm font-semibold text-slate-900">{product.name}</p>
                    <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                      {formatInr(product.price * line.qty)}
                      <span className="ml-1.5 text-xs font-normal text-slate-400">
                        ({formatInr(product.price)} ea)
                      </span>
                    </p>
                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="flex items-center rounded-md border border-slate-200 bg-white">
                        <button
                          type="button"
                          onClick={() => onChangeQty(product.id, -1)}
                          aria-label={`Decrease quantity of ${product.name}`}
                          className="flex h-7 w-7 items-center justify-center text-slate-600 hover:bg-slate-50"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">{line.qty}</span>
                        <button
                          type="button"
                          onClick={() => onChangeQty(product.id, 1)}
                          aria-label={`Increase quantity of ${product.name}`}
                          className="flex h-7 w-7 items-center justify-center text-slate-600 hover:bg-slate-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        aria-label={`Remove ${product.name} from cart`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 bg-slate-50 px-5 py-4">
              <form onSubmit={handleApplyCoupon} className="mb-3 flex gap-2">
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Coupon (WELCOME10, SAVE200)"
                    aria-label="Coupon code"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 font-mono text-xs uppercase outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={checkingCoupon || !couponInput.trim()}
                  className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  {checkingCoupon ? 'Checking' : 'Apply'}
                </button>
              </form>

              {appliedCoupon ? (
                <div className="mb-3 flex items-center justify-between text-xs text-emerald-700">
                  <span>
                    Applied <strong className="font-mono">{appliedCoupon.code}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyCoupon(null);
                      setCouponMsg(null);
                    }}
                    className="font-medium text-slate-500 underline hover:text-slate-800"
                  >
                    Remove
                  </button>
                </div>
              ) : couponMsg ? (
                <p className={`mb-3 text-xs ${couponError ? 'text-red-600' : 'text-emerald-700'}`}>{couponMsg}</p>
              ) : null}

              <div className="space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatInr(totals.subtotal)}</span>
                </div>
                {totals.discount > 0 ? (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon discount</span>
                    <span>-{formatInr(totals.discount)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-slate-600">
                  <span>Standard delivery</span>
                  <span>{totals.shipping === 0 ? <strong className="text-emerald-700">FREE</strong> : formatInr(totals.shipping)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 font-display text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span>{formatInr(totals.total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onCheckout}
                className="mt-4 w-full rounded-lg bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
              >
                Proceed to Checkout · {formatInr(totals.total)}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
