import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Copy,
  Heart,
  Menu,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User,
  X,
} from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD,
  formatInr,
  type Coupon,
  type Order,
  type Product,
  type UserProfile,
} from '../shared/store';
import { AccountView } from './components/AccountView';
import { AdminView } from './components/AdminView';
import { CartDrawer, type CartEntry } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { ProductArtwork } from './components/ProductArtwork';
import { ProductCard } from './components/ProductCard';
import { QuickViewModal } from './components/QuickViewModal';
import { SupportView } from './components/SupportView';
import { ToastStack, type ToastItem } from './components/ToastStack';
import { TrackOrderView } from './components/TrackOrderView';
import { WishlistModal } from './components/WishlistModal';
import { api } from './lib/api';

type PageView = 'store' | 'track' | 'account' | 'support' | 'admin';

const FILTER_CATEGORIES = [
  'All',
  'Electronics',
  'Mobiles',
  'Fashion',
  "Men's Clothing",
  "Women's Clothing",
  'Home & Kitchen',
  'Beauty',
  'Grocery',
  'Sports',
  'Accessories',
];

function loadGuestArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<PageView>('store');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Full catalog + filtered catalog from backend
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);

  // Filter controls
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeCollection, setActiveCollection] = useState<'all' | 'deals' | 'best' | 'new'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'rating' | 'discount'>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);

  // Guest-persisted shopping cart & wishlist (no auth tokens in localStorage)
  const [cart, setCart] = useState<CartEntry[]>(() => {
    const loaded = loadGuestArray<{ productId?: string; id?: string; qty?: number }>('shopnest_cart_v2');
    return loaded
      .map((entry) => ({
        productId: String(entry.productId || entry.id || ''),
        qty: Math.max(1, Math.floor(Number(entry.qty || 1))),
      }))
      .filter((entry) => Boolean(entry.productId));
  });
  const [wishlist, setWishlist] = useState<string[]>(() => loadGuestArray<string>('shopnest_wishlist_v2'));
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);

  // Auth tokens kept strictly in React memory (never localStorage)
  const [userToken, setUserToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  // Drawers & modals
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  // Cross-view handoff for Track Order & Support
  const [trackPrefill, setTrackPrefill] = useState<{ code: string; phone: string }>({ code: '', phone: '' });
  const [supportTab, setSupportTab] = useState<'contact' | 'shipping' | 'returns' | 'about'>('contact');

  // Newsletter state
  const [newsEmail, setNewsEmail] = useState('');
  const [newsBusy, setNewsBusy] = useState(false);
  const [newsNote, setNewsNote] = useState<string | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(1);
  const catalogRef = useRef<HTMLElement | null>(null);

  const pushToast = useCallback((kind: ToastItem['kind'], title: string, message?: string) => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev.slice(-3), { id, kind, title, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  // Persist guest cart & wishlist
  useEffect(() => {
    try {
      localStorage.setItem('shopnest_cart_v2', JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('shopnest_wishlist_v2', JSON.stringify(wishlist));
    } catch {
      // ignore storage quota errors
    }
  }, [wishlist]);

  // Initial load of all products + public coupons
  const refreshAllProducts = useCallback(async () => {
    try {
      const [prodRes, coupRes] = await Promise.all([api.getProducts(), api.getCoupons()]);
      setAllProducts(prodRes.products);
      setCoupons(coupRes.coupons);
      setCatalogError(null);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to reach ShopNest backend.');
    }
  }, []);

  useEffect(() => {
    void refreshAllProducts();
  }, [refreshAllProducts]);

  // Filtered catalog fetch driven by backend /api/products
  const refreshFilteredCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const res = await api.getProducts({
        q: searchQuery.trim() || undefined,
        category: activeCategory === 'All' ? undefined : activeCategory,
        collection: activeCollection,
        sort: sortBy,
        inStock: inStockOnly || undefined,
      });
      setCatalogProducts(res.products);
      setCatalogError(null);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoadingCatalog(false);
    }
  }, [searchQuery, activeCategory, activeCollection, sortBy, inStockOnly]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshFilteredCatalog();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [refreshFilteredCatalog]);

  const handleProductUpdated = useCallback((updated: Product) => {
    setAllProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setCatalogProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setQuickViewProduct((prev) => (prev && prev.id === updated.id ? updated : prev));
  }, []);

  const handleAddToCart = useCallback(
    (product: Product, qty = 1) => {
      if (product.stock <= 0) {
        pushToast('error', 'Out of stock', product.name);
        return;
      }
      setCart((prev) => {
        const existing = prev.find((line) => line.productId === product.id);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.qty + qty);
          if (existing.qty >= product.stock) {
            pushToast('error', 'Stock limit reached', `Only ${product.stock} available.`);
            return prev;
          }
          pushToast('success', 'Cart updated', `${product.name} (${nextQty})`);
          return prev.map((line) => (line.productId === product.id ? { ...line, qty: nextQty } : line));
        }
        pushToast('success', 'Added to cart', product.name);
        return [...prev, { productId: product.id, qty: Math.min(qty, product.stock) }];
      });
    },
    [pushToast],
  );

  const handleBuyNow = useCallback(
    (product: Product, qty = 1) => {
      handleAddToCart(product, qty);
      setQuickViewProduct(null);
      setCartOpen(false);
      setCheckoutOpen(true);
    },
    [handleAddToCart],
  );

  const handleChangeCartQty = useCallback(
    (productId: string, delta: number) => {
      const product = allProducts.find((p) => p.id === productId);
      setCart((prev) => {
        const existing = prev.find((line) => line.productId === productId);
        if (!existing) return prev;
        const nextQty = existing.qty + delta;
        if (nextQty <= 0) {
          return prev.filter((line) => line.productId !== productId);
        }
        if (product && nextQty > product.stock) {
          pushToast('error', 'Stock limit', `Only ${product.stock} unit(s) available.`);
          return prev;
        }
        return prev.map((line) => (line.productId === productId ? { ...line, qty: nextQty } : line));
      });
    },
    [allProducts, pushToast],
  );

  const handleRemoveFromCart = useCallback(
    (productId: string) => {
      setCart((prev) => prev.filter((line) => line.productId !== productId));
      pushToast('info', 'Item removed from cart');
    },
    [pushToast],
  );

  const handleToggleWishlist = useCallback(
    (product: Product) => {
      setWishlist((prev) => {
        const exists = prev.includes(product.id);
        const next = exists ? prev.filter((id) => id !== product.id) : [...prev, product.id];
        pushToast(exists ? 'info' : 'success', exists ? 'Removed from wishlist' : 'Saved to wishlist', product.name);
        if (userToken) {
          void api.syncWishlist(next, userToken).catch(() => {});
        }
        return next;
      });
    },
    [pushToast, userToken],
  );

  const handleOrderPlaced = useCallback(
    (_order: Order) => {
      setCart([]);
      setAppliedCoupon(null);
      void refreshAllProducts();
      void refreshFilteredCatalog();
    },
    [refreshAllProducts, refreshFilteredCatalog],
  );

  const navigateStoreCollection = useCallback(
    (collection: 'all' | 'deals' | 'best' | 'new', category = 'All') => {
      setView('store');
      setActiveCollection(collection);
      setActiveCategory(category);
      setMobileMenuOpen(false);
      window.setTimeout(() => {
        catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    },
    [],
  );

  const handleOpenTrackOrder = useCallback((code = '', phone = '') => {
    setTrackPrefill({ code, phone });
    setView('track');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenSupport = useCallback((tab: 'contact' | 'shipping' | 'returns' | 'about' = 'contact') => {
    setSupportTab(tab);
    setView('support');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCopyCoupon = useCallback(
    (code: string) => {
      if (navigator.clipboard) {
        navigator.clipboard
          .writeText(code)
          .then(() => pushToast('success', 'Coupon copied', `Use ${code} in your cart or checkout.`))
          .catch(() => pushToast('info', 'Coupon code', `Use ${code} at checkout.`));
      } else {
        pushToast('info', 'Coupon code', `Use ${code} at checkout.`);
      }
    },
    [pushToast],
  );

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsBusy(true);
    setNewsNote(null);
    try {
      const res = await api.subscribeNewsletter(newsEmail);
      setNewsNote(res.message);
      setNewsEmail('');
      pushToast('success', res.alreadySubscribed ? 'Already subscribed' : 'Subscribed!', res.message);
    } catch (err) {
      pushToast('error', 'Subscription failed', err instanceof Error ? err.message : 'Enter a valid email.');
    } finally {
      setNewsBusy(false);
    }
  };

  const handleAuthSuccess = useCallback((token: string, nextUser: UserProfile) => {
    setUserToken(token);
    setUser(nextUser);
    if (nextUser.wishlist.length > 0) {
      setWishlist((prev) => Array.from(new Set([...prev, ...nextUser.wishlist])));
    }
  }, []);

  const handleCustomerLogout = useCallback(async () => {
    if (userToken) {
      try {
        await api.logout(userToken);
      } catch {
        // ignore logout network errors
      }
    }
    setUserToken(null);
    setUser(null);
    pushToast('info', 'Signed out');
  }, [userToken, pushToast]);

  const totalCartItems = cart.reduce((sum, line) => sum + line.qty, 0);
  const featuredHeroPrimary = allProducts.find((p) => p.id === 'p1') || allProducts[0];
  const featuredHeroSecondary = allProducts.find((p) => p.id === 'p2') || allProducts[1];
  const featuredHeroTertiary = allProducts.find((p) => p.id === 'p6') || allProducts[5];

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f7fa] text-slate-900">
      {/* Top Bar Contract: 3 clean zones, compact single-row height */}
      <header className="sticky top-0 z-50 border-b border-brand-800/40 bg-brand-900 text-white shadow-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setView('store');
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            ShopNest
          </button>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 text-sm font-medium text-blue-100 md:flex">
            <button
              type="button"
              onClick={() => navigateStoreCollection('all', 'All')}
              className={`whitespace-nowrap shrink-0 transition hover:text-white ${
                view === 'store' && activeCollection === 'all' ? 'text-white underline decoration-accent-400 decoration-2 underline-offset-8' : ''
              }`}
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => navigateStoreCollection('deals', 'All')}
              className={`whitespace-nowrap shrink-0 transition hover:text-white ${
                view === 'store' && activeCollection === 'deals' ? 'text-white underline decoration-accent-400 decoration-2 underline-offset-8' : ''
              }`}
            >
              Deals
            </button>
            <button
              type="button"
              onClick={() => handleOpenTrackOrder()}
              className={`whitespace-nowrap shrink-0 transition hover:text-white ${
                view === 'track' ? 'text-white underline decoration-accent-400 decoration-2 underline-offset-8' : ''
              }`}
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => handleOpenSupport('contact')}
              className={`whitespace-nowrap shrink-0 transition hover:text-white ${
                view === 'support' ? 'text-white underline decoration-accent-400 decoration-2 underline-offset-8' : ''
              }`}
            >
              Support
            </button>
            <button
              type="button"
              onClick={() => {
                setView('admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`whitespace-nowrap shrink-0 transition hover:text-white ${
                view === 'admin' ? 'text-white underline decoration-accent-400 decoration-2 underline-offset-8' : ''
              }`}
            >
              Admin
            </button>
          </nav>

          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            <button
              type="button"
              onClick={() => setWishlistOpen(true)}
              aria-label={`Wishlist (${wishlist.length} items)`}
              className="relative flex h-10 w-10 items-center justify-center rounded-lg text-blue-100 transition hover:bg-white/10 hover:text-white"
            >
              <Heart className="h-5 w-5" />
              {wishlist.length > 0 ? (
                <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-brand-900 tabular-nums">
                  {wishlist.length}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => {
                setView('account');
                setMobileMenuOpen(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label={user ? `Account (${user.name})` : 'Sign in or create account'}
              className="hidden h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-blue-100 whitespace-nowrap transition hover:bg-white/10 hover:text-white sm:flex"
            >
              <User className="h-4 w-4" />
              <span>{user ? user.name.split(' ')[0] : 'Account'}</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Shopping cart (${totalCartItems} items)`}
              className="flex h-10 items-center gap-2 rounded-lg bg-accent-500 px-3.5 text-sm font-semibold text-white whitespace-nowrap shadow-sm transition hover:bg-accent-600"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Cart</span>
              <span className="rounded bg-white/20 px-1.5 py-0.5 text-xs font-bold tabular-nums">{totalCartItems}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-blue-100 hover:bg-white/10 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-brand-800 bg-brand-950 px-4 py-3 text-sm font-medium text-blue-100 md:hidden"
          >
            <div className="flex flex-col gap-1">
              <button type="button" onClick={() => navigateStoreCollection('all', 'All')} className="rounded-lg px-3 py-2 text-left hover:bg-white/10">
                Shop Catalog
              </button>
              <button type="button" onClick={() => navigateStoreCollection('deals', 'All')} className="rounded-lg px-3 py-2 text-left hover:bg-white/10">
                Deals
              </button>
              <button type="button" onClick={() => handleOpenTrackOrder()} className="rounded-lg px-3 py-2 text-left hover:bg-white/10">
                Track Order
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('account');
                  setMobileMenuOpen(false);
                }}
                className="rounded-lg px-3 py-2 text-left hover:bg-white/10"
              >
                {user ? `Account (${user.name})` : 'Account'}
              </button>
              <button type="button" onClick={() => handleOpenSupport('contact')} className="rounded-lg px-3 py-2 text-left hover:bg-white/10">
                Support & Policies
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('admin');
                  setMobileMenuOpen(false);
                }}
                className="rounded-lg px-3 py-2 text-left hover:bg-white/10"
              >
                Admin Console
              </button>
            </div>
          </nav>
        ) : null}
      </header>

      <main className="flex-1">
        {view === 'store' ? (
          <>
            {/* Hero Section */}
            <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
              <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[1.15fr_0.85fr]">
                <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950 p-7 text-white shadow-sm sm:p-10">
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-amber-300 uppercase">
                      Free standard delivery on orders over {formatInr(FREE_SHIPPING_THRESHOLD)}
                    </p>
                    <h1 className="mt-3 max-w-xl font-display text-3xl leading-[1.1] font-extrabold tracking-tight text-balance sm:text-5xl">
                      Everyday tech, fashion, and home essentials delivered across India.
                    </h1>
                    <p className="mt-4 max-w-lg text-sm leading-relaxed text-blue-100 sm:text-base">
                      Browse verified inventory with real-time stock, instant coupon validation, Cash on Delivery, and live order tracking.
                    </p>
                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => navigateStoreCollection('deals', 'All')}
                        className="inline-flex items-center gap-2 rounded-lg bg-accent-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-accent-600"
                      >
                        Shop Today&apos;s Deals
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenTrackOrder('SN10004281', '9876543210')}
                        className="rounded-lg border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
                      >
                        Try Order Tracking
                      </button>
                    </div>
                  </div>

                  {coupons.length > 0 ? (
                    <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-white/15 pt-5 text-xs text-blue-100">
                      <span className="font-semibold text-white">Promo codes:</span>
                      {coupons.slice(0, 3).map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => handleCopyCoupon(c.code)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-2.5 py-1 font-mono font-semibold text-white transition hover:bg-white/20"
                        >
                          {c.code}
                          <Copy className="h-3 w-3 opacity-80" />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* Right Featured Product Mosaic */}
                <div className="grid grid-cols-2 gap-4">
                  {featuredHeroPrimary ? (
                    <button
                      type="button"
                      onClick={() => setQuickViewProduct(featuredHeroPrimary)}
                      className="group col-span-2 flex items-center gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand-200 hover:shadow-md"
                    >
                      <ProductArtwork
                        artworkKey={featuredHeroPrimary.artworkKey}
                        imageUrl={featuredHeroPrimary.imageUrl}
                        alt={featuredHeroPrimary.name}
                        className="h-32 w-32 shrink-0 rounded-xl p-2 transition-transform duration-300 group-hover:scale-105 sm:h-36 sm:w-36"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold tracking-wide text-accent-600 uppercase">Flagship Deal</p>
                        <p className="mt-1 font-display text-lg font-bold text-slate-900">{featuredHeroPrimary.name}</p>
                        <p className="mt-1 text-xs text-slate-500">{featuredHeroPrimary.brand} · {featuredHeroPrimary.stock} in stock</p>
                        <p className="mt-2 font-display text-xl font-bold text-brand-700 tabular-nums">
                          {formatInr(featuredHeroPrimary.price)}
                        </p>
                      </div>
                    </button>
                  ) : null}

                  {[featuredHeroSecondary, featuredHeroTertiary].filter(Boolean).map((item) => {
                    const p = item!;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setQuickViewProduct(p)}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-brand-200 hover:shadow-md"
                      >
                        <ProductArtwork
                          artworkKey={p.artworkKey}
                          imageUrl={p.imageUrl}
                          alt={p.name}
                          className="aspect-[4/3] w-full rounded-xl p-2 transition-transform duration-300 group-hover:scale-105"
                        />
                        <p className="mt-3 line-clamp-2 text-sm leading-snug font-semibold text-slate-900">{p.name}</p>
                        <p className="mt-auto pt-1 font-display text-base font-bold text-slate-900 tabular-nums">
                          {formatInr(p.price)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Trust Strip */}
              <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  { icon: Truck, title: `Free Delivery ${formatInr(FREE_SHIPPING_THRESHOLD)}+`, sub: '3–5 day standard shipping' },
                  { icon: RotateCcw, title: '7-Day Easy Returns', sub: 'Fast pickup & refund' },
                  { icon: ShieldCheck, title: 'COD & Secure Checkout', sub: 'Server-verified pricing' },
                  { icon: Search, title: 'Live Order Tracking', sub: 'Real-time dispatch updates' },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3.5"
                  >
                    <item.icon className="h-5 w-5 shrink-0 text-brand-700" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{item.title}</p>
                      <p className="truncate text-xs text-slate-500">{item.sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Full Interactive Catalog */}
            <section ref={catalogRef} id="catalog" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-12 sm:px-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                    {activeCollection === 'deals'
                      ? "Today's Deals"
                      : activeCollection === 'best'
                        ? 'Best Sellers'
                        : activeCollection === 'new'
                          ? 'New Arrivals'
                          : 'All Products'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 tabular-nums">
                    Showing {catalogProducts.length} product{catalogProducts.length === 1 ? '' : 's'}
                    {activeCategory !== 'All' ? ` in ${activeCategory}` : ''}
                    {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
                  </p>
                </div>

                {/* Inline Collection Switcher */}
                <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
                  {[
                    { id: 'all' as const, label: 'All' },
                    { id: 'deals' as const, label: 'Deals' },
                    { id: 'best' as const, label: 'Best Sellers' },
                    { id: 'new' as const, label: 'New Arrivals' },
                  ].map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setActiveCollection(col.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                        activeCollection === col.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {col.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Search, Category & Sort Toolbar */}
              <div className="mt-5 space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_auto]">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search smartphones, earbuds, shirts, serum, brands..."
                      aria-label="Search products"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>

                  <select
                    aria-label="Sort products"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc' | 'rating' | 'discount')
                    }
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 pr-8 text-sm font-medium text-slate-700 outline-none focus:border-brand-500"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="rating">Top Rated</option>
                    <option value="discount">Highest Discount</option>
                  </select>

                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 whitespace-nowrap select-none">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => setInStockOnly(e.target.checked)}
                      className="h-4 w-4 accent-brand-600"
                    />
                    In stock only
                  </label>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {FILTER_CATEGORIES.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setActiveCategory(category)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                        activeCategory === category
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                      }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              {catalogError ? (
                <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
                  {catalogError}
                </div>
              ) : null}

              {loadingCatalog && catalogProducts.length === 0 ? (
                <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="h-80 animate-pulse rounded-xl bg-slate-200/70" />
                  ))}
                </div>
              ) : catalogProducts.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
                  <h3 className="font-display text-lg font-bold text-slate-900">No matching products found</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Try clearing your search term or switching to another category.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveCategory('All');
                      setActiveCollection('all');
                      setInStockOnly(false);
                    }}
                    className="mt-5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {catalogProducts.map((product) => {
                    const line = cart.find((item) => item.productId === product.id);
                    return (
                      <ProductCard
                        key={product.id}
                        product={product}
                        wished={wishlist.includes(product.id)}
                        inCartQty={line ? line.qty : 0}
                        onQuickView={setQuickViewProduct}
                        onAddToCart={(p) => handleAddToCart(p, 1)}
                        onToggleWishlist={handleToggleWishlist}
                      />
                    );
                  })}
                </div>
              )}
            </section>

            {/* Newsletter Band */}
            <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
              <div className="rounded-2xl bg-gradient-to-br from-brand-900 to-brand-950 px-6 py-12 text-center text-white sm:px-10">
                <h2 className="font-display text-2xl font-bold sm:text-3xl">Get fresh deals and new drops first</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-blue-100">
                  Subscribe for restock alerts, member coupon codes, and seasonal price drops.
                </p>
                <form onSubmit={handleNewsletterSubmit} className="mx-auto mt-6 flex max-w-md flex-col gap-2.5 sm:flex-row">
                  <input
                    type="email"
                    required
                    value={newsEmail}
                    onChange={(e) => setNewsEmail(e.target.value)}
                    placeholder="Enter your email address"
                    aria-label="Newsletter email address"
                    className="flex-1 rounded-lg bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-accent-400"
                  />
                  <button
                    type="submit"
                    disabled={newsBusy}
                    className="rounded-lg bg-accent-500 px-6 py-3 text-sm font-semibold text-white whitespace-nowrap transition hover:bg-accent-600 disabled:opacity-60"
                  >
                    {newsBusy ? 'Saving...' : 'Subscribe'}
                  </button>
                </form>
                {newsNote ? <p className="mt-3 text-xs font-medium text-amber-300">{newsNote}</p> : null}
              </div>
            </section>
          </>
        ) : null}

        {view === 'track' ? (
          <TrackOrderView
            initialCode={trackPrefill.code}
            initialPhone={trackPrefill.phone}
            userToken={userToken}
            onOrderCancelled={() => {
              void refreshAllProducts();
              void refreshFilteredCatalog();
            }}
            onToast={pushToast}
          />
        ) : null}

        {view === 'account' ? (
          <AccountView
            user={user}
            token={userToken}
            wishlistCount={wishlist.length}
            onAuthSuccess={handleAuthSuccess}
            onLogout={() => void handleCustomerLogout()}
            onTrackOrder={(code, phone) => handleOpenTrackOrder(code, phone)}
            onOpenWishlist={() => setWishlistOpen(true)}
            onToast={pushToast}
          />
        ) : null}

        {view === 'support' ? <SupportView defaultTab={supportTab} onToast={pushToast} /> : null}

        {view === 'admin' ? (
          <AdminView
            token={adminToken}
            onTokenChange={setAdminToken}
            onCatalogChanged={() => {
              void refreshAllProducts();
              void refreshFilteredCatalog();
            }}
            onToast={pushToast}
          />
        ) : null}
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-slate-800 bg-slate-950 text-slate-300">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-12 sm:px-6 lg:grid-cols-4">
          <div className="col-span-2 lg:col-span-1">
            <p className="font-display text-xl font-extrabold text-white">ShopNest</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-400">
              Quality products sourced from authorised suppliers and delivered across India with transparent pricing.
            </p>
            <p className="mt-4 text-xs text-slate-500">123 MG Road, Bengaluru 560001 · support@shopnest.in</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Shop</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>
                <button type="button" onClick={() => navigateStoreCollection('all', 'All')} className="hover:text-white">
                  All Products
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigateStoreCollection('deals', 'All')} className="hover:text-white">
                  Today&apos;s Deals
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigateStoreCollection('best', 'All')} className="hover:text-white">
                  Best Sellers
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigateStoreCollection('new', 'All')} className="hover:text-white">
                  New Arrivals
                </button>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Customer Service</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>
                <button type="button" onClick={() => setView('account')} className="hover:text-white">
                  My Account
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleOpenTrackOrder()} className="hover:text-white">
                  Track Order
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleOpenSupport('returns')} className="hover:text-white">
                  Returns & Refunds
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleOpenSupport('shipping')} className="hover:text-white">
                  Shipping Policy
                </button>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Store</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>
                <button type="button" onClick={() => handleOpenSupport('about')} className="hover:text-white">
                  About Us & Terms
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleOpenSupport('contact')} className="hover:text-white">
                  Contact Support
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setView('admin')} className="hover:text-white">
                  Admin Console
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800/80 py-5">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:px-6">
            <span>© 2026 ShopNest. All rights reserved.</span>
            <span>Payments: UPI · Visa · Mastercard · RuPay · COD</span>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <QuickViewModal
        product={quickViewProduct}
        wished={quickViewProduct ? wishlist.includes(quickViewProduct.id) : false}
        userName={user?.name}
        userToken={userToken}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        onToggleWishlist={handleToggleWishlist}
        onProductUpdated={handleProductUpdated}
        onToast={pushToast}
      />

      <WishlistModal
        open={wishlistOpen}
        products={allProducts}
        wishlist={wishlist}
        onClose={() => setWishlistOpen(false)}
        onRemove={handleToggleWishlist}
        onAddToCart={(product) => handleAddToCart(product, 1)}
        onQuickView={setQuickViewProduct}
      />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        products={allProducts}
        appliedCoupon={appliedCoupon}
        onApplyCoupon={setAppliedCoupon}
        onClose={() => setCartOpen(false)}
        onChangeQty={handleChangeCartQty}
        onRemove={handleRemoveFromCart}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
        onToast={pushToast}
      />

      <CheckoutModal
        open={checkoutOpen}
        cart={cart}
        products={allProducts}
        appliedCoupon={appliedCoupon}
        user={user}
        userToken={userToken}
        onApplyCoupon={setAppliedCoupon}
        onClose={() => setCheckoutOpen(false)}
        onOrderPlaced={handleOrderPlaced}
        onTrackOrder={(code, phone) => handleOpenTrackOrder(code, phone)}
        onToast={pushToast}
      />

      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((item) => item.id !== id))} />
    </div>
  );
}
