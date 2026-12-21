import { useState, useEffect } from 'react';
import { X, ShoppingCart, MessageCircle, Check, Minus, Plus, Zap } from 'lucide-react';
import { Product, ProductVariant } from '../types/store';
import { formatBDT } from '../lib/sheets';
import { STORE_CONFIG } from '../config';
import { playSelectSound } from '../lib/sounds';
import ZoomableImage from './ZoomableImage';

interface ProductModalProps {
  product: Product | null;
  whatsappDigits?: string;
  onClose: () => void;
  onAddToCart: (product: Product, variant: ProductVariant, qty: number) => void;
  onBuyNow: (product: Product, variant: ProductVariant, qty: number) => void;
}

export default function ProductModal({
  product,
  whatsappDigits,
  onClose,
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1520]/68 p-3 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={onClose}
    >
      <div
        className="pm-modal-in relative flex max-h-[90vh] w-full max-w-[400px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[92vh] sm:max-w-4xl sm:grid sm:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product view"
          className="absolute top-3 right-3 z-30 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/80 bg-white/92 text-[#141D2B] shadow-md backdrop-blur-xs transition-all hover:scale-105 hover:bg-[#141D2B] hover:text-white sm:top-3.5 sm:right-3.5 sm:h-9 sm:w-9"
        >
          <X className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
        </button>

        {/* Scrollable Body on Mobile / Left Column on Desktop */}
        <div className="flex flex-1 flex-col overflow-y-auto sm:contents">
          {/* Square Priority Image Stage with Press-and-Hold Zoom & Smooth Color Swap */}
          <div className="relative aspect-square w-full shrink-0 bg-gradient-to-b from-[#F2F4F8] to-[#E6EAF0] sm:aspect-auto sm:min-h-[500px]">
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
              <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-1.5">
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

            {/* Bottom-left active color pill indicator */}
            {activeColorObj?.color && (
              <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-[#141D2B] shadow-xs backdrop-blur-xs">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: activeColorObj.colorHex }}
                />
                <span>{activeColorObj.color}</span>
              </div>
            )}
          </div>

          {/* Right Column / Organized Mobile Details */}
          <div className="flex flex-col p-4 pb-3 sm:max-h-[92vh] sm:overflow-y-auto sm:p-7">
            {/* 1. Category Eyebrow + SKU */}
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#6B778C]">
              <span className="truncate">
                {product.category} · {product.subcategory}
              </span>
              {activeVariant?.sku && (
                <span className="shrink-0 font-mono text-[10px] text-[#7B8798]">
                  {activeVariant.sku}
                </span>
              )}
            </div>

            {/* 2. Product Name */}
            <h2 className="mt-1 font-display text-lg leading-snug font-bold tracking-tight text-[#141D2B] sm:mt-1.5 sm:text-2xl">
              {product.name}
            </h2>

            {/* 3. Price Row + Live Stock Pill */}
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-xl font-extrabold text-[#141D2B] tabular-nums sm:text-2xl">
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
            <div className="mt-3.5 border-t border-[#F1F4F8] pt-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#141D2B] sm:text-xs">
                <span>
                  Color: <span className="font-medium text-[#526075]">{activeColorObj?.color}</span>
                </span>
                <span className="text-[10px] font-normal text-[#7B8798]">
                  {product.colors.length} {product.colors.length === 1 ? 'shade' : 'shades'}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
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
                      className={`relative h-7 w-7 rounded-full border transition-all duration-200 active:scale-90 sm:h-8 sm:w-8 ${
                        active
                          ? 'scale-110 border-[#F98636] ring-2 ring-[#F98636]/45 shadow-sm'
                          : 'border-[#CBD5E1] hover:scale-105'
                      } ${soldOut ? 'opacity-45' : ''}`}
                      style={{ backgroundColor: c.colorHex }}
                    >
                      {soldOut && (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="block h-[2px] w-6 rotate-45 bg-red-500" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. Sizes + Qty on Same Clean Compact Row */}
            <div className="mt-3.5 flex items-end justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold text-[#141D2B] sm:text-xs">Size</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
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
                        className={`min-w-[38px] rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 active:scale-95 sm:min-w-[44px] sm:py-2 sm:text-xs ${
                          out
                            ? 'cursor-not-allowed border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8] line-through'
                            : active
                              ? 'border-[#141D2B] bg-[#141D2B] text-white shadow-sm'
                              : 'border-[#D5DCE6] bg-white text-[#141D2B] hover:border-[#F98636]'
                        }`}
                        title={out ? `${variant.size} — Sold out` : `${variant.size} — ${variant.stock} available`}
                      >
                        {variant.size}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="shrink-0">
                <div className="text-right text-[11px] font-semibold text-[#141D2B] sm:text-xs">
                  Qty
                </div>
                <div className="mt-1.5 flex items-center rounded-lg border border-[#D5DCE6] bg-[#F8FAFC]">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="flex h-8 w-8 items-center justify-center text-[#141D2B] transition-colors hover:bg-[#E8EDF3] sm:h-9 sm:w-9"
                  >
                    <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  </button>
                  <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums sm:w-8 sm:text-sm">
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

            {/* 6. Fabric & GSM (Full Readable Text, Zero Truncation) */}
            <div className="mt-3.5 grid grid-cols-1 gap-2 rounded-xl border border-[#E5E9F0] bg-[#F8FAFC] p-2.5 text-[11px] sm:grid-cols-2 sm:gap-3 sm:p-3 sm:text-xs">
              <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start sm:gap-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B778C]">
                  Fabric
                </span>
                <span className="text-right font-semibold text-[#141D2B] sm:text-left">
                  {product.fabric || 'Premium Cotton'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[#E5E9F0] pt-2 sm:flex-col sm:items-start sm:gap-0.5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B778C]">
                  GSM
                </span>
                <span className="font-mono font-semibold text-[#141D2B]">
                  {product.gsm || 'Standard'}
                </span>
              </div>
            </div>

            {/* 7. Product Description */}
            {product.description && (
              <p className="mt-3 text-xs leading-relaxed text-[#465468] sm:text-[13px]">
                {product.description}
              </p>
            )}

            {/* Desktop Inline Actions (hidden on mobile where sticky footer sits cleanly) */}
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

        {/* Sticky Compact Mobile Action Bar */}
        <div className="shrink-0 border-t border-[#E5E9F0] bg-white/96 p-3 backdrop-blur-sm sm:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={stock <= 0}
              onClick={handleAdd}
              className={`pm-btn-shine flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-bold whitespace-nowrap ${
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
              className={`pm-btn-shine flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold whitespace-nowrap shadow-sm ${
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
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D5DCE6] bg-white text-emerald-600 transition-colors hover:border-emerald-600 hover:bg-emerald-50"
            >
              <MessageCircle className="h-4.5 w-4.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
