import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ShoppingCart,
  Search,
  ChevronDown,
  Menu,
  X,
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  ArrowRight,
  Truck,
  ShieldCheck,
  RotateCcw,
  Zap,
  CheckCircle2,
  AlertCircle,
  PackageSearch,
} from 'lucide-react';
import { playAddToCartSound, playErrorSound, playSelectSound } from './lib/sounds';
import { STORE_CONFIG, LOCAL_STORAGE_KEYS } from './config';
import {
  buildCategoryTree,
  fetchStoreFromSheet,
  formatBDT,
  getActiveAppsScriptUrl,
  getCachedStoreData,
  getDefaultStorePayload,
  groupInventoryIntoProducts,
} from './lib/sheets';
import {
  CartItem,
  HeroBanner,
  InventoryRow,
  OfferCard,
  OrderSubmission,
  Product,
  ProductVariant,
  PromoCode,
  StoreRemoteSettings,
} from './types/store';
import HeroBannerSlider from './components/HeroBannerSlider';
import OffersShowcase from './components/OffersShowcase';
import GarmentVisual from './components/GarmentVisual';
import ProductModal from './components/ProductModal';
import CartDrawer from './components/CartDrawer';
import SheetSetupModal from './components/SheetSetupModal';
import OfflineStatusPopup from './components/OfflineStatusPopup';
import PWAInstallButton from './components/PWAInstallButton';
import TrackOrderModal from './components/TrackOrderModal';
import { matchesProductSearch } from './lib/search';

type SortOption = 'featured' | 'price_asc' | 'price_desc';

export default function App() {
  const initialData = useMemo(() => getCachedStoreData() ?? getDefaultStorePayload(), []);

  const [inventoryRows, setInventoryRows] = useState<InventoryRow[]>(initialData.inventoryRows || []);
  const [banners, setBanners] = useState<HeroBanner[]>(initialData.banners);
  const [offers, setOffers] = useState<OfferCard[]>(initialData.offers || []);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>(initialData.promoCodes);
  const [remoteSettings, setRemoteSettings] = useState<StoreRemoteSettings | undefined>(initialData.settings);
  const [dataSource, setDataSource] = useState<'default' | 'sheet' | 'cache'>(initialData.source);

  const [bannerVisible, setBannerVisible] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedMobileCat, setExpandedMobileCat] = useState<string | null>(null);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const catDropdownRef = useRef<HTMLDivElement | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('All');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [viewAllMode, setViewAllMode] = useState(false);

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const savedScrollYRef = useRef<number>(0);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartInitialStep, setCartInitialStep] = useState<'bag' | 'checkout'>('bag');
  const [expressItems, setExpressItems] = useState<CartItem[] | null>(null);
  const [expressPromo, setExpressPromo] = useState<PromoCode | null>(null);
  const [bagBump, setBagBump] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEYS.cart);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEYS.promo);
      return raw ? (JSON.parse(raw) as PromoCode) : null;
    } catch {
      return null;
    }
  });

  // Always compute Products reactively from InventoryRows (enables instant live stock updates!)
  const products = useMemo(() => groupInventoryIntoProducts(inventoryRows), [inventoryRows]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEYS.cart, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      if (appliedPromo) {
        localStorage.setItem(LOCAL_STORAGE_KEYS.promo, JSON.stringify(appliedPromo));
      } else {
        localStorage.removeItem(LOCAL_STORAGE_KEYS.promo);
      }
    } catch {
      // ignore
    }
  }, [appliedPromo]);

  // Auto live sync from Google Sheet on load, tab focus/visibility, and every 60s while online
  useEffect(() => {
    const url = getActiveAppsScriptUrl();
    if (!url) return;
    let active = true;

    const syncSilently = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      fetchStoreFromSheet(url)
        .then((payload) => {
          if (!active) return;
          setInventoryRows(payload.inventoryRows);
          setBanners(payload.banners);
          setOffers(payload.offers || []);
          setPromoCodes(payload.promoCodes);
          setRemoteSettings(payload.settings);
          setDataSource(payload.source);
        })
        .catch(() => {
          // Keep cached/default data gracefully
        });
    };

    syncSilently();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') syncSilently();
    }, 60_000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') syncSilently();
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, []);

  // Silent background refresh triggered automatically when coming back online
  const handleReconnectSync = useCallback(() => {
    const url = getActiveAppsScriptUrl();
    if (!url) return;
    fetchStoreFromSheet(url)
      .then((payload) => {
        setInventoryRows(payload.inventoryRows);
        setBanners(payload.banners);
        setOffers(payload.offers || []);
        setPromoCodes(payload.promoCodes);
        setRemoteSettings(payload.settings);
        setDataSource(payload.source);
      })
      .catch(() => {
        // Keep cached data gracefully
      });
  }, []);

  // Private admin access to Sheet Setup modal (hidden from customers):
  // Open via ?admin=1, #admin, or Ctrl+Shift+S
  useEffect(() => {
    const checkAdminTrigger = () => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin') === '1' || window.location.hash === '#admin') {
        setSetupOpen(true);
      }
    };
    checkAdminTrigger();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setSetupOpen(true);
      }
    };
    window.addEventListener('hashchange', checkAdminTrigger);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', checkAdminTrigger);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Scroll-reveal choreography using IntersectionObserver
  useEffect(() => {
    const nodes = document.querySelectorAll('.pm-reveal');
    if (nodes.length === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [products.length]);

  // Close category dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (catDropdownRef.current && !catDropdownRef.current.contains(e.target as Node)) {
        setCatDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Support phone/browser Back button when viewing an inline product page
  useEffect(() => {
    const onPopState = () => {
      setActiveProduct((prev) => {
        if (!prev) return null;
        window.setTimeout(() => {
          window.scrollTo({ top: savedScrollYRef.current, behavior: 'auto' });
        }, 0);
        return null;
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openProductPage = useCallback((product: Product) => {
    setActiveProduct((current) => {
      if (!current) {
        savedScrollYRef.current = window.scrollY;
        try {
          window.history.pushState({ pmProductId: product.id }, '');
        } catch {
          // ignore
        }
      }
      return product;
    });
    window.setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 0);
  }, []);

  const closeProductPage = useCallback((scrollTarget?: 'restore' | 'top' | string) => {
    setActiveProduct(null);
    if (scrollTarget === 'top') {
      window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0);
    } else if (scrollTarget && scrollTarget !== 'restore') {
      window.setTimeout(() => {
        document.getElementById(scrollTarget)?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    } else {
      window.setTimeout(() => {
        window.scrollTo({ top: savedScrollYRef.current, behavior: 'auto' });
      }, 0);
    }
  }, []);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.random();
    setToast({ id, message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2800);
  };

  const handleSyncFromUrl = async (url: string) => {
    const payload = await fetchStoreFromSheet(url);
    setInventoryRows(payload.inventoryRows);
    setBanners(payload.banners);
    setOffers(payload.offers || []);
    setPromoCodes(payload.promoCodes);
    setRemoteSettings(payload.settings);
    setDataSource(payload.source);
    setSelectedCategory('All');
    setSelectedSubcategory('All');
    showToast(`Synced ${payload.products.length} products & ${payload.offers.length} offers`);
  };

  const handleResetDefault = () => {
    const def = getDefaultStorePayload();
    setInventoryRows(def.inventoryRows);
    setBanners(def.banners);
    setOffers(def.offers || []);
    setPromoCodes(def.promoCodes);
    setRemoteSettings(undefined);
    setDataSource('default');
    setSelectedCategory('All');
    setSelectedSubcategory('All');
  };

  const categoryTree = useMemo(() => buildCategoryTree(products), [products]);

  const activeCategoryNode = useMemo(
    () => categoryTree.find((c) => c.name === selectedCategory) || null,
    [categoryTree, selectedCategory]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim();
    const list = products.filter((p) => {
      if (!q && selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q && selectedSubcategory !== 'All' && p.subcategory !== selectedSubcategory) return false;
      if (inStockOnly && p.totalStock <= 0) return false;
      if (!q) return true;
      return matchesProductSearch(p, q);
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.minPrice - b.minPrice);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.minPrice - a.minPrice);
    return [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }, [products, selectedCategory, selectedSubcategory, inStockOnly, searchQuery, sortBy]);

  const addToCart = (product: Product, variant: ProductVariant, quantity = 1, silent = false) => {
    if (variant.stock <= 0) {
      playErrorSound();
      showToast('This size is currently out of stock', 'error');
      return false;
    }
    const key = variant.sku || `${product.id}__${variant.size}__${variant.color}`;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        const nextQty = Math.min(variant.stock, prev[idx].quantity + quantity);
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: nextQty, maxStock: variant.stock };
        return next;
      }
      return [
        ...prev,
        {
          key,
          sku: variant.sku,
          productId: product.id,
          name: product.name,
          category: product.category,
          price: variant.sellPrice,
          buyCost: variant.buyCost,
          size: variant.size,
          color: variant.color,
          colorHex: variant.colorHex,
          quantity: Math.min(variant.stock, quantity),
          maxStock: variant.stock,
          imageUrl: variant.imageUrl || product.defaultImageUrl,
          silhouette: product.silhouette,
        },
      ];
    });
    if (!silent) {
      playAddToCartSound();
      setBagBump(false);
      window.setTimeout(() => setBagBump(true), 10);
      window.setTimeout(() => setBagBump(false), 680);
      showToast(`Added ${product.name} (${variant.size}) to cart`);
    }
    return true;
  };

  const handleBuyNow = (product: Product, variant: ProductVariant, quantity = 1) => {
    if (variant.stock <= 0) {
      playErrorSound();
      showToast('This size is currently out of stock', 'error');
      return;
    }
    const key = variant.sku || `${product.id}__${variant.size}__${variant.color}`;
    const directItem: CartItem = {
      key,
      sku: variant.sku,
      productId: product.id,
      name: product.name,
      category: product.category,
      price: variant.sellPrice,
      buyCost: variant.buyCost,
      size: variant.size,
      color: variant.color,
      colorHex: variant.colorHex,
      quantity: Math.min(variant.stock, Math.max(1, quantity)),
      maxStock: variant.stock,
      imageUrl: variant.imageUrl || product.defaultImageUrl,
      silhouette: product.silhouette,
    };
    playSelectSound();
    setExpressItems([directItem]);
    setExpressPromo(null);
    setCartInitialStep('checkout');
    setCartOpen(true);
  };

  const handleOrderConfirmed = (order: OrderSubmission) => {
    // Deduct sold quantities locally right away so UI reflects live stock immediately
    setInventoryRows((prev) =>
      prev.map((row) => {
        const matched = order.items.find(
          (i) =>
            (i.sku && i.sku === row.sku) ||
            (i.name === row.productName && i.color === row.color && i.size === row.size)
        );
        if (!matched) return row;
        return { ...row, stock: Math.max(0, row.stock - matched.quantity) };
      })
    );
    if (!expressItems) {
      setCart([]);
    }
    showToast(`Order ${order.orderId} confirmed!`, 'success');
  };

  const updateCartQty = (key: string, delta: number) => {
    if (expressItems) {
      setExpressItems((prev) =>
        prev
          ? prev.map((item) => {
              if (item.key !== key) return item;
              const next = Math.max(1, Math.min(item.maxStock, item.quantity + delta));
              return { ...item, quantity: next };
            })
          : prev
      );
      return;
    }
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const next = Math.min(item.maxStock, item.quantity + delta);
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeCartItem = (key: string) => {
    if (expressItems) {
      setExpressItems(null);
      setCartOpen(false);
      return;
    }
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const bagCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const brandName = remoteSettings?.brandName || STORE_CONFIG.brandName;
  const whatsappDigits = remoteSettings?.whatsapp || STORE_CONFIG.whatsappDigits;
  const phoneDisplay = remoteSettings?.phoneDisplay || STORE_CONFIG.phoneDisplay;
  const contactAddress = remoteSettings?.address || STORE_CONFIG.address;
  const contactEmail = remoteSettings?.email || STORE_CONFIG.email;
  const announcementText =
    remoteSettings?.announcement !== undefined
      ? remoteSettings.announcement.trim()
      : STORE_CONFIG.announcement;
  const deliveryFees = {
    inside: remoteSettings?.insideBhairabFee ?? STORE_CONFIG.insideBhairabFee,
    outside: remoteSettings?.outsideBhairabFee ?? STORE_CONFIG.outsideBhairabFee,
    freeThreshold: remoteSettings?.freeShipThreshold ?? STORE_CONFIG.freeDeliveryThreshold,
  };

  const selectCategory = (cat: string, sub = 'All', scrollToShop = false) => {
    const wasProductOpen = Boolean(activeProduct);
    setActiveProduct(null);
    setSelectedCategory(cat);
    setSelectedSubcategory(sub);
    setViewAllMode(false);
    setCatDropdownOpen(false);
    setMobileMenuOpen(false);
    if (scrollToShop) {
      window.setTimeout(() => {
        document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
      }, wasProductOpen ? 60 : 0);
    }
  };

  const rawTicker =
    remoteSettings?.tickerItems !== undefined
      ? remoteSettings.tickerItems.trim()
      : STORE_CONFIG.tickerItems.trim();
  const marqueeItems = useMemo(() => {
    if (!rawTicker) return [];
    return rawTicker
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [rawTicker]);

  const aboutTitle =
    remoteSettings?.aboutTitle !== undefined
      ? remoteSettings.aboutTitle.trim()
      : STORE_CONFIG.aboutTitle;
  const aboutText =
    remoteSettings?.aboutText !== undefined
      ? remoteSettings.aboutText.trim()
      : STORE_CONFIG.aboutText;
  const footerText =
    remoteSettings?.footerText !== undefined
      ? remoteSettings.footerText.trim()
      : STORE_CONFIG.footerText;
  const copyrightText =
    remoteSettings?.copyrightText !== undefined
      ? remoteSettings.copyrightText.trim()
      : `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`;
  const facebookUrl = (remoteSettings?.facebookUrl ?? STORE_CONFIG.facebookUrl).trim();
  const instagramUrl = (remoteSettings?.instagramUrl ?? STORE_CONFIG.instagramUrl).trim();
  const tiktokUrl = (remoteSettings?.tiktokUrl ?? STORE_CONFIG.tiktokUrl).trim();
  const youtubeUrl = (remoteSettings?.youtubeUrl ?? STORE_CONFIG.youtubeUrl).trim();

  const socialLinks = [
    facebookUrl && {
      label: 'Facebook',
      href: facebookUrl,
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14A22.7 22.7 0 0 0 14.31 4c-2.46 0-4.14 1.5-4.14 4.26v2.34H7.38v3.2h2.79V22h3.33Z" />
        </svg>
      ),
    },
    instagramUrl && {
      label: 'Instagram',
      href: instagramUrl,
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
        </svg>
      ),
    },
    tiktokUrl && {
      label: 'TikTok',
      href: tiktokUrl,
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.59 2.59 0 0 1-2.59-2.59 2.59 2.59 0 0 1 3.36-2.47V9.66a5.65 5.65 0 0 0-.77-.05A5.68 5.68 0 0 0 4.18 15.3a5.68 5.68 0 0 0 5.68 5.68 5.68 5.68 0 0 0 5.68-5.68V9.01a7.34 7.34 0 0 0 4.28 1.37V7.3a4.28 4.28 0 0 1-3.22-1.48Z" />
        </svg>
      ),
    },
    youtubeUrl && {
      label: 'YouTube',
      href: youtubeUrl,
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M21.58 7.19a2.51 2.51 0 0 0-1.77-1.77C18.25 5 12 5 12 5s-6.25 0-7.81.42a2.51 2.51 0 0 0-1.77 1.77C2 8.75 2 12 2 12s0 3.25.42 4.81a2.51 2.51 0 0 0 1.77 1.77C5.75 19 12 19 12 19s6.25 0 7.81-.42a2.51 2.51 0 0 0 1.77-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81ZM10 15V9l5.2 3-5.2 3Z" />
        </svg>
      ),
    },
    {
      label: 'WhatsApp',
      href: `https://wa.me/${whatsappDigits}`,
      icon: <MessageCircle className="h-4 w-4" />,
    },
  ].filter(Boolean) as { label: string; href: string; icon: ReactNode }[];

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#141D2B]">
      {/* Slim Dismissible Announcement Bar (auto-hides if left empty in Sheet) */}
      {bannerVisible && announcementText && (
        <div className="relative bg-[#0E1520] px-9 py-2 text-center text-[11px] font-medium text-white/90 sm:text-xs">
          <span className="line-clamp-1">{announcementText}</span>
          <button
            type="button"
            onClick={() => setBannerVisible(false)}
            aria-label="Dismiss announcement"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-white/60 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#E5E9F0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-3.5 sm:gap-8 sm:px-6 lg:px-8">
          {/* Zone 1: Balanced Logo & Highlighted Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              if (activeProduct) {
                e.preventDefault();
                closeProductPage('top');
              }
            }}
            className="group flex items-center gap-2 font-display text-[20px] font-extrabold leading-none tracking-[-0.02em] text-[#141D2B] whitespace-nowrap shrink-0 sm:gap-2.5 sm:text-[23px]"
          >
            <img
              src={STORE_CONFIG.logoPath}
              alt={`${brandName} logo`}
              className="pm-logo-pulse h-8 w-8 rounded-lg object-cover transition-transform duration-300 group-hover:scale-105 sm:h-9 sm:w-9"
            />
            {brandName.toLowerCase() === 'priyoman' ? (
              <span className="leading-none">
                <span className="text-[#141D2B]">Priyo</span>
                <span className="pm-brand-shimmer">Man</span>
              </span>
            ) : (
              <span className="leading-none">{brandName}</span>
            )}
          </a>

          {/* Zone 2: Clean Nav Links */}
          <nav className="hidden items-center gap-7 text-sm font-medium text-[#465468] md:flex">
            <a
              href="#shop"
              onClick={(e) => {
                if (activeProduct) {
                  e.preventDefault();
                  closeProductPage('shop');
                }
              }}
              className="pm-nav-link transition-colors hover:text-[#141D2B] whitespace-nowrap shrink-0"
            >
              Shop
            </a>

            <div className="relative" ref={catDropdownRef}>
              <button
                type="button"
                onClick={() => setCatDropdownOpen((v) => !v)}
                aria-expanded={catDropdownOpen}
                className="inline-flex items-center gap-1 transition-colors hover:text-[#141D2B] whitespace-nowrap shrink-0"
              >
                Categories
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${catDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {catDropdownOpen && (
                <div className="pm-modal-in absolute top-full left-0 mt-3 w-72 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-xl">
                  <button
                    type="button"
                    onClick={() => selectCategory('All', 'All', true)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#141D2B] hover:bg-[#F6F7F9]"
                  >
                    <span>All Collections</span>
                    <span className="font-mono text-[#6B778C] tabular-nums">{products.length}</span>
                  </button>
                  <div className="my-1 border-t border-[#EEF1F5]" />
                  {categoryTree.map((cat) => (
                    <div key={cat.name} className="py-1">
                      <button
                        type="button"
                        onClick={() => selectCategory(cat.name, 'All', true)}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs font-semibold text-[#141D2B] hover:bg-[#FFF4EC] hover:text-[#E26E1F]"
                      >
                        <span>{cat.name}</span>
                        <span className="font-mono text-[11px] text-[#6B778C] tabular-nums">{cat.count}</span>
                      </button>
                      <div className="mt-0.5 pl-4">
                        {cat.subcategories.map((sub) => (
                          <button
                            key={sub.name}
                            type="button"
                            onClick={() => selectCategory(cat.name, sub.name, true)}
                            className="flex w-full items-center justify-between rounded-md px-2.5 py-1 text-left text-[12px] text-[#526075] hover:bg-[#F6F7F9] hover:text-[#141D2B]"
                          >
                            <span>{sub.name}</span>
                            <span className="font-mono text-[10px] text-[#7B8798] tabular-nums">{sub.count}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>


            <button
              type="button"
              onClick={() => {
                playSelectSound();
                setCatDropdownOpen(false);
                setTrackOpen(true);
              }}
              className="pm-nav-link inline-flex items-center gap-1.5 transition-colors hover:text-[#141D2B] whitespace-nowrap shrink-0"
            >
              <PackageSearch className="h-3.5 w-3.5 text-[#E26E1F]" />
              <span>Track Order</span>
            </button>

            <a
              href="#contact"
              onClick={(e) => {
                if (activeProduct) {
                  e.preventDefault();
                  closeProductPage('contact');
                }
              }}
              className="pm-nav-link transition-colors hover:text-[#141D2B] whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          {/* Zone 3: Refined Light Logo-Matched Cart Action (Glitch/Shake while Cart has items) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSelectSound();
                setExpressItems(null);
                setCartInitialStep('bag');
                setCartOpen(true);
              }}
              aria-label={`Open cart (${bagCount} items)`}
              className={`group pm-btn-shine inline-flex h-9 items-center gap-1.5 rounded-full border border-[#F5C59D] bg-[#FFF7F0] px-3 text-xs font-semibold text-[#141D2B] shadow-[0_1px_4px_rgba(249,134,54,0.14)] hover:border-[#F98636] hover:bg-[#F98636] hover:text-[#0E1520] whitespace-nowrap shrink-0 sm:h-10 sm:gap-2 sm:px-3.5 ${
                bagCount > 0 ? 'pm-cart-active' : ''
              } ${bagBump ? 'pm-bag-bump' : ''}`}
            >
              <ShoppingCart className="pm-cart-burst-icon h-4 w-4 text-[#E26E1F] transition-colors group-hover:text-[#0E1520]" />
              <span className="pm-cart-burst-icon">Cart</span>
              {bagCount > 0 && (
                <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#141D2B] px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold text-white tabular-nums transition-colors group-hover:bg-[#0E1520]">
                  {bagCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#141D2B] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Minimalist Half-Screen Slide-In Menu Drawer (outside header so fixed covers viewport cleanly) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0E1520]/45 backdrop-blur-[2px] md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="pm-drawer-in flex h-full w-[68vw] max-w-[274px] min-w-[228px] flex-col overflow-hidden bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Compact Navy Header Strip */}
            <div className="flex items-center justify-between bg-[#141D2B] px-3.5 py-3 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F98636] shadow-[0_0_8px_rgba(249,134,54,0.85)]" />
                <span className="truncate font-display text-sm font-bold tracking-tight">
                  Menu
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white/90 transition-colors hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Minimalist Content */}
            <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
              {/* Primary Shop All Pill */}
              <a
                href="#shop"
                onClick={(e) => {
                  playSelectSound();
                  setMobileMenuOpen(false);
                  if (activeProduct) {
                    e.preventDefault();
                    closeProductPage('shop');
                  }
                }}
                className="flex items-center justify-between rounded-xl border border-[#F98636]/25 bg-[#FFF5EC] px-3 py-2 text-xs font-bold text-[#141D2B] transition-colors active:scale-[0.98]"
              >
                <span>Shop All</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#E26E1F]" />
              </a>

              {/* Color-Separated Categories with Dropdown Accordions */}
              <div className="space-y-1.5">
                <div className="px-1 text-[10px] font-bold tracking-wider text-[#6B778C] uppercase">
                  Categories
                </div>
                {categoryTree.map((cat, idx) => {
                  const palette = [
                    { dot: 'bg-[#F98636]', tint: 'bg-[#FFF7F0] border-[#F98636]/25', badge: 'bg-[#F98636]/12 text-[#C85A11]' },
                    { dot: 'bg-[#3B82F6]', tint: 'bg-[#F2F7FF] border-[#3B82F6]/20', badge: 'bg-[#3B82F6]/10 text-[#1D4ED8]' },
                    { dot: 'bg-[#10B981]', tint: 'bg-[#ECFDF5] border-[#10B981]/20', badge: 'bg-[#10B981]/10 text-[#047857]' },
                    { dot: 'bg-[#8B5CF6]', tint: 'bg-[#F5F3FF] border-[#8B5CF6]/20', badge: 'bg-[#8B5CF6]/10 text-[#6D28D9]' },
                    { dot: 'bg-[#EC4899]', tint: 'bg-[#FDF2F8] border-[#EC4899]/20', badge: 'bg-[#EC4899]/10 text-[#BE185D]' },
                  ][idx % 5];
                  const hasSubs = cat.subcategories.length > 0;
                  const isExpanded = expandedMobileCat === cat.name;

                  return (
                    <div
                      key={cat.name}
                      className={`overflow-hidden rounded-xl border transition-colors ${
                        isExpanded
                          ? palette.tint
                          : 'border-[#EEF1F5] bg-[#FAFBFD]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          playSelectSound();
                          if (hasSubs) {
                            setExpandedMobileCat((prev) => (prev === cat.name ? null : cat.name));
                          } else {
                            selectCategory(cat.name, 'All', true);
                          }
                        }}
                        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs font-semibold text-[#141D2B]"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${palette.dot}`} />
                          <span className="truncate">{cat.name}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <span className={`rounded-full px-1.5 py-0.5 font-mono text-[9.5px] font-bold tabular-nums ${palette.badge}`}>
                            {cat.count}
                          </span>
                          {hasSubs && (
                            <ChevronDown
                              className={`h-3.5 w-3.5 text-[#64748B] transition-transform duration-200 ${
                                isExpanded ? 'rotate-180 text-[#141D2B]' : ''
                              }`}
                            />
                          )}
                        </span>
                      </button>

                      {hasSubs && isExpanded && (
                        <div className="space-y-0.5 border-t border-black/5 bg-white/75 px-2 py-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              playSelectSound();
                              selectCategory(cat.name, 'All', true);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold text-[#141D2B] transition-colors hover:bg-[#F1F5F9]"
                          >
                            <span className="truncate">All {cat.name}</span>
                            <ArrowRight className="h-3 w-3 shrink-0 text-[#94A3B8]" />
                          </button>
                          {cat.subcategories.map((sub) => (
                            <button
                              key={sub.name}
                              type="button"
                              onClick={() => {
                                playSelectSound();
                                selectCategory(cat.name, sub.name, true);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-[#526075] transition-colors hover:bg-[#FFF5EC] hover:text-[#E26E1F]"
                            >
                              <span className="truncate">{sub.name}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Quick Links Card */}
              <div className="space-y-1 rounded-xl border border-[#EEF1F5] bg-[#F6F7F9] p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playSelectSound();
                    setMobileMenuOpen(false);
                    setTrackOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#141D2B] transition-colors hover:bg-white"
                >
                  <PackageSearch className="h-3.5 w-3.5 shrink-0 text-[#E26E1F]" />
                  <span>Track Order</span>
                </button>
                <a
                  href="#contact"
                  onClick={(e) => {
                    playSelectSound();
                    setMobileMenuOpen(false);
                    if (activeProduct) {
                      e.preventDefault();
                      closeProductPage('contact');
                    }
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#141D2B] transition-colors hover:bg-white"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>Contact</span>
                </a>
                <div className="px-1 pt-0.5">
                  <PWAInstallButton variant="menu" />
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {activeProduct ? (
        /* Full-Page Product Detail View (integrated seamlessly as part of the website) */
        <ProductModal
          product={activeProduct}
          allProducts={products}
          whatsappDigits={whatsappDigits}
          onClose={() => closeProductPage('restore')}
          onSelectProduct={openProductPage}
          onAddToCart={addToCart}
          onBuyNow={handleBuyNow}
        />
      ) : (
        <>
          {/* Section 1: Superfast Google-Sheet-Driven Hero Banner Slider */}
          <HeroBannerSlider
            banners={banners}
            onSelectCategory={(cat) => selectCategory(cat || 'All', 'All', true)}
          />

      {/* Kinetic Ticker Strip (auto-hides if left empty in Sheet) */}
      {marqueeItems.length > 0 && (
        <div className="overflow-hidden border-b border-[#E2E8F0] bg-white py-1.5 sm:py-2">
          <div className="pm-marquee-track text-[11px] font-semibold tracking-wide text-[#334561] sm:text-xs">
            {[...marqueeItems, ...marqueeItems, ...marqueeItems, ...marqueeItems].map((text, idx) => (
              <span key={idx} className="mx-6 inline-flex items-center gap-6 whitespace-nowrap">
                <span>{text}</span>
                <span className="h-1.5 w-1.5 rounded-full bg-[#F98636]" aria-hidden="true" />
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Section 2: Animated Flash Sale / Offer Photocards (Auto-hides if none active in Sheet) */}
      <OffersShowcase
        offers={offers}
        onSelectCategory={(cat) => selectCategory(cat || 'All', 'All', true)}
      />

      {/* Section 3: Main Product Catalog — Starts directly at Featured Collection */}
      <main id="shop" className="mx-auto max-w-7xl px-3.5 pt-3 pb-6 sm:px-6 sm:pt-5 sm:pb-8 lg:px-8 lg:pt-6 lg:pb-10">
        <div className="flex flex-col justify-between gap-2 sm:gap-3 md:flex-row md:items-end">
          <h2 className="font-display text-[22px] leading-tight font-bold tracking-tight text-[#141D2B] sm:text-3xl lg:text-4xl">
            {searchQuery.trim()
              ? 'Search Results'
              : selectedCategory === 'All'
                ? 'Featured Collection'
                : selectedCategory}
          </h2>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Animated Expandable Search Icon -> Bar (Bangla, English, Size, Color, SKU, Price) */}
            <div
              className={`relative flex h-8 items-center overflow-hidden rounded-lg border bg-white transition-all duration-300 ease-out sm:h-9 ${
                searchOpen || searchQuery
                  ? 'w-full border-[#F98636] shadow-[0_0_0_3px_rgba(249,134,54,0.16)] sm:w-64'
                  : 'w-8 border-[#D5DCE6] hover:border-[#F98636] hover:shadow-[0_0_12px_rgba(249,134,54,0.25)] sm:w-9'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  playSelectSound();
                  setSearchOpen(true);
                  window.setTimeout(() => searchInputRef.current?.focus(), 60);
                }}
                aria-label="Open search"
                title="Search products (Bangla / English / Size)"
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center transition-colors sm:h-9 sm:w-9 ${
                  searchOpen || searchQuery
                    ? 'text-[#E26E1F]'
                    : 'text-[#141D2B] hover:text-[#E26E1F]'
                }`}
              >
                <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>

              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    if (searchQuery) {
                      setSearchQuery('');
                    } else {
                      setSearchOpen(false);
                      searchInputRef.current?.blur();
                    }
                  }
                }}
                placeholder="Search (হুডি, polo, কালো, L, 690…)"
                aria-label="Search products in Bangla, English, color, size, or SKU"
                tabIndex={searchOpen || searchQuery ? 0 : -1}
                className={`h-full min-w-0 flex-1 bg-transparent pr-1 text-xs text-[#141D2B] placeholder:text-[#8A95A5] focus:outline-none transition-opacity duration-200 sm:text-[13px] ${
                  searchOpen || searchQuery ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              />

              {(searchOpen || searchQuery) && (
                <div className="flex shrink-0 items-center gap-1 pr-1.5">
                  {searchQuery.trim() && (
                    <span className="rounded bg-[#FFF2E6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#E26E1F] tabular-nums">
                      {filteredProducts.length}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    aria-label="Close search"
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#141D2B]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setInStockOnly((v) => !v)}
              className={`h-8 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 sm:h-9 sm:px-3 sm:text-xs ${
                inStockOnly
                  ? 'border-[#141D2B] bg-[#141D2B] text-white'
                  : 'border-[#D5DCE6] bg-white text-[#334561] hover:border-[#141D2B]'
              }`}
            >
              In Stock Only
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="h-8 rounded-lg border border-[#D5DCE6] bg-white px-2 text-[11px] font-semibold text-[#141D2B] focus:border-[#141D2B] focus:outline-none sm:h-9 sm:px-3 sm:text-xs"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Animated Quick-Search Suggestions (Bangla, English, Size, Color) */}
        {(searchOpen || searchQuery) && (
          <div className="pm-toast-in mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-[11px] font-medium text-[#6B778C]">Quick:</span>
            {['হুডি', 'টি-শার্ট', 'Polo', 'নীল', 'কালো', 'M', 'L', 'XL'].map((chip) => {
              const activeChip = searchQuery.trim().toLowerCase() === chip.toLowerCase();
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    playSelectSound();
                    setSearchQuery(activeChip ? '' : chip);
                    searchInputRef.current?.focus();
                  }}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                    activeChip
                      ? 'border-[#F98636] bg-[#F98636] text-[#0E1520]'
                      : 'border-[#DCE2EB] bg-white text-[#334561] hover:border-[#F98636] hover:text-[#E26E1F]'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        )}

        {/* Compact Mobile Dropdowns (scales cleanly as more collections/products are added) */}
        <div
          className={`mt-2.5 grid gap-1.5 sm:hidden ${
            activeCategoryNode && activeCategoryNode.subcategories.length > 0
              ? 'grid-cols-2'
              : 'grid-cols-1'
          }`}
        >
          <div className="relative">
            <select
              value={selectedCategory}
              onChange={(e) => {
                playSelectSound();
                selectCategory(e.target.value, 'All');
              }}
              aria-label="Filter by collection"
              className={`h-8 w-full appearance-none truncate rounded-lg border pr-7 pl-2.5 text-[11px] font-semibold transition-colors focus:outline-none ${
                selectedCategory !== 'All'
                  ? 'border-[#141D2B] bg-[#141D2B] text-white'
                  : 'border-[#DCE2EB] bg-white text-[#141D2B] focus:border-[#F98636]'
              }`}
            >
              <option value="All" className="bg-white text-[#141D2B]">
                All Collections ({products.length})
              </option>
              {categoryTree.map((cat) => (
                <option key={cat.name} value={cat.name} className="bg-white text-[#141D2B]">
                  {cat.name} ({cat.count})
                </option>
              ))}
            </select>
            <ChevronDown
              className={`pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 ${
                selectedCategory !== 'All' ? 'text-white/85' : 'text-[#64748B]'
              }`}
            />
          </div>

          {activeCategoryNode && activeCategoryNode.subcategories.length > 0 && (
            <div className="relative">
              <select
                value={selectedSubcategory}
                onChange={(e) => {
                  playSelectSound();
                  setSelectedSubcategory(e.target.value);
                }}
                aria-label="Filter by subcategory"
                className={`h-8 w-full appearance-none truncate rounded-lg border pr-7 pl-2.5 text-[11px] font-semibold transition-colors focus:outline-none ${
                  selectedSubcategory !== 'All'
                    ? 'border-[#F98636] bg-[#FFF4EC] text-[#141D2B]'
                    : 'border-[#DCE2EB] bg-white text-[#334561] focus:border-[#F98636]'
                }`}
              >
                <option value="All" className="bg-white text-[#141D2B]">
                  All {activeCategoryNode.name}
                </option>
                {activeCategoryNode.subcategories.map((sub) => (
                  <option key={sub.name} value={sub.name} className="bg-white text-[#141D2B]">
                    {sub.name} ({sub.count})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            </div>
          )}
        </div>

        {/* Desktop/Tablet Compact Category Filter Tabs */}
        <div className="mt-3 hidden flex-wrap items-center gap-1.5 sm:flex sm:gap-2">
          <button
            type="button"
            onClick={() => selectCategory('All', 'All')}
            className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'bg-[#141D2B] text-white'
                : 'border border-[#DCE2EB] bg-white text-[#334561] hover:border-[#141D2B] hover:text-[#141D2B]'
            }`}
          >
            All ({products.length})
          </button>
          {categoryTree.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => selectCategory(cat.name, 'All')}
              className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat.name
                  ? 'bg-[#141D2B] text-white'
                  : 'border border-[#DCE2EB] bg-white text-[#334561] hover:border-[#141D2B] hover:text-[#141D2B]'
              }`}
            >
              {cat.name} ({cat.count})
            </button>
          ))}
        </div>

        {/* Desktop/Tablet Auto-Generated Subcategory Sub-menu */}
        {activeCategoryNode && activeCategoryNode.subcategories.length > 0 && (
          <div className="mt-2.5 hidden flex-wrap items-center gap-1.5 rounded-xl bg-[#ECEFF4] p-1 sm:flex">
            <button
              type="button"
              onClick={() => setSelectedSubcategory('All')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedSubcategory === 'All'
                  ? 'bg-white text-[#141D2B] shadow-sm'
                  : 'text-[#526075] hover:text-[#141D2B]'
              }`}
            >
              All {activeCategoryNode.name}
            </button>
            {activeCategoryNode.subcategories.map((sub) => (
              <button
                key={sub.name}
                type="button"
                onClick={() => setSelectedSubcategory(sub.name)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedSubcategory === sub.name
                    ? 'bg-white text-[#141D2B] shadow-sm'
                    : 'text-[#526075] hover:text-[#141D2B]'
                }`}
              >
                {sub.name} ({sub.count})
              </button>
            ))}
          </div>
        )}

        {/* Product Showcase Shelves (Featured on top + Category rows with More) OR Full Filtered Grid */}
        {(() => {
          const isShowcaseMode =
            selectedCategory === 'All' &&
            selectedSubcategory === 'All' &&
            !viewAllMode &&
            !searchQuery.trim() &&
            !inStockOnly &&
            sortBy === 'featured';

          const renderProductCard = (product: Product, _compact = false) => {
            const activeColor =
              product.colors.find((c) => c.totalStock > 0) || product.colors[0];
            const cardImg = activeColor?.imageUrl || product.defaultImageUrl;
            const cardHex = activeColor?.colorHex || '#192334';
            const defaultVariant =
              activeColor?.sizes.find((v) => v.stock > 0) || activeColor?.sizes[0];
            const price = defaultVariant?.sellPrice ?? product.minPrice;
            const isOut = !defaultVariant || defaultVariant.stock <= 0;
            const savings =
              product.compareAtPrice && product.compareAtPrice > price
                ? Math.round(((product.compareAtPrice - price) / product.compareAtPrice) * 100)
                : 0;

            return (
              <article
                key={product.id}
                className="pm-neon-card flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#E5E9F0] bg-white"
              >
                {/* Uniform 4:5 Apparel Aspect Stage (opens full product detail page) */}
                <button
                  type="button"
                  onClick={() => openProductPage(product)}
                  className="group relative aspect-[4/5] w-full overflow-hidden bg-[#ECEFF3] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F98636]"
                >
                  <GarmentVisual
                    silhouette={product.silhouette}
                    colorHex={cardHex}
                    imageUrl={cardImg}
                    alt={product.name}
                    className="transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  {(product.badge || savings > 0) && (
                    <div className="pointer-events-none absolute top-1.5 left-1.5 z-10 flex flex-wrap items-center gap-1 sm:top-2.5 sm:left-2.5">
                      {product.badge && (
                        <span className="rounded bg-white/92 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-[#141D2B] shadow-2xs sm:px-2 sm:text-[10.5px]">
                          {product.badge}
                        </span>
                      )}
                      {savings > 0 && (
                        <span className="rounded bg-[#F98636] px-1.5 py-0.5 text-[9px] font-extrabold text-[#0E1520] shadow-2xs sm:text-[10px]">
                          -{savings}%
                        </span>
                      )}
                    </div>
                  )}
                  {product.totalStock <= 0 && (
                    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-white/60 text-[11px] font-bold tracking-wide text-[#141D2B] sm:text-xs">
                      Out of Stock
                    </div>
                  )}
                </button>

                {/* Clean Minimal Card Info: Category, Name, Price, Add to Cart & Buy Now */}
                <div className="flex flex-1 flex-col p-2.5 sm:p-3.5 lg:p-4">
                  <div className="truncate text-[9.5px] font-medium text-[#6B778C] sm:text-[11px]">
                    {product.subcategory || product.category}
                  </div>

                  <button
                    type="button"
                    onClick={() => openProductPage(product)}
                    className="mt-0.5 line-clamp-2 min-h-[2.45em] text-left font-display text-[12.5px] leading-snug font-semibold text-[#141D2B] transition-colors hover:text-[#E26E1F] sm:mt-1 sm:line-clamp-1 sm:min-h-0 sm:text-[14.5px] lg:text-[15.5px]"
                  >
                    {product.name}
                  </button>

                  {/* Price & Stacked Compact Actions on Mobile */}
                  <div className="mt-auto pt-2 sm:pt-3">
                    <div className="flex flex-wrap items-baseline gap-1 sm:gap-1.5">
                      <span className="font-display text-[13.5px] font-bold text-[#141D2B] tabular-nums sm:text-base">
                        {formatBDT(price)}
                      </span>
                      {product.compareAtPrice && product.compareAtPrice > price && (
                        <span className="text-[10px] text-[#7B8798] line-through tabular-nums sm:text-xs">
                          {formatBDT(product.compareAtPrice)}
                        </span>
                      )}
                    </div>

                    <div className="@container mt-2 sm:mt-2.5">
                      <div className="flex flex-col-reverse gap-1.5 @[188px]:grid @[188px]:grid-cols-2 @[188px]:gap-1.5">
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() =>
                            defaultVariant && addToCart(product, defaultVariant, 1)
                          }
                          className="pm-btn-shine inline-flex h-[34px] w-full min-w-0 items-center justify-center gap-1 rounded-lg border border-[#141D2B] bg-white px-2 text-[10.5px] font-bold tracking-wide text-[#141D2B] transition-colors hover:bg-[#141D2B] hover:text-white disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap min-[380px]:text-[11px] sm:h-9 sm:border-transparent sm:bg-[#141D2B] sm:px-1.5 sm:text-[11px] sm:font-semibold sm:text-white sm:hover:bg-[#233047]"
                        >
                          <ShoppingCart className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                          <span className="truncate">Add to Cart</span>
                        </button>
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() =>
                            defaultVariant && handleBuyNow(product, defaultVariant, 1)
                          }
                          className="pm-btn-shine inline-flex h-[34px] w-full min-w-0 items-center justify-center gap-1 rounded-lg bg-[#F98636] px-2 text-[10.5px] font-bold tracking-wide text-[#0E1520] hover:bg-[#E26E1F] hover:text-white disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap min-[380px]:text-[11px] sm:h-9 sm:px-1.5 sm:text-[11px]"
                        >
                          <Zap className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                          <span className="truncate">Buy Now</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          };

          if (filteredProducts.length === 0) {
            return (
              <div className="mt-12 rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center">
                <h3 className="font-display text-lg font-bold text-[#141D2B]">No matching products</h3>
                <p className="mt-1 text-sm text-[#526075]">
                  Try clearing your search or toggling stock filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                    setSelectedSubcategory('All');
                    setInStockOnly(false);
                  }}
                  className="mt-5 rounded-lg bg-[#141D2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#233047]"
                >
                  Reset Filters
                </button>
              </div>
            );
          }

          if (!isShowcaseMode) {
            return (
              <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-4 lg:grid-cols-4 lg:gap-5">
                {filteredProducts.map((product) => renderProductCard(product, false))}
              </div>
            );
          }

          const featuredItems = (() => {
            const flagged = products.filter((p) => p.featured);
            return (flagged.length > 0 ? flagged : products).slice(0, 4);
          })();

          return (
            <div className="mt-3.5 space-y-6 sm:mt-5 sm:space-y-9">
              {/* Row 1: Featured Items on Top */}
              <section aria-label="Featured Items">
                <div className="flex items-end justify-between gap-3 border-b border-[#E5E9F0] pb-2.5 sm:pb-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#E26E1F]">
                      <span className="pm-neon-dot h-1.5 w-1.5 rounded-full bg-[#F98636]" aria-hidden="true" />
                      Top Picks
                    </div>
                    <h3 className="mt-0.5 font-display text-xl font-bold tracking-tight text-[#141D2B] sm:text-2xl">
                      Featured Items
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setViewAllMode(true);
                      document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#F5C59D] bg-[#FFF7F0] px-3 py-1.5 text-xs font-semibold text-[#141D2B] transition-colors hover:border-[#F98636] hover:bg-[#F98636] hover:text-[#0E1520] whitespace-nowrap shrink-0"
                  >
                    <span>View All</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:gap-4 lg:grid-cols-4 lg:gap-5">
                  {featuredItems.map((product) => renderProductCard(product, true))}
                </div>
              </section>

              {/* Category Rows Underneath with "More" Button */}
              {categoryTree.map((cat) => {
                const catProducts = products.filter((p) => p.category === cat.name);
                if (catProducts.length === 0) return null;
                const rowItems = catProducts.slice(0, 4);

                return (
                  <section key={cat.name} aria-label={cat.name}>
                    <div className="flex items-end justify-between gap-3 border-b border-[#E5E9F0] pb-2.5 sm:pb-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-[#6B778C]">
                          {cat.count} {cat.count === 1 ? 'style' : 'styles'} · {cat.totalStock} pcs
                        </div>
                        <h3 className="truncate font-display text-lg font-bold tracking-tight text-[#141D2B] sm:text-2xl">
                          {cat.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectCategory(cat.name, 'All', true)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D5DCE6] bg-white px-3 py-1.5 text-xs font-semibold text-[#141D2B] transition-colors hover:border-[#141D2B] hover:bg-[#141D2B] hover:text-white whitespace-nowrap shrink-0 sm:px-3.5"
                      >
                        <span>More</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:gap-4 lg:grid-cols-4 lg:gap-5">
                      {rowItems.map((product) => renderProductCard(product, true))}
                    </div>
                  </section>
                );
              })}
            </div>
          );
        })()}
      </main>

      {/* Section 4: Brand Story, Service Guarantees & Display Center */}
      <section id="story" className="pm-reveal border-t border-[#E5E9F0] bg-white">
        {/* Service Guarantees Strip */}
        <div className="border-b border-[#EEF1F5]">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 py-5 sm:grid-cols-3 sm:gap-6 sm:px-6 sm:py-6 lg:px-8">
            <div className="flex items-start gap-3.5">
              <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#E26E1F]" />
              <div>
                <div className="font-display text-sm font-bold text-[#141D2B]">Nationwide Delivery</div>
                <p className="mt-0.5 text-xs text-[#526075]">
                  Inside Bhairab {formatBDT(deliveryFees.inside)} · Outside {formatBDT(deliveryFees.outside)} · Free over {formatBDT(deliveryFees.freeThreshold)}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#E26E1F]" />
              <div>
                <div className="font-display text-sm font-bold text-[#141D2B]">Quality Inspected</div>
                <p className="mt-0.5 text-xs text-[#526075]">
                  Heavyweight GSM fabrics checked before dispatch from Bhairab
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <RotateCcw className="mt-0.5 h-5 w-5 shrink-0 text-[#E26E1F]" />
              <div>
                <div className="font-display text-sm font-bold text-[#141D2B]">Easy Size Exchange</div>
                <p className="mt-0.5 text-xs text-[#526075]">
                  Quick support on WhatsApp for sizing help or exchanges
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 py-7 sm:gap-6 sm:px-6 sm:py-9 lg:grid-cols-12 lg:gap-6 lg:px-8 lg:py-10">
          <div className="pm-neon-card flex flex-col justify-between rounded-2xl border border-[#F5CFB0] bg-gradient-to-br from-[#FFF7F0] via-[#FFF2E6] to-[#FFE8D4] p-5 text-[#141D2B] shadow-sm sm:p-6 lg:col-span-6">
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E26E1F]">
                  <span className="pm-neon-dot h-2 w-2 rounded-full bg-[#F98636]" aria-hidden="true" />
                  About {brandName}
                </div>
                <img
                  src={STORE_CONFIG.logoPath}
                  alt={brandName}
                  className="h-8 w-8 rounded-md border border-[#F5CFB0] object-cover shadow-xs"
                />
              </div>
              <h2
                className="mt-3 font-display text-2xl font-bold tracking-tight text-[#141D2B] sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                {aboutTitle}
              </h2>
              <p className="mt-3.5 text-sm leading-relaxed text-[#42352B] sm:text-[15px]">
                {aboutText}
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECC3A0] pt-5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-[#5A4231]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#E26E1F]" />
                  Quality Checked
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="h-3.5 w-3.5 text-[#E26E1F]" />
                  Nationwide COD
                </span>
              </div>
              <a
                href="#shop"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#141D2B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E26E1F]"
              >
                Explore Collection
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div
            id="contact"
            className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#141D2B] p-5 text-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#F98636]/55 hover:shadow-[0_16px_32px_-12px_rgba(249,134,54,0.28)] sm:p-6 lg:col-span-6"
          >
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F98636]">
                <span className="pm-neon-dot h-2 w-2 rounded-full bg-[#F98636]" aria-hidden="true" />
                Office &amp; Display Center
              </div>
              <h3 className="mt-3 font-display text-2xl font-bold sm:text-3xl">Visit or Order Directly</h3>

              <div className="mt-5 space-y-3.5 text-sm text-[#CBD5E1]">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#F98636]" />
                  <span>{contactAddress}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-4.5 w-4.5 shrink-0 text-[#F98636]" />
                  <a href={`tel:${whatsappDigits}`} className="font-mono hover:text-white">
                    {phoneDisplay}
                  </a>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="h-4.5 w-4.5 shrink-0 text-[#F98636]" />
                  <a href={`mailto:${contactEmail}`} className="break-all hover:text-white">
                    {contactEmail}
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3 border-t border-white/10 pt-5">
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F98636] px-4 text-xs font-semibold text-[#0E1520] transition-colors hover:bg-[#FBA15E]"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>
        </>
      )}

      {/* Sheet-Editable Compact Footer with Social Links & Centered Copyright */}
      <footer className="border-t border-[#E5E9F0] bg-[#0E1520] text-[#CBD5E1]">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          <div className="grid grid-cols-1 gap-5 text-center sm:grid-cols-3 sm:items-center sm:text-left">
            {/* Brand Column */}
            <div className="flex flex-col items-center sm:items-start">
              <a href="#top" className="flex items-center gap-2 font-display text-base font-bold text-white">
                <img
                  src={STORE_CONFIG.logoPath}
                  alt={brandName}
                  className="h-7 w-7 rounded-md object-cover"
                />
                <span>{brandName}</span>
              </a>
              <p className="mt-1.5 max-w-xs text-[11px] leading-snug text-[#94A3B8]">
                {footerText}
              </p>
            </div>

            {/* Quick Links Column */}
            <div className="flex flex-col items-center">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white">Quick Links</div>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs">
                <a href="#shop" className="transition-colors hover:text-[#F98636]">Shop</a>
                <button
                  type="button"
                  onClick={() => {
                    playSelectSound();
                    setTrackOpen(true);
                  }}
                  className="transition-colors hover:text-[#F98636]"
                >
                  Track Order
                </button>
                <a href="#contact" className="transition-colors hover:text-[#F98636]">Contact</a>
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-[#F98636]"
                >
                  WhatsApp
                </a>
                <PWAInstallButton variant="footer" />
              </div>
            </div>

            {/* Social Media Column */}
            <div className="flex flex-col items-center sm:items-end">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white">Follow Us</div>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:justify-end">
                {socialLinks.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    className="pm-social-neon inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white"
                  >
                    {social.icon}
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-white/10 pt-3.5 text-center">
            <p className="text-[11px] font-medium tracking-wide text-[#94A3B8]">
              {copyrightText}
            </p>
          </div>
        </div>
      </footer>

      {/* Animated Neon Popup Toast Message */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          className={`pm-toast-in fixed bottom-5 left-1/2 z-50 flex max-w-[92vw] flex-col overflow-hidden rounded-xl border bg-[#0E1520]/95 text-white shadow-[0_12px_32px_rgba(14,21,32,0.45),0_0_18px_rgba(249,134,54,0.28)] backdrop-blur-md ${
            toast.type === 'error' ? 'border-red-400/60' : 'border-[#F98636]/55'
          }`}
        >
          <div className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold">
            {toast.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            ) : (
              <CheckCircle2 className="pm-check-pop h-4 w-4 shrink-0 text-[#F98636]" />
            )}
            <span className="leading-snug">{toast.message}</span>
          </div>
          <div
            className={`pm-toast-bar h-[2px] w-full ${
              toast.type === 'error' ? 'bg-red-400' : 'bg-gradient-to-r from-[#F98636] to-[#FFD0A1]'
            }`}
          />
        </div>
      )}

      {/* Slide-over Cart & Checkout Drawer */}
      <CartDrawer
        open={cartOpen}
        initialStep={cartInitialStep}
        isExpressCheckout={Boolean(expressItems)}
        onClose={() => {
          setCartOpen(false);
          setExpressItems(null);
          setExpressPromo(null);
        }}
        items={expressItems ?? cart}
        promoCodes={promoCodes}
        appliedPromo={expressItems ? expressPromo : appliedPromo}
        onApplyPromo={expressItems ? setExpressPromo : setAppliedPromo}
        onUpdateQty={updateCartQty}
        onRemove={removeCartItem}
        onOrderConfirmed={handleOrderConfirmed}
        fees={deliveryFees}
        showDiscountBox={remoteSettings?.showDiscountBox ?? true}
        whatsappDigits={whatsappDigits}
        bkashNumber={remoteSettings?.bkashNumber}
        nagadNumber={remoteSettings?.nagadNumber}
        brandInfo={{
          name: brandName,
          tagline: remoteSettings?.tagline || 'Wear Your Confidence',
          phone: phoneDisplay,
          email: contactEmail,
          address: contactAddress,
        }}
      />

      {/* Google Sheets ERP Setup & Image Size Guide Modal */}
      <SheetSetupModal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        dataSource={dataSource}
        productCount={products.length}
        variantCount={inventoryRows.length}
        bannerCount={banners.length}
        offerCount={offers.filter((o) => o.active).length}
        promoCount={promoCodes.filter((p) => p.active).length}
        onSyncUrl={handleSyncFromUrl}
        onResetDefault={handleResetDefault}
      />

      {/* Order Tracking Modal (Order ID or Mobile Number) */}
      <TrackOrderModal
        open={trackOpen}
        whatsappDigits={whatsappDigits}
        brandName={brandName}
        onClose={() => setTrackOpen(false)}
      />

      {/* Offline Mode & Reconnect Sweet Popup Notifications */}
      <OfflineStatusPopup onReconnect={handleReconnectSync} />
    </div>
  );
}
