import { useEffect, useState } from 'react';
import { Check, Heart, Minus, Plus, ShoppingBag, Star, X } from 'lucide-react';
import { discountPercent, formatInr, type Product, type ProductReview } from '../../shared/store';
import { api } from '../lib/api';
import { ProductArtwork } from './ProductArtwork';

interface QuickViewModalProps {
  product: Product | null;
  wished: boolean;
  userName?: string;
  userToken?: string | null;
  onClose: () => void;
  onAddToCart: (product: Product, qty: number) => void;
  onBuyNow: (product: Product, qty: number) => void;
  onToggleWishlist: (product: Product) => void;
  onProductUpdated: (product: Product) => void;
  onToast: (kind: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function QuickViewModal({
  product,
  wished,
  userName,
  userToken,
  onClose,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onProductUpdated,
  onToast,
}: QuickViewModalProps) {
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [tab, setTab] = useState<'details' | 'reviews'>('details');
  const [author, setAuthor] = useState(userName || '');
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!product) return;
    setQty(1);
    setTab('details');
    setAuthor(userName || '');
    setTitle('');
    setComment('');
    setRating(5);
    let cancelled = false;
    setLoadingReviews(true);
    api
      .getProductDetail(product.id)
      .then((res) => {
        if (!cancelled) {
          setReviews(res.reviews);
          onProductUpdated(res.product);
        }
      })
      .catch(() => {
        if (!cancelled) setReviews([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, userName]);

  useEffect(() => {
    if (!product) return;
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
  }, [product, onClose]);

  if (!product) return null;

  const discount = discountPercent(product.was, product.price);
  const outOfStock = product.stock <= 0;

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setSubmitting(true);
    try {
      const res = await api.submitReview(
        product.id,
        { author, rating, title, comment },
        userToken,
      );
      setReviews((prev) => [res.review, ...prev]);
      onProductUpdated(res.product);
      setTitle('');
      setComment('');
      onToast('success', 'Review published', 'Thank you for sharing your feedback.');
    } catch (err) {
      onToast('error', 'Could not post review', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="relative grid max-h-[92vh] w-full max-w-4xl grid-cols-1 overflow-y-auto rounded-2xl bg-white shadow-2xl md:grid-cols-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-sm transition hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col bg-slate-50">
          <ProductArtwork
            artworkKey={product.artworkKey}
            imageUrl={product.imageUrl}
            alt={product.name}
            className="aspect-square w-full md:h-full md:min-h-[420px]"
          />
        </div>

        <div className="flex flex-col p-6 md:p-7">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold tracking-wide text-brand-700 uppercase">{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{product.category}</span>
          </div>

          <h2 id="product-modal-title" className="mt-2 font-display text-2xl font-bold text-slate-900">
            {product.name}
          </h2>

          <div className="mt-2 flex items-center gap-2 text-sm text-slate-600 tabular-nums">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
              <Star className="h-4 w-4 text-amber-500" fill="currentColor" />
              {product.rating.toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setTab('reviews')}
              className="underline decoration-slate-300 underline-offset-2 hover:text-brand-700"
            >
              {product.reviews} {product.reviews === 1 ? 'review' : 'reviews'}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-3 tabular-nums">
            <span className="font-display text-3xl font-bold text-slate-900">{formatInr(product.price)}</span>
            {product.was && product.was > product.price ? (
              <>
                <span className="text-base text-slate-400 line-through">{formatInr(product.was)}</span>
                <span className="text-sm font-semibold text-accent-600">{discount}% off MRP</span>
              </>
            ) : null}
          </div>

          <p className="mt-2 text-sm font-medium">
            {outOfStock ? (
              <span className="text-red-600">Out of stock</span>
            ) : product.stock <= 5 ? (
              <span className="text-amber-700">Only {product.stock} left in stock</span>
            ) : (
              <span className="text-emerald-700">In stock ({product.stock} available)</span>
            )}
          </p>

          <div className="mt-5 flex gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab('details')}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                tab === 'details' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Details & Specs
            </button>
            <button
              type="button"
              onClick={() => setTab('reviews')}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                tab === 'reviews' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Reviews ({reviews.length})
            </button>
          </div>

          {tab === 'details' ? (
            <div className="mt-4 flex-1">
              <p className="text-sm leading-relaxed text-slate-600">{product.description}</p>
              <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                {product.specs.map((spec) => (
                  <li key={spec} className="flex items-center gap-2 text-sm text-slate-700">
                    <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-slate-500">
                Free standard delivery over ₹499 · 7-day easy returns · Cash on Delivery available
              </p>

              <div className="mt-6 flex items-center gap-3">
                <div className="flex items-center rounded-lg border border-slate-200 bg-white">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    disabled={qty <= 1 || outOfStock}
                    className="flex h-10 w-10 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                    disabled={qty >= product.stock || outOfStock}
                    className="flex h-10 w-10 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product)}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-4 text-sm font-medium transition ${
                    wished
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Heart className="h-4 w-4" fill={wished ? 'currentColor' : 'none'} />
                  {wished ? 'Saved' : 'Save'}
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    onAddToCart(product, qty);
                    onClose();
                  }}
                  className="flex items-center justify-center gap-2 rounded-lg border border-brand-600 bg-white px-4 py-3 text-sm font-semibold text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Add to Cart
                </button>
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => onBuyNow(product, qty)}
                  className="rounded-lg bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  Buy Now
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-1 flex-col gap-5">
              <div className="max-h-48 space-y-3 overflow-y-auto pr-1">
                {loadingReviews ? (
                  <p className="text-sm text-slate-500">Loading reviews...</p>
                ) : reviews.length === 0 ? (
                  <p className="text-sm text-slate-500">No reviews yet. Be the first to review this product.</p>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="border-b border-slate-100 pb-3 last:border-b-0">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-900">{rev.author}</span>
                        <span>{new Date(rev.createdAt).toLocaleDateString('en-IN')}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="flex items-center gap-0.5 text-amber-500" aria-label={`${rev.rating} out of 5 stars`}>
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} className="h-3.5 w-3.5" fill={i < rev.rating ? 'currentColor' : 'none'} />
                          ))}
                        </span>
                        <span className="text-xs font-semibold text-slate-800">{rev.title}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{rev.comment}</p>
                      {rev.verifiedPurchase ? (
                        <p className="mt-1 text-[11px] font-medium text-emerald-700">Verified ShopNest purchase</p>
                      ) : null}
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleReviewSubmit} className="space-y-2.5 border-t border-slate-200 pt-4">
                <p className="text-sm font-semibold text-slate-900">Write a review</p>
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Select rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className={`p-0.5 ${star <= rating ? 'text-amber-500' : 'text-slate-300'}`}
                    >
                      <Star className="h-5 w-5" fill="currentColor" />
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Your name"
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Review headline"
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share what you liked about quality, fit, or delivery..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {submitting ? 'Publishing...' : 'Submit Review'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
