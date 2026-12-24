import { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, ShoppingCart, MessageCircle, Check, Minus, Plus, Zap } from 'lucide-react';
import { Product, ProductVariant } from '../types/store';
import { formatBDT } from '../lib/sheets';
import { STORE_CONFIG } from '../config';
import { playSelectSound } from '../lib/sounds';
import ZoomableImage from './ZoomableImage';
import GarmentVisual from './GarmentVisual';

interface ProductModalProps {
  product: Product | null;
  allProducts?: Product[];
  whatsappDigits?: string;
  onClose: () => void;
  onSelectProduct?: (product: Product) => void;
  onAddToCart: (product: Product, variant: ProductVariant, qty: number) => void;
  onBuyNow: (product: Product, variant: ProductVariant, qty: number) => void;
}

export default function ProductModal({
  product,
  allProducts = [],
  whatsappDigits,
  onClose,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
}: ProductModalProps) {
  const [colorIdx, setColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!product) return;
    const firstInStockColorIdx = Math.max(
      0,
      product.colors.findIndex((c) => c.totalStock > 0)
    );
    setColorIdx(firstInStockColorIdx);
    const colorOpt = product.colors[firstInStockColorIdx];
    const firstInStockSize = colorOpt?.sizes.find((s) => s.stock > 0)?.size || colorOpt?.sizes[0]?.size || '';
    setSelectedSize(firstInStockSize);
    setQty(1);
    setAdded(false);
  }, [product]);

  // Smart Related Products / You May Also Like ranking
  const relatedProducts = useMemo(() => {
    if (!product || allProducts.length <= 1) return [];
    const others = allProducts.filter((p) => p.id !== product.id);
    return others
      .map((p) => {
        let score = 0;
        if (p.subcategory && p.subcategory === product.subcategory) score += 3;
        if (p.category && p.category === product.category) score += 2;
        if (p.featured) score += 1;
        if (p.totalStock > 0) score += 0.5;
        return { p, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((entry) => entry.p);
  }, [product, allProducts]);

  if (!product) return null;

  const activeColorObj = product.colors[colorIdx] || product.colors[0];
  const activeVariant =
    activeColorObj?.sizes.find((s) => s.size === selectedSize) ||
    activeColorObj?.sizes[0];

  const handleSelectColor = (idx: number) => {
    if (idx === colorIdx) return;
    playSelectSound();
    setColorIdx(idx);
    const nextColor = product.colors[idx];
    if (!nextColor) return;
    const sameSizeVariant = nextColor.sizes.find((s) => s.size === selectedSize && s.stock > 0);
    if (sameSizeVariant) {
      setSelectedSize(sameSizeVariant.size);
    } else {
      const firstAvail = nextColor.sizes.find((s) => s.stock > 0) || nextColor.sizes[0];
      setSelectedSize(firstAvail?.size || '');
    }
    setQty(1);
  };

  const price = activeVariant?.sellPrice ?? product.minPrice;
  const compare = activeVariant?.comparePrice ?? product.compareAtPrice;
  const stock = activeVariant?.stock ?? 0;
  const displayImage = activeVariant?.imageUrl || activeColorObj?.imageUrl || product.defaultImageUrl;

  const savings =
    compare && compare > price ? Math.round(((compare - price) / compare) * 100) : 0;

  const handleAdd = () => {
    if (!activeVariant || stock <= 0) return;
    onAddToCart(product, activeVariant, qty);
    setAdded(true);
    window.setTimeout(() => {
      setAdded(false);
    }, 900);
  };

  const handleBuyNow = () => {
    if (!activeVariant || stock <= 0) return;
    onBuyNow(product, activeVariant, qty);
  };

  const digits = (whatsappDigits || STORE_CONFIG.whatsappDigits).replace(/\D/g, '');
  const whatsappInquiry = `https://wa.me/${digits}?text=${encodeURIComponent(
    `Hi ${STORE_CONFIG.brandName}, I want to ask about "${product.name}" (SKU: ${activeVariant?.sku || '-'}, Size: ${selectedSize}, Color: ${activeColorObj?.color || '-'}, Price: ${formatBDT(price)}).`
  )}`;

  const fabricGsmLine = [
    product.fabric ? `Fabric: ${product.fabric}` : '',
    product.gsm ? `GSM: ${product.gsm}` : '',
  ]
    .filter(Boolean)
    .join('  ·  ');

  return (
    <>
    <main
      aria-label={product.name}
      className="pm-modal-in overflow-x-clip bg-[#F6F7F9]"
    >
      {/* Integrated Page Breadcrumb & Back Bar */}
      <div className="border-b border-[#E5E9F0] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-3 py-1.5 sm:gap-3 sm:px-6 sm:py-3 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 text-xs sm:gap-2.5">
            <button
              type="button"
              onClick={() => {
                playSelectSound();
                onClose();
              }}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-[#DCE2EB] bg-[#F8FAFC] px-2 text-[11px] font-semibold text-[#141D2B] transition-colors hover:border-[#141D2B] hover:bg-[#141D2B] hover:text-white sm:h-8 sm:gap-1.5 sm:px-3 sm:text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[10.5px] text-[#6B778C] sm:text-xs">
              <button
                type="button"
                onClick={onClose}
                className="hidden shrink-0 transition-colors hover:text-[#141D2B] sm:inline"
              >
                Shop
              </button>
              <span className="hidden text-[#CBD5E1] sm:inline">/</span>
              <span className="truncate">{product.category}</span>
              <span className="text-[#CBD5E1]">/</span>
              <span className="truncate font-semibold text-[#141D2B]">{product.name}</span>
            </nav>
          </div>

          {activeVariant?.sku && (
            <span className="hidden shrink-0 font-mono text-[11px] text-[#7B8798] sm:inline">
              {activeVariant.sku}
            </span>
          )}
        </div>
      </div>

      {/* Main Seamless Product Detail Page Section */}
      <section className="mx-auto max-w-7xl bg-white sm:bg-transparent sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        <div className="flex min-w-0 flex-col bg-white sm:grid sm:grid-cols-2 sm:overflow-hidden sm:rounded-2xl sm:border sm:border-[#E5E9F0]">
          {/* Product Image Stage with Press-and-Hold Magnifying Glass Zoom */}
          <div className="relative h-[34vh] max-h-[295px] min-h-[210px] w-full min-w-0 shrink-0 border-b border-[#EEF1F5] bg-gradient-to-b from-[#F2F4F8] to-[#E6EAF0] sm:h-auto sm:max-h-none sm:min-h-[520px] sm:border-b-0">
            <ZoomableImage
              silhouette={product.silhouette}
              colorHex={activeColorObj?.colorHex || '#192334'}
              imageUrl={displayImage}
              alt={`${product.name} in ${activeColorObj?.color || ''}`}
              lensSize={160}
              zoomFactor={2.4}
              transitionKey={`${product.id}-${activeColorObj?.color || colorIdx}-${displayImage || ''}`}
            />

            {/* Top-left subtle discount / badge pill */}
            {(savings > 0 || product.badge) && (
              <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-1.5 sm:top-4 sm:left-4">
                {product.badge && (
                  <span className="rounded-md bg-[#141D2B]/90 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-xs backdrop-blur-xs">
                    {product.badge}
                  </span>
                )}
                {savings > 0 && (
                  <span className="rounded-md bg-[#F98636] px-2 py-0.5 text-[10px] font-extrabold text-[#0E1520] shadow-xs">
                    -{savings}%
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Product Details Column */}
          <div className="flex min-w-0 flex-col px-3.5 py-3 sm:p-7 lg:p-9">
            {/* 1. Category Eyebrow + Mobile SKU */}
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-medium text-[#6B778C] sm:text-xs">
              <span className="min-w-0 break-words sm:truncate">
                {product.category}
                {product.subcategory ? ` · ${product.subcategory}` : ''}
              </span>
              {activeVariant?.sku && (
                <span className="max-w-full shrink-0 truncate font-mono text-[9.5px] tracking-tight text-[#8A95A5] sm:hidden">
                  {activeVariant.sku}
                </span>
              )}
            </div>

            {/* 2. Product Name */}
            <h1 className="mt-0.5 break-words font-display text-[17.5px] leading-tight font-bold tracking-tight text-[#141D2B] sm:mt-1.5 sm:text-3xl">
              {product.name}
            </h1>

            {/* 3. Price Row + Live Stock Pill */}
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 sm:mt-3">
              <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
                <span className="font-display text-[20px] leading-none font-extrabold tracking-tight text-[#141D2B] tabular-nums sm:text-3xl">
                  {formatBDT(price)}
                </span>
                {compare && compare > price && (
                  <span className="text-xs text-[#8A95A5] line-through tabular-nums sm:text-base">
                    {formatBDT(compare)}
                  </span>
                )}
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold sm:border-0 sm:px-2.5 sm:py-1 sm:text-xs ${
                  stock === 0
                    ? 'border-red-100 bg-red-50 text-red-600'
                    : stock <= 3
                      ? 'border-orange-200/80 bg-[#FFF4EC] text-[#D96314]'
                      : 'border-emerald-200/70 bg-emerald-50 text-emerald-700'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    stock === 0
                      ? 'bg-red-500'
                      : stock <= 3
                        ? 'bg-[#F98636]'
                        : 'bg-emerald-500'
                  }`}
                />
                {stock === 0
                  ? 'Out of stock'
                  : stock <= 3
                    ? `Only ${stock} left`
                    : `${stock} in stock`}
              </span>
            </div>

            {/* 4. Color Selector */}
            <div className="mt-2.5 min-w-0 border-t border-[#EEF1F5] pt-2.5 sm:mt-5 sm:pt-4">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-semibold text-[#141D2B] sm:text-xs">
                <span className="min-w-0 break-words">
                  Color: <span className="font-medium text-[#526075]">{activeColorObj?.color}</span>
                </span>
                <span className="shrink-0 text-[10px] font-normal text-[#7B8798] tabular-nums sm:text-[11px]">
                  {product.colors.length} {product.colors.length === 1 ? 'shade' : 'shades'} ·{' '}
                  <span className={activeColorObj?.totalStock ? 'font-semibold text-emerald-700' : 'font-medium text-red-500'}>
                    {activeColorObj?.totalStock ? `${activeColorObj.totalStock} pcs` : 'Sold out'}
                  </span>
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:mt-2 sm:gap-2.5">
                {product.colors.map((c, idx) => {
                  const active = idx === colorIdx;
                  const soldOut = c.totalStock <= 0;
                  return (
                    <button
                      key={c.color}
                      type="button"
                      title={soldOut ? `${c.color} (Out of stock)` : `${c.color} (${c.totalStock} in stock)`}
                      aria-label={`Select color ${c.color}`}
                      onClick={() => handleSelectColor(idx)}
                      className={`relative h-6 w-6 rounded-full border transition-all duration-200 active:scale-90 sm:h-8 sm:w-8 ${
                        active
                          ? 'scale-105 border-white ring-2 ring-[#F98636] ring-offset-1 shadow-xs sm:scale-110'
                          : 'border-[#CBD5E1] hover:scale-105'
                      } ${soldOut ? 'opacity-45' : ''}`}
                      style={{ backgroundColor: c.colorHex }}
                    >
                      {soldOut && (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="block h-[2px] w-4 rotate-45 bg-red-500 sm:w-6" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. Premium Sizes (full-width single row on mobile) + Sleek Qty */}
            <div className="mt-2.5 flex flex-col gap-2.5 sm:mt-5 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#141D2B] sm:text-xs">
                  <span>
                    Size <span className="text-[10px] font-normal text-[#7B8798] sm:text-[10.5px]">(select fit)</span>
                  </span>
                  {selectedSize && (
                    <span className="text-[10px] font-medium text-[#526075] sm:hidden">
                      Selected: <strong className="text-[#141D2B]">{selectedSize}</strong>
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5 sm:gap-2">
                  {activeColorObj?.sizes.map((variant) => {
                    const active = variant.size === selectedSize;
                    const out = variant.stock <= 0;
                    return (
                      <button
                        key={variant.sku}
                        type="button"
                        disabled={out}
                        onClick={() => {
                          playSelectSound();
                          setSelectedSize(variant.size);
                          setQty(1);
                        }}
                        className={`relative flex min-w-[48px] max-w-full flex-col items-center justify-center overflow-hidden rounded-[9px] border px-2 py-1 leading-none transition-all duration-150 shrink-0 active:scale-[0.95] sm:min-w-[60px] sm:rounded-[10px] sm:px-3 sm:py-2 ${
                          out
                            ? 'cursor-not-allowed border-dashed border-[#D8DFE8] bg-[#F4F6F9] text-[#9AA5B4]'
                            : active
                              ? 'border-[#141D2B] bg-gradient-to-b from-[#1E2A3D] to-[#0F172A] text-white shadow-[0_4px_12px_rgba(20,29,43,0.22)]'
                              : 'border-[#DCE2EB] bg-white text-[#141D2B] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-[#F98636] hover:bg-[#FFFBF7]'
                        }`}
                        title={out ? `${variant.size} — Sold out` : `${variant.size} — ${variant.stock} available`}
                      >
                        <span className={`max-w-full break-words text-center text-[11px] font-bold tracking-wide sm:text-xs ${out ? 'line-through decoration-[#B0BAC7]' : ''}`}>
                          {variant.size}
                        </span>
                        <span
                          className={`mt-1 font-mono text-[8.5px] font-semibold tracking-tight tabular-nums sm:text-[9.5px] ${
                            out
                              ? 'text-[#9AA5B4]'
                              : active
                                ? 'text-[#FDB378]'
                                : variant.stock <= 3
                                  ? 'text-[#DF6717]'
                                  : 'text-emerald-700'
                          }`}
                        >
                          {out ? 'Out' : `${variant.stock} left`}
                        </span>
                        {active && !out && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-2 bottom-0 h-[2px] rounded-t-full bg-[#F98636]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between border-t border-[#F1F5F9] pt-2 sm:block sm:border-t-0 sm:pt-0">
                <div className="text-[11px] font-semibold text-[#141D2B] sm:text-right sm:text-xs">
                  Qty
                  {stock > 0 && (
                    <span className="ml-1.5 text-[10px] font-normal text-[#7B8798] sm:hidden">
                      ({stock} available)
                    </span>
                  )}
                </div>
                <div className="flex items-center rounded-lg border border-[#DCE2EB] bg-[#F8FAFC] shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:mt-1.5">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="flex h-8 w-8 items-center justify-center text-[#141D2B] transition-colors hover:bg-[#E8EDF3] sm:h-9 sm:w-9"
                  >
                    <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  </button>
                  <span className="w-7 text-center font-mono text-xs font-bold tabular-nums sm:w-8 sm:text-sm sm:font-semibold">
                    {qty}
                  </span>
                  <button
                    type="button"
                    disabled={qty >= stock}
                    onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
                    aria-label="Increase quantity"
                    className="flex h-8 w-8 items-center justify-center text-[#141D2B] transition-colors hover:bg-[#E8EDF3] disabled:opacity-40 sm:h-9 sm:w-9"
                  >
                    <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* 6. Clean Borderless Fabric & GSM Line */}
            {fabricGsmLine && (
              <p className="mt-2.5 break-words text-[11px] leading-snug text-[#465468] sm:mt-4 sm:text-[13px]">
                <span className="font-semibold text-[#141D2B]">{fabricGsmLine}</span>
              </p>
            )}

            {/* 7. Product Description */}
            {product.description && (
              <p className="mt-1 break-words text-[11.5px] leading-snug text-[#526075] sm:mt-2 sm:text-[13.5px] sm:leading-relaxed">
                {product.description}
              </p>
            )}

            {/* Inline Actions + Message / Support Section (compact & auto-adjusting for Mobile & Desktop) */}
            <div className="@container mt-auto pt-3 sm:pt-6">
              <div className="grid grid-cols-1 gap-1.5 @[205px]:grid-cols-2 @[205px]:gap-2 sm:gap-3">
                <button
                  type="button"
                  disabled={stock <= 0}
                  onClick={handleAdd}
                  className={`pm-btn-shine flex h-[36px] w-full min-w-0 items-center justify-center gap-1 rounded-[9px] border px-2 text-[11px] font-bold tracking-wide whitespace-nowrap sm:h-11 sm:gap-2 sm:rounded-lg sm:px-4 sm:text-xs ${
                    added
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : stock <= 0
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                        : 'border-[#141D2B] bg-[#141D2B] text-white hover:bg-[#233047]'
                  }`}
                >
                  {added ? (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 pm-check-pop" />
                      <span className="truncate">Added!</span>
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                      <span className="truncate">Add to Cart</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={stock <= 0}
                  onClick={handleBuyNow}
                  className={`pm-btn-shine flex h-[36px] w-full min-w-0 items-center justify-center gap-1 rounded-[9px] px-2 text-[11px] font-bold tracking-wide whitespace-nowrap shadow-[0_3px_10px_rgba(249,134,54,0.24)] sm:h-11 sm:gap-2 sm:rounded-lg sm:px-4 sm:text-xs sm:shadow-sm ${
                    stock <= 0
                      ? 'cursor-not-allowed bg-slate-200 text-slate-500 shadow-none'
                      : 'bg-[#F98636] text-[#0E1520] hover:bg-[#E26E1F] hover:text-white'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                  <span className="truncate">Buy Now</span>
                </button>
              </div>

              <a
                href={whatsappInquiry}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex h-[34px] w-full min-w-0 items-center justify-center gap-1.5 rounded-[9px] border border-[#D5DCE6] bg-[#F8FAFC] px-2.5 text-[11px] font-semibold text-[#141D2B] transition-colors hover:border-[#141D2B] hover:bg-[#F6F7F9] sm:mt-3 sm:h-10 sm:gap-2 sm:rounded-lg sm:bg-white sm:text-xs"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0 text-emerald-600 sm:h-4 sm:w-4" />
                <span className="truncate">Message / Support · {STORE_CONFIG.phoneDisplay}</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Related Products / You May Also Like Section (seamless full-page section) */}
      {relatedProducts.length > 0 && (
        <section
          aria-label="Related Products"
          className="border-t border-[#E5E9F0] bg-[#F6F7F9] px-3.5 py-5 sm:border-t-0 sm:px-6 sm:pt-2 sm:pb-10 lg:px-8"
        >
          <div className="mx-auto max-w-7xl">
            <div className="flex items-end justify-between gap-2 border-b border-[#E5E9F0] pb-2.5 sm:pb-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wider text-[#E26E1F] uppercase sm:text-[11px]">
                  <span className="pm-neon-dot h-1.5 w-1.5 rounded-full bg-[#F98636]" aria-hidden="true" />
                  You May Also Like
                </div>
                <h2 className="mt-0.5 font-display text-lg font-bold tracking-tight text-[#141D2B] sm:text-2xl">
                  Related Products
                </h2>
              </div>
              <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#526075] tabular-nums">
                {relatedProducts.length}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:gap-4 lg:grid-cols-4 lg:gap-5">
              {relatedProducts.map((rel) => {
                const firstAvailColor =
                  rel.colors.find((c) => c.totalStock > 0) || rel.colors[0];
                const defaultVariant =
                  firstAvailColor?.sizes.find((v) => v.stock > 0) || firstAvailColor?.sizes[0];
                const relImg = firstAvailColor?.imageUrl || rel.defaultImageUrl;
                const relHex = firstAvailColor?.colorHex || '#192334';
                const relPrice = defaultVariant?.sellPrice ?? rel.minPrice;
                const relOut = !defaultVariant || defaultVariant.stock <= 0;
                const relSavings =
                  rel.compareAtPrice && rel.compareAtPrice > relPrice
                    ? Math.round(((rel.compareAtPrice - relPrice) / rel.compareAtPrice) * 100)
                    : 0;

                return (
                  <article
                    key={rel.id}
                    className="pm-neon-card flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#E5E9F0] bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        playSelectSound();
                        onSelectProduct?.(rel);
                      }}
                      className="group relative aspect-[4/5] w-full overflow-hidden bg-[#ECEFF3] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F98636]"
                    >
                      <GarmentVisual
                        silhouette={rel.silhouette}
                        colorHex={relHex}
                        imageUrl={relImg}
                        alt={rel.name}
                        className="transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      {relSavings > 0 && (
                        <span className="pointer-events-none absolute top-1.5 left-1.5 z-10 rounded bg-[#F98636] px-1.5 py-0.5 text-[9px] font-extrabold text-[#0E1520] shadow-2xs sm:top-2.5 sm:left-2.5 sm:text-[10px]">
                          -{relSavings}%
                        </span>
                      )}
                      {rel.totalStock <= 0 && (
                        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-white/60 text-[10.5px] font-bold text-[#141D2B]">
                          Out of Stock
                        </div>
                      )}
                    </button>

                    <div className="flex flex-1 flex-col p-2.5 sm:p-3.5">
                      <div className="truncate text-[9.5px] font-medium text-[#6B778C] sm:text-[11px]">
                        {rel.subcategory || rel.category}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          playSelectSound();
                          onSelectProduct?.(rel);
                        }}
                        className="mt-0.5 line-clamp-2 min-h-[2.45em] text-left font-display text-[12px] leading-snug font-semibold text-[#141D2B] transition-colors hover:text-[#E26E1F] sm:mt-1 sm:line-clamp-1 sm:min-h-0 sm:text-sm"
                      >
                        {rel.name}
                      </button>

                      <div className="mt-auto pt-2 sm:pt-3">
                        <div className="flex flex-wrap items-baseline gap-1 sm:gap-1.5">
                          <span className="font-display text-[13px] font-bold text-[#141D2B] tabular-nums sm:text-base">
                            {formatBDT(relPrice)}
                          </span>
                          {rel.compareAtPrice && rel.compareAtPrice > relPrice && (
                            <span className="text-[10px] text-[#7B8798] line-through tabular-nums sm:text-xs">
                              {formatBDT(rel.compareAtPrice)}
                            </span>
                          )}
                        </div>

                        <div className="@container mt-2 sm:mt-2.5">
                          <div className="flex flex-col-reverse gap-1.5 @[188px]:grid @[188px]:grid-cols-2 @[188px]:gap-1.5">
                            <button
                              type="button"
                              disabled={relOut}
                              onClick={() => defaultVariant && onAddToCart(rel, defaultVariant, 1)}
                              className="pm-btn-shine inline-flex h-[34px] w-full min-w-0 items-center justify-center gap-1 rounded-lg border border-[#141D2B] bg-white px-2 text-[10.5px] font-bold tracking-wide text-[#141D2B] transition-colors hover:bg-[#141D2B] hover:text-white disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap min-[380px]:text-[11px] sm:h-9 sm:border-transparent sm:bg-[#141D2B] sm:px-1.5 sm:text-[11px] sm:font-semibold sm:text-white sm:hover:bg-[#233047]"
                            >
                              <ShoppingCart className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                              <span className="truncate">Add to Cart</span>
                            </button>
                            <button
                              type="button"
                              disabled={relOut}
                              onClick={() => defaultVariant && onBuyNow(rel, defaultVariant, 1)}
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
              })}
            </div>
          </div>
        </section>
      )}

    </main>
    </>
  );
}
