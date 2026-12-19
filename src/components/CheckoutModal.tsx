import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lock, Tag, X } from 'lucide-react';
import {
  EXPRESS_SHIPPING_FEE,
  FREE_SHIPPING_THRESHOLD,
  SAMEDAY_SHIPPING_FEE,
  STANDARD_SHIPPING_FEE,
  calculateOrderTotals,
  formatInr,
  isValidEmail,
  isValidIndianPhone,
  isValidPincode,
  type Coupon,
  type DeliveryMethod,
  type Order,
  type PaymentMethod,
  type Product,
  type UserProfile,
} from '../../shared/store';
import { api } from '../lib/api';
import type { CartEntry } from './CartDrawer';
import { ProductArtwork } from './ProductArtwork';

interface CheckoutModalProps {
  open: boolean;
  cart: CartEntry[];
  products: Product[];
  appliedCoupon: Coupon | null;
  user: UserProfile | null;
  userToken: string | null;
  onApplyCoupon: (coupon: Coupon | null) => void;
  onClose: () => void;
  onOrderPlaced: (order: Order) => void;
  onTrackOrder: (orderCode: string, phone: string) => void;
  onToast: (kind: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const STEP_LABELS = ['Address', 'Delivery', 'Review', 'Payment', 'Confirmed'];

export function CheckoutModal({
  open,
  cart,
  products,
  appliedCoupon,
  user,
  userToken,
  onApplyCoupon,
  onClose,
  onOrderPlaced,
  onTrackOrder,
  onToast,
}: CheckoutModalProps) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('standard');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [couponDraft, setCouponDraft] = useState('');
  const [couponNote, setCouponNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setFieldErrors({});
    setCouponNote(null);
    setConfirmedOrder(null);
    setSubmitting(false);
    if (user) {
      setName((v) => v || user.name);
      setEmail((v) => v || user.email);
      setPhone((v) => v || user.phone || '');
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open, submitting, onClose]);

  if (!open) return null;

  const lines = cart
    .map((line) => ({
      line,
      product: products.find((p) => p.id === line.productId),
    }))
    .filter((entry): entry is { line: CartEntry; product: Product } => Boolean(entry.product));

  const totals = calculateOrderTotals(
    lines.map((entry) => ({ price: entry.product.price, qty: entry.line.qty })),
    deliveryMethod,
    appliedCoupon || undefined,
  );

  function validateAddress() {
    const errors: Record<string, string> = {};
    if (name.trim().length < 2) errors.name = 'Enter your full name.';
    if (!isValidIndianPhone(phone)) errors.phone = 'Enter a valid 10-digit phone number (+91 and spaces are allowed).';
    if (email.trim() && !isValidEmail(email)) errors.email = 'Enter a valid email address.';
    if (address.trim().length < 5) errors.address = 'Enter your complete street address.';
    if (!city.trim()) errors.city = 'City is required.';
    if (!stateName.trim()) errors.state = 'State is required.';
    if (!isValidPincode(pincode)) errors.pincode = 'Enter a 6-digit PIN code.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      onToast('error', 'Check shipping details', 'Please fix the highlighted fields.');
      return false;
    }
    return true;
  }

  async function handleApplyCoupon() {
    const code = couponDraft.trim().toUpperCase();
    if (!code) return;
    try {
      const res = await api.validateCoupon({
        code,
        deliveryMethod,
        items: cart,
      });
      if (res.valid && res.coupon) {
        onApplyCoupon(res.coupon);
        setCouponNote(res.message);
        setCouponDraft('');
      }
    } catch (err) {
      onApplyCoupon(null);
      setCouponNote(err instanceof Error ? err.message : 'Invalid coupon code.');
    }
  }

  async function handlePlaceOrder() {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await api.placeOrder(
        {
          customerName: name.trim(),
          customerPhone: phone.trim(),
          customerEmail: email.trim() || undefined,
          addressLine: address.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pincode: pincode.trim(),
          deliveryMethod,
          paymentMethod,
          couponCode: appliedCoupon?.code || null,
          items: cart,
        },
        userToken,
      );
      setConfirmedOrder(res.order);
      onOrderPlaced(res.order);
      setStep(5);
      onToast('success', 'Order placed!', `Order ${res.order.orderCode} saved.`);
    } catch (err) {
      onToast('error', 'Checkout failed', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleNext() {
    if (step === 1) {
      if (validateAddress()) setStep(2);
      return;
    }
    if (step === 2) {
      setStep(3);
      return;
    }
    if (step === 3) {
      setStep(4);
      return;
    }
    if (step === 4) {
      void handlePlaceOrder();
      return;
    }
    if (step === 5 && confirmedOrder) {
      const code = confirmedOrder.orderCode;
      const ordPhone = confirmedOrder.customerPhone;
      onClose();
      onTrackOrder(code, ordPhone);
    }
  }

  const displaySubtotal = confirmedOrder ? confirmedOrder.subtotal : totals.subtotal;
  const displayDiscount = confirmedOrder ? confirmedOrder.discount : totals.discount;
  const displayShipping = confirmedOrder ? confirmedOrder.shipping : totals.shipping;
  const displayTotal = confirmedOrder ? confirmedOrder.total : totals.total;
  const isCod = paymentMethod === 'cod';
  const standardFeeLabel =
    totals.subtotal >= FREE_SHIPPING_THRESHOLD || appliedCoupon?.type === 'freeship'
      ? 'FREE'
      : formatInr(STANDARD_SHIPPING_FEE);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="checkout-modal-title" className="font-display text-xl font-bold text-slate-900">
              Checkout
            </h2>
            <p className="text-xs text-slate-500">
              Orders save directly to your ShopNest account and store database. Online payment is simulated for preview.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close checkout"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ol className="flex items-center gap-2 overflow-x-auto border-b border-slate-100 bg-slate-50 px-6 py-3 no-scrollbar">
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1;
            const done = num < step;
            const active = num === step;
            return (
              <li key={label} className="flex shrink-0 items-center gap-2 text-xs font-semibold whitespace-nowrap">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${
                    done
                      ? 'bg-emerald-600 text-white'
                      : active
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : num}
                </span>
                <span className={active ? 'text-brand-700' : done ? 'text-emerald-700' : 'text-slate-500'}>
                  {label}
                </span>
                {idx < STEP_LABELS.length - 1 ? <span className="px-1 text-slate-300">/</span> : null}
              </li>
            );
          })}
        </ol>

        <div className="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[1fr_290px]">
          <div className="p-6">
            {step === 1 ? (
              <div className="space-y-4">
                <h3 className="font-display text-base font-bold text-slate-900">Shipping Address</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Rohan Mehta"
                      className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                        fieldErrors.name ? 'border-red-400' : 'border-slate-200 focus:border-brand-500'
                      }`}
                    />
                    {fieldErrors.name ? <span className="mt-1 block text-xs text-red-600">{fieldErrors.name}</span> : null}
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">Mobile Number *</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="98765 43210"
                      className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                        fieldErrors.phone ? 'border-red-400' : 'border-slate-200 focus:border-brand-500'
                      }`}
                    />
                    {fieldErrors.phone ? <span className="mt-1 block text-xs text-red-600">{fieldErrors.phone}</span> : null}
                  </label>
                </div>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Street Address *</span>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Flat / House No., Street, Landmark"
                    className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                      fieldErrors.address ? 'border-red-400' : 'border-slate-200 focus:border-brand-500'
                    }`}
                  />
                  {fieldErrors.address ? <span className="mt-1 block text-xs text-red-600">{fieldErrors.address}</span> : null}
                </label>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">City *</span>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Bengaluru"
                      className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                        fieldErrors.city ? 'border-red-400' : 'border-slate-200 focus:border-brand-500'
                      }`}
                    />
                    {fieldErrors.city ? <span className="mt-1 block text-xs text-red-600">{fieldErrors.city}</span> : null}
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">State *</span>
                    <input
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="Karnataka"
                      className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                        fieldErrors.state ? 'border-red-400' : 'border-slate-200 focus:border-brand-500'
                      }`}
                    />
                    {fieldErrors.state ? <span className="mt-1 block text-xs text-red-600">{fieldErrors.state}</span> : null}
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">PIN Code *</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="560001"
                      className={`w-full rounded-lg border px-3 py-2.5 font-mono text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                        fieldErrors.pincode ? 'border-red-400' : 'border-slate-200 focus:border-brand-500'
                      }`}
                    />
                    {fieldErrors.pincode ? <span className="mt-1 block text-xs text-red-600">{fieldErrors.pincode}</span> : null}
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">Email (optional)</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500/20 ${
                        fieldErrors.email ? 'border-red-400' : 'border-slate-200 focus:border-brand-500'
                      }`}
                    />
                    {fieldErrors.email ? <span className="mt-1 block text-xs text-red-600">{fieldErrors.email}</span> : null}
                  </label>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-3">
                <h3 className="font-display text-base font-bold text-slate-900">Choose Delivery Speed</h3>
                {[
                  {
                    value: 'standard' as const,
                    title: 'Standard Delivery',
                    desc: '3–5 business days across India',
                    cost: standardFeeLabel,
                  },
                  {
                    value: 'express' as const,
                    title: 'Express Delivery',
                    desc: '1–2 business days via priority air',
                    cost: appliedCoupon?.type === 'freeship' ? 'FREE' : formatInr(EXPRESS_SHIPPING_FEE),
                  },
                  {
                    value: 'sameday' as const,
                    title: 'Same-Day Delivery',
                    desc: 'Bengaluru, Mumbai & Delhi NCR before 12 PM',
                    cost: formatInr(SAMEDAY_SHIPPING_FEE),
                  },
                ].map((option) => (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                      deliveryMethod === option.value
                        ? 'border-brand-600 bg-brand-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryMethod"
                      value={option.value}
                      checked={deliveryMethod === option.value}
                      onChange={() => setDeliveryMethod(option.value)}
                      className="h-4 w-4 accent-brand-600"
                    />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-900">{option.title}</p>
                      <p className="text-xs text-slate-500">{option.desc}</p>
                    </div>
                    <span className="text-sm font-bold text-slate-900 tabular-nums">{option.cost}</span>
                  </label>
                ))}
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-4">
                <h3 className="font-display text-base font-bold text-slate-900">Review Order</h3>
                <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                  <p className="font-semibold text-slate-900">{name}</p>
                  <p className="mt-0.5">
                    {address}, {city}, {stateName} — <span className="font-mono">{pincode}</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Phone: {phone}
                    {email ? ` · ${email}` : ''}
                  </p>
                </div>

                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {lines.map(({ line, product }) => (
                    <div key={product.id} className="flex items-center gap-3 p-3">
                      <ProductArtwork
                        artworkKey={product.artworkKey}
                        imageUrl={product.imageUrl}
                        alt={product.name}
                        className="h-12 w-12 shrink-0 rounded-lg p-1"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{product.name}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          Qty {line.qty} × {formatInr(product.price)}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatInr(product.price * line.qty)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={couponDraft}
                      onChange={(e) => setCouponDraft(e.target.value)}
                      placeholder="Have a promo code? (WELCOME10, SAVE200)"
                      className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 font-mono text-xs uppercase outline-none focus:border-brand-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleApplyCoupon()}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Apply
                  </button>
                </div>
                {couponNote ? (
                  <p className={`text-xs ${appliedCoupon ? 'text-emerald-700' : 'text-red-600'}`}>{couponNote}</p>
                ) : null}
              </div>
            ) : null}

            {step === 4 ? (
              <div className="space-y-3">
                <h3 className="font-display text-base font-bold text-slate-900">Select Payment Method</h3>
                {[
                  {
                    value: 'upi' as const,
                    title: 'UPI (GPay / PhonePe / Paytm)',
                    desc: 'Instant verification · zero convenience fee',
                  },
                  {
                    value: 'card' as const,
                    title: 'Credit / Debit Card',
                    desc: 'Visa, Mastercard, RuPay supported',
                  },
                  {
                    value: 'razorpay' as const,
                    title: 'Razorpay Checkout',
                    desc: 'Net banking, wallets & EMI options',
                  },
                  {
                    value: 'cod' as const,
                    title: 'Cash on Delivery (COD)',
                    desc: 'Pay cash or UPI at your doorstep',
                  },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                      paymentMethod === opt.value
                        ? 'border-brand-600 bg-brand-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={opt.value}
                      checked={paymentMethod === opt.value}
                      onChange={() => setPaymentMethod(opt.value)}
                      className="h-4 w-4 accent-brand-600"
                    />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-900">{opt.title}</p>
                      <p className="text-xs text-slate-500">{opt.desc}</p>
                    </div>
                  </label>
                ))}
                <div className="flex items-start gap-2 rounded-lg bg-slate-100 p-3 text-xs text-slate-600">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span>
                    No real money is charged in this preview. Submitting places and saves the real order in the backend database and updates product inventory.
                  </span>
                </div>
              </div>
            ) : null}

            {step === 5 && confirmedOrder ? (
              <div className="py-6 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Check className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-display text-2xl font-bold text-slate-900">Order Confirmed</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Order <span className="font-mono font-bold text-slate-900">{confirmedOrder.orderCode}</span> has been saved and stock reserved.
                </p>
                <div className="mt-4 inline-block rounded-xl bg-slate-50 px-6 py-3 tabular-nums">
                  <p className="text-xs font-medium text-slate-500">
                    {confirmedOrder.paymentMethod === 'cod' ? 'Amount Due on Delivery' : 'Payment Recorded'}
                  </p>
                  <p className="mt-0.5 font-display text-2xl font-bold text-emerald-700">
                    {formatInr(confirmedOrder.total)}
                  </p>
                </div>
                <p className="mt-4 text-xs text-slate-500">
                  Delivering to {confirmedOrder.city}, {confirmedOrder.state} ({confirmedOrder.pincode})
                </p>
              </div>
            ) : null}
          </div>

          <aside className="border-t border-slate-200 bg-slate-50 p-6 md:border-t-0 md:border-l">
            <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Order Summary</h4>
            <div className="mt-3 max-h-40 space-y-2 overflow-y-auto text-xs text-slate-600">
              {(confirmedOrder
                ? confirmedOrder.items.map((it) => ({ key: it.productId, name: it.name, qty: it.qty, price: it.price }))
                : lines.map(({ line, product }) => ({ key: product.id, name: product.name, qty: line.qty, price: product.price }))
              ).map((row) => (
                <div key={row.key} className="flex justify-between gap-2">
                  <span className="truncate">
                    {row.qty}× {row.name}
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">{formatInr(row.price * row.qty)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatInr(displaySubtotal)}</span>
              </div>
              {displayDiscount > 0 ? (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span>-{formatInr(displayDiscount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-slate-600">
                <span>Delivery</span>
                <span>{displayShipping === 0 ? <strong className="text-emerald-700">FREE</strong> : formatInr(displayShipping)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-display text-base font-bold text-slate-900">
                <span>Total</span>
                <span>{formatInr(displayTotal)}</span>
              </div>
            </div>
          </aside>
        </div>

        <div className="flex items-center gap-3 border-t border-slate-200 bg-white px-6 py-4">
          {step < 5 ? (
            <button
              type="button"
              disabled={step === 1 || submitting}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
          ) : null}
          <button
            type="button"
            disabled={submitting}
            onClick={handleNext}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {submitting
              ? 'Placing order...'
              : step === 4
                ? isCod
                  ? `Place Order (COD) · ${formatInr(totals.total)}`
                  : `Pay ${formatInr(totals.total)}`
                : step === 5
                  ? 'Track This Order'
                  : 'Continue'}
            {step < 4 && !submitting ? <ChevronRight className="h-4 w-4" /> : null}
          </button>
        </div>
      </div>
    </div>
  );
}
