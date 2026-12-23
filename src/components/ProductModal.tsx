import { useState, useEffect, useMemo, useRef } from 'react';
import { X, ShoppingCart, MessageCircle, Check, Minus, Plus, Zap } from 'lucide-react';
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
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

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
    // Smoothly scroll back to top when switching between related products
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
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
    onClose();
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1520]/68 p-2.5 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={onClose}
    >
      <div
        className="pm-modal-in relative flex max-h-[92vh] w-full max-w-[400px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-w-4xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Close Button (always pinned at top-right while scrolling) */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product view"
          className="absolute top-2.5 right-2.5 z-30 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/80 bg-white/95 text-[#141D2B] shadow-md backdrop-blur-xs transition-all hover:scale-105 hover:bg-[#141D2B] hover:text-white sm:top-3.5 sm:right-3.5 sm:h-9 sm:w-9"
        >
          <X className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
        </button>

        {/* Scrollable Modal Body — 1st screen fits pic + details; scroll down for Related Products */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto overscroll-contain">
          {/* Primary Product Split */}
          <div className="flex flex-col sm:grid sm:grid-cols-2">
            {/* Image Stage — compact tall balance on mobile so pic + details fit on ONE screen */}
            <div className="relative h-[34vh] max-h-[275px] min-h-[205px] w-full shrink-0 bg-gradient-to-b from-[#F2F4F8] to-[#E6EAF0] sm:h-auto sm:max-h-none sm:min-h-[470px]">
              <ZoomableImage
                silhouette={product.silhouette}
                colorHex={activeColorObj?.colorHex || '#192334'}
                imageUrl={displayImage}
                alt={`${product.name} in ${activeColorObj?.color || ''}`}
                lensSize={156}
                zoomFactor={2.4}
                transitionKey={`${product.id}-${activeColorObj?.color || colorIdx}-${displayImage || ''}`}
              />

              {/* Top-left subtle discount / badge pill */}
              {(savings > 0 || product.badge) && (
                <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5 sm:top-3 sm:left-3">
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

              {/* Bottom-left active color indicator */}
              {activeColorObj?.color && (
                <div className="pointer-events-none absolute bottom-2 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-[#141D2B] shadow-xs backdrop-blur-xs sm:bottom-2.5 sm:px-2.5 sm:py-1">
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: activeColorObj.colorHex }}
                  />
                  <span>{activeColorObj.color}</span>
                </div>
              )}
            </div>

            {/* Right Column / Organized Compact Mobile Details */}
            <div className="flex flex-col p-3.5 pb-3 sm:p-7">
              {/* 1. Category Eyebrow + SKU (padded right on desktop so Close X never overlaps!) */}
              <div className="flex items-center justify-between gap-2 text-[10px] font-medium text-[#6B778C] sm:pr-11 sm:text-[11px]">
                <span className="truncate">
                  {product.category}
                  {product.subcategory ? ` · ${product.subcategory}` : ''}
                </span>
                {activeVariant?.sku && (
                  <span className="shrink-0 font-mono text-[10px] text-[#7B8798]">
                    {activeVariant.sku}
                  </span>
                )}
              </div>

              {/* 2. Product Name */}
              <h2 className="mt-0.5 font-display text-[17px] leading-snug font-bold tracking-tight text-[#141D2B] sm:mt-1.5 sm:pr-8 sm:text-2xl">
                {product.name}
              </h2>

              {/* 3. Price Row + Live Stock Pill */}
              <div className="mt-1 flex items-center justify-between gap-2 sm:mt-2">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-lg font-extrabold text-[#141D2B] tabular-nums sm:text-2xl">
                    {formatBDT(price)}
                  </span>
                  {compare && compare > price && (
                    <span className="text-xs text-[#7B8798] line-through tabular-nums sm:text-sm">
                      {formatBDT(compare)}
                    </span>
                  )}
                </div>

                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold sm:text-xs ${
                    stock === 0
                      ? 'bg-red-50 text-red-600'
                      : stock <= 3
                        ? 'bg-[#FFF4EC] text-[#E26E1F]'
                        : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {stock === 0
                    ? 'Out of stock'
                    : stock <= 3
                      ? `Only ${stock} left`
                      : `${stock} in stock`}
                </span>
              </div>

              {/* 4. Color Selector */}
              <div className="mt-2.5 border-t border-[#F1F4F8] pt-2 sm:mt-3.5 sm:pt-3">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#141D2B] sm:text-xs">
                  <span>
                    Color: <span className="font-medium text-[#526075]">{activeColorObj?.color}</span>
                  </span>
                  <span className="text-[10px] font-normal text-[#7B8798] tabular-nums">
                    {product.colors.length} {product.colors.length === 1 ? 'shade' : 'shades'} ·{' '}
                    <span className={activeColorObj?.totalStock ? 'text-emerald-700 font-medium' : 'text-red-500 font-medium'}>
                      {activeColorObj?.totalStock ? `${activeColorObj.totalStock} pcs` : 'Sold out'}
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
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
                            ? 'scale-110 border-[#F98636] ring-2 ring-[#F98636]/45 shadow-sm'
                            : 'border-[#CBD5E1] hover:scale-105'
                        } ${soldOut ? 'opacity-45' : ''}`}
                        style={{ backgroundColor: c.colorHex }}
                      >
                        {soldOut && (
                          <span className="absolute inset-0 flex items-center justify-center">
                            <span className="block h-[2px] w-5 rotate-45 bg-red-500 sm:w-6" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Sizes (with live available count per size) + Qty on Same Compact Row */}
              <div className="mt-2.5 flex items-end justify-between gap-2.5 sm:mt-3.5 sm:gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-[#141D2B] sm:text-xs">
                    Size <span className="text-[10px] font-normal text-[#7B8798]">(stock available)</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5 sm:mt-1.5">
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
                          className={`flex min-w-[38px] flex-col items-center justify-center rounded-lg border px-2 py-1 leading-tight transition-all whitespace-nowrap shrink-0 active:scale-95 sm:min-w-[48px] sm:px-2.5 sm:py-1.5 ${
                            out
                              ? 'cursor-not-allowed border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8]'
                              : active
                                ? 'border-[#141D2B] bg-[#141D2B] text-white shadow-sm'
                                : 'border-[#D5DCE6] bg-white text-[#141D2B] hover:border-[#F98636]'
                          }`}
                          title={out ? `${variant.size} — Sold out` : `${variant.size} — ${variant.stock} available`}
                        >
                          <span className={`text-[11px] font-bold sm:text-xs ${out ? 'line-through' : ''}`}>
                            {variant.size}
                          </span>
                          <span
                            className={`font-mono text-[9px] font-medium tabular-nums sm:text-[9.5px] ${
                              out
                                ? 'text-[#94A3B8]'
                                : active
                                  ? 'text-[#FBA15E]'
                                  : variant.stock <= 3
                                    ? 'text-[#E26E1F]'
                                    : 'text-emerald-700'
                            }`}
                          >
                            {out ? 'Out' : `${variant.stock} left`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="shrink-0">
                  <div className="text-right text-[11px] font-semibold text-[#141D2B] sm:text-xs">
                    Qty
                  </div>
                  <div className="mt-1 flex items-center rounded-lg border border-[#D5DCE6] bg-[#F8FAFC] sm:mt-1.5">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-7 w-7 items-center justify-center text-[#141D2B] transition-colors hover:bg-[#E8EDF3] sm:h-9 sm:w-9"
                    >
                      <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono text-xs font-semibold tabular-nums sm:w-8 sm:text-sm">
                      {qty}
                    </span>
                    <button
                      type="button"
                      disabled={qty >= stock}
                      onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
                      aria-label="Increase quantity"
                      className="flex h-7 w-7 items-center justify-center text-[#141D2B] transition-colors hover:bg-[#E8EDF3] disabled:opacity-40 sm:h-9 sm:w-9"
                    >
                      <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 6. Clean Borderless Fabric & GSM Line (no box/table!) */}
              {fabricGsmLine && (
                <p className="mt-2.5 text-[11px] leading-snug text-[#465468] sm:mt-3.5 sm:text-xs">
                  <span className="font-medium text-[#141D2B]">{fabricGsmLine}</span>
                </p>
              )}

              {/* 7. Product Description */}
              {product.description && (
                <p className="mt-1 text-[11px] leading-snug text-[#526075] sm:mt-2 sm:text-[13px] sm:leading-relaxed">
                  {product.description}
                </p>
              )}

              {/* Desktop Inline Actions */}
              <div className="mt-auto hidden pt-4 sm:block">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={stock <= 0}
                    onClick={handleAdd}
                    className={`pm-btn-shine flex h-11 items-center justify-center gap-2 rounded-lg border px-4 text-xs font-bold tracking-wide whitespace-nowrap ${
                      added
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : stock <= 0
                          ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                          : 'border-[#141D2B] bg-[#141D2B] text-white hover:bg-[#233047]'
                    }`}
                  >
                    {added ? (
                      <>
                        <Check className="h-4 w-4 pm-check-pop" /> Added!
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="h-4 w-4" /> Add to Cart
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={stock <= 0}
                    onClick={handleBuyNow}
                    className={`pm-btn-shine flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-xs font-bold tracking-wide whitespace-nowrap shadow-sm ${
                      stock <= 0
                        ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                        : 'bg-[#F98636] text-[#0E1520] hover:bg-[#E26E1F] hover:text-white'
                    }`}
                  >
                    <Zap className="h-4 w-4 shrink-0" />
                    <span>Buy Now</span>
                  </button>
                </div>

                <a
                  href={whatsappInquiry}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2.5 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#D5DCE6] text-xs font-semibold text-[#141D2B] transition-colors hover:border-[#141D2B] hover:bg-[#F6F7F9]"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  Ask on WhatsApp ({STORE_CONFIG.phoneDisplay})
                </a>
              </div>
            </div>
          </div>

          {/* Related Products / You May Also Like (compact 2-col on mobile, 3-4 col on desktop) */}
          {relatedProducts.length > 0 && (
            <section
              aria-label="Related Products"
              className="border-t border-[#E5E9F0] bg-[#F8FAFC] px-3 pt-3.5 pb-4 sm:px-7 sm:py-6"
            >
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#E26E1F] uppercase sm:text-[11px]">
                    <span className="pm-neon-dot h-1.5 w-1.5 rounded-full bg-[#F98636]" aria-hidden="true" />
                    You May Also Like
                  </div>
                  <h3 className="mt-0.5 font-display text-[15px] font-bold tracking-tight text-[#141D2B] sm:text-lg">
                    Related Products
                  </h3>
                </div>
                <span className="rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#526075] tabular-nums">
                  {relatedProducts.length}
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:mt-3.5 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4">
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
                          <span className="pointer-events-none absolute top-1.5 left-1.5 z-10 rounded bg-[#F98636] px-1.5 py-0.5 text-[9px] font-extrabold text-[#0E1520] shadow-2xs">
                            -{relSavings}%
                          </span>
                        )}
                        {rel.totalStock <= 0 && (
                          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-white/60 text-[10px] font-bold text-[#141D2B]">
                            Out of Stock
                          </div>
                        )}
                      </button>

                      <div className="flex flex-1 flex-col p-2 sm:p-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            playSelectSound();
                            onSelectProduct?.(rel);
                          }}
                          className="line-clamp-2 min-h-[2.45em] text-left font-display text-[11.5px] leading-snug font-semibold text-[#141D2B] transition-colors hover:text-[#E26E1F] sm:text-xs"
                        >
                          {rel.name}
                        </button>

                        <div className="mt-1 flex flex-wrap items-baseline gap-1">
                          <span className="font-display text-[12px] font-bold text-[#141D2B] tabular-nums sm:text-[13px]">
                            {formatBDT(relPrice)}
                          </span>
                          {rel.compareAtPrice && rel.compareAtPrice > relPrice && (
                            <span className="text-[9.5px] text-[#7B8798] line-through tabular-nums sm:text-[10.5px]">
                              {formatBDT(rel.compareAtPrice)}
                            </span>
                          )}
                        </div>

                        <div className="mt-auto flex flex-col gap-1 pt-2">
                          <button
                            type="button"
                            disabled={relOut}
                            onClick={() => defaultVariant && onAddToCart(rel, defaultVariant, 1)}
                            className="pm-btn-shine inline-flex h-7 w-full items-center justify-center gap-1 rounded-md border border-[#141D2B] bg-white px-1.5 text-[10px] font-bold text-[#141D2B] transition-colors hover:bg-[#141D2B] hover:text-white disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                          >
                            <ShoppingCart className="h-2.5 w-2.5 shrink-0" />
                            <span>Add to Cart</span>
                          </button>
                          <button
                            type="button"
                            disabled={relOut}
                            onClick={() => {
                              if (!defaultVariant) return;
                              onBuyNow(rel, defaultVariant, 1);
                              onClose();
                            }}
                            className="pm-btn-shine inline-flex h-7 w-full items-center justify-center gap-1 rounded-md bg-[#F98636] px-1.5 text-[10px] font-bold text-[#0E1520] hover:bg-[#E26E1F] hover:text-white disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                          >
                            <Zap className="h-2.5 w-2.5 shrink-0" />
                            <span>Buy Now</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Compact Mobile Action Bar */}
        <div className="shrink-0 border-t border-[#E5E9F0] bg-white/96 p-2.5 backdrop-blur-sm sm:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={stock <= 0}
              onClick={handleAdd}
              className={`pm-btn-shine flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-bold whitespace-nowrap ${
                added
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : stock <= 0
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                    : 'border-[#141D2B] bg-[#141D2B] text-white'
              }`}
            >
              {added ? (
                <>
                  <Check className="h-3.5 w-3.5 pm-check-pop" /> Added!
                </>
              ) : (
                <>
                  <ShoppingCart className="h-3.5 w-3.5" /> Add to Cart
                </>
              )}
            </button>

            <button
              type="button"
              disabled={stock <= 0}
              onClick={handleBuyNow}
              className={`pm-btn-shine flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold whitespace-nowrap shadow-sm ${
                stock <= 0
                  ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                  : 'bg-[#F98636] text-[#0E1520]'
              }`}
            >
              <Zap className="h-3.5 w-3.5 shrink-0" />
              <span>Buy Now</span>
            </button>

            <a
              href={whatsappInquiry}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Ask on WhatsApp (${STORE_CONFIG.phoneDisplay})`}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D5DCE6] bg-white text-emerald-600 transition-colors hover:border-emerald-600 hover:bg-emerald-50"
            >
              <MessageCircle className="h-4.5 w-4.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
