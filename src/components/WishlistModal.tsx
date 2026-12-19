import { useEffect } from 'react';
import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatInr, type Product } from '../../shared/store';
import { ProductArtwork } from './ProductArtwork';

interface WishlistModalProps {
  open: boolean;
  products: Product[];
  wishlist: string[];
  onClose: () => void;
  onRemove: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onQuickView: (product: Product) => void;
}

export function WishlistModal({
  open,
  products,
  wishlist,
  onClose,
  onRemove,
  onAddToCart,
  onQuickView,
}: WishlistModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const savedProducts = wishlist
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div
      className="fixed inset-0 z-[72] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wishlist-modal-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-rose-600" fill="currentColor" />
            <h2 id="wishlist-modal-title" className="font-display text-lg font-bold text-slate-900">
              Saved Wishlist ({savedProducts.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {savedProducts.length === 0 ? (
            <div className="py-12 text-center">
              <Heart className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 font-display text-base font-semibold text-slate-900">No saved items yet</p>
              <p className="mt-1 text-sm text-slate-500">Tap the heart icon on any product to save it for later.</p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
              >
                Explore Products
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {savedProducts.map((product) => (
                <div key={product.id} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onQuickView(product);
                    }}
                    className="shrink-0"
                  >
                    <ProductArtwork
                      artworkKey={product.artworkKey}
                      imageUrl={product.imageUrl}
                      alt={product.name}
                      className="h-16 w-16 rounded-lg p-1.5"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-slate-400 uppercase">{product.brand}</p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onQuickView(product);
                      }}
                      className="truncate text-left text-sm font-semibold text-slate-900 hover:text-brand-700"
                    >
                      {product.name}
                    </button>
                    <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">{formatInr(product.price)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => onAddToCart(product)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:bg-slate-200 disabled:text-slate-400"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(product)}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
