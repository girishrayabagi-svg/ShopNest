import { Heart, ShoppingBag, Star } from 'lucide-react';
import { discountPercent, formatInr, type Product } from '../../shared/store';
import { ProductArtwork } from './ProductArtwork';

interface ProductCardProps {
  product: Product;
  wished: boolean;
  inCartQty: number;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
}

export function ProductCard({
  product,
  wished,
  inCartQty,
  onQuickView,
  onAddToCart,
  onToggleWishlist,
}: ProductCardProps) {
  const discount = discountPercent(product.was, product.price);
  const outOfStock = product.stock <= 0;
  const lowStock = product.stock > 0 && product.stock <= 5;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden">
        <button
          type="button"
          onClick={() => onQuickView(product)}
          className="block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
          aria-label={`View details for ${product.name}`}
        >
          <ProductArtwork
            artworkKey={product.artworkKey}
            imageUrl={product.imageUrl}
            alt={product.name}
            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        {discount > 0 ? (
          <span className="pointer-events-none absolute top-3 left-3 text-xs font-semibold text-accent-700">
            Save {discount}%
          </span>
        ) : lowStock ? (
          <span className="pointer-events-none absolute top-3 left-3 text-xs font-semibold text-amber-800">
            {product.stock} left
          </span>
        ) : outOfStock ? (
          <span className="pointer-events-none absolute top-3 left-3 text-xs font-semibold text-slate-600">
            Out of stock
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => onToggleWishlist(product)}
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={wished}
          className={`absolute top-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
            wished ? 'text-rose-600' : 'text-slate-500 hover:text-rose-600'
          }`}
        >
          <Heart className="h-4 w-4" fill={wished ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="truncate font-medium tracking-wide uppercase">{product.brand}</span>
          <span className="flex shrink-0 items-center gap-1 tabular-nums">
            <Star className="h-3.5 w-3.5 text-amber-500" fill="currentColor" />
            {product.rating.toFixed(1)}
            <span className="text-slate-400">({product.reviews})</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => onQuickView(product)}
          className="mt-1.5 line-clamp-2 text-left text-[15px] leading-snug font-semibold text-slate-900 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:underline"
        >
          {product.name}
        </button>

        <div className="mt-2.5 flex items-baseline gap-2 tabular-nums">
          <span className="font-display text-lg font-bold text-slate-900">{formatInr(product.price)}</span>
          {product.was && product.was > product.price ? (
            <span className="text-xs text-slate-400 line-through">{formatInr(product.was)}</span>
          ) : null}
        </div>

        <div className="mt-auto pt-4">
          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(product)}
            className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 ${
              outOfStock
                ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                : 'bg-brand-600 text-white hover:bg-brand-700 active:scale-[0.99]'
            }`}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            {outOfStock
              ? 'Out of Stock'
              : inCartQty > 0
                ? `Add Another (${inCartQty} in bag)`
                : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  );
}
