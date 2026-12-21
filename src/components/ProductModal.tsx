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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1520]/65 p-2.5 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={onClose}
    >
      <div
        className="pm-modal-in relative grid max-h-[88vh] w-full max-w-4xl grid-cols-[43%_57%] overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[92vh] sm:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product view"
          className="absolute top-2.5 right-2.5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#141D2B] shadow-sm transition-colors hover:bg-[#141D2B] hover:text-white sm:top-3.5 sm:right-3.5 sm:h-9 sm:w-9"
        >
          <X className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
        </button>

        {/* Left: Product Image Stage with Press-and-Hold Magnifying Glass */}
        <div className="relative h-full min-h-[290px] w-full bg-[#ECEFF3] sm:min-h-[500px]">
          <ZoomableImage
            silhouette={product.silhouette}
            colorHex={activeColorObj?.colorHex || '#192334'}
            imageUrl={displayImage}
            alt={`${product.name} in ${activeColorObj?.color || ''}`}
            lensSize={156}
            zoomFactor={2.4}
          />
        </div>

        {/* Right: Compact Details & Purchase Controls (fits cleanly beside picture on mobile) */}
        <div className="flex max-h-[88vh] min-w-0 flex-col overflow-y-auto p-3.5 pr-3 sm:max-h-[92vh] sm:p-8">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pr-7 text-[10px] font-medium text-[#526075] sm:gap-2 sm:pr-0 sm:text-[12px]">
            <span className="truncate">{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.subcategory}</span>
            {activeVariant?.sku && (
              <>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden font-mono text-[11px] sm:inline">{activeVariant.sku}</span>
              </>
            )}
          </div>

          <h2 className="mt-1.5 pr-6 font-display text-base leading-tight font-bold tracking-tight text-[#141D2B] sm:mt-2 sm:pr-0 sm:text-3xl">
            {product.name}
          </h2>

          <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5 sm:mt-3 sm:gap-3">
            <span className="font-display text-lg font-bold text-[#141D2B] tabular-nums sm:text-2xl">
              {formatBDT(price)}
            </span>
            {compare && compare > price && (
              <>
                <span className="text-[11px] text-[#6B778C] line-through tabular-nums sm:text-sm">
                  {formatBDT(compare)}
                </span>
                <span className="text-[10px] font-semibold text-[#E26E1F] sm:text-xs">
                  -{savings}%
                </span>
              </>
            )}
          </div>

          <p className="mt-1.5 text-[11px] leading-snug text-[#465468] sm:mt-3 sm:text-sm sm:leading-relaxed">
            {product.description}
          </p>

          <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg border border-[#E5E9F0] bg-[#F8FAFC] p-2 text-[10px] sm:mt-3 sm:gap-2.5 sm:rounded-xl sm:p-3 sm:text-xs">
            <div className="min-w-0">
              <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B778C] sm:text-[10px]">
                Fabric
              </div>
              <div className="mt-0.5 truncate font-semibold text-[#141D2B]">
                {product.fabric || 'Premium Cotton'}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B778C] sm:text-[10px]">
                GSM
              </div>
              <div className="mt-0.5 truncate font-mono font-semibold text-[#141D2B]">
                {product.gsm || 'Standard'}
              </div>
            </div>
          </div>

          {/* Color Swatches */}
          <div className="mt-2.5 sm:mt-4">
            <div className="text-[10px] font-semibold text-[#141D2B] sm:text-xs">
              Color: <span className="font-normal text-[#526075]">{activeColorObj?.color}</span>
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
                    className={`relative h-6 w-6 rounded-full border transition-transform sm:h-8 sm:w-8 ${
                      active
                        ? 'scale-105 border-[#F98636] ring-2 ring-[#F98636]/40'
                        : 'border-[#CBD5E1] hover:scale-105'
                    } ${soldOut ? 'opacity-45' : ''}`}
                    style={{ backgroundColor: c.colorHex }}
                  >
                    {soldOut && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="block h-[2px] w-5 rotate-45 bg-red-500 sm:w-7" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Per-Size Selector with exact live Stock */}
          <div className="mt-2.5 sm:mt-4">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-[#141D2B] sm:text-xs">Sizes</span>
              <span
                className={`text-[10px] font-semibold sm:text-xs ${
                  stock === 0
                    ? 'text-red-600'
                    : stock <= 3
                      ? 'text-[#E26E1F]'
                      : 'text-emerald-700'
                }`}
              >
                {stock === 0
                  ? 'Sold out'
                  : stock <= 3
                    ? `${stock} left`
                    : `${stock} in stock`}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap gap-1 sm:mt-2 sm:gap-2">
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
                    className={`relative min-w-[34px] rounded-md border px-2 py-1 text-[10px] font-semibold transition-all whitespace-nowrap shrink-0 active:scale-95 sm:min-w-[54px] sm:rounded-lg sm:px-3 sm:py-2 sm:text-xs ${
                      out
                        ? 'cursor-not-allowed border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8] line-through'
                        : active
                          ? 'border-[#141D2B] bg-[#141D2B] text-white shadow-sm'
                          : 'border-[#D5DCE6] bg-white text-[#141D2B] hover:border-[#141D2B]'
                    }`}
                    title={out ? `${variant.size} — Sold out` : `${variant.size} — ${variant.stock} available`}
                  >
                    {variant.size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity Row */}
          <div className="mt-3 flex items-center justify-between gap-2 sm:mt-5 sm:gap-3">
            <span className="text-[10px] font-semibold text-[#141D2B] sm:text-xs">Qty</span>
            <div className="flex items-center rounded-md border border-[#D5DCE6] bg-[#F8FAFC] sm:rounded-lg">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-7 w-7 items-center justify-center text-[#141D2B] hover:bg-[#E8EDF3] sm:h-9 sm:w-9"
              >
                <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </button>
              <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums sm:w-9 sm:text-sm">
                {qty}
              </span>
              <button
                type="button"
                disabled={qty >= stock}
                onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
                aria-label="Increase quantity"
                className="flex h-7 w-7 items-center justify-center text-[#141D2B] hover:bg-[#E8EDF3] disabled:opacity-40 sm:h-9 sm:w-9"
              >
                <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </button>
            </div>
          </div>

          {/* Premium Animated Add to Cart + Buy Now Action Buttons */}
          <div className="mt-3 grid grid-cols-1 gap-1.5 sm:mt-4 sm:grid-cols-2 sm:gap-2.5">
            <button
              type="button"
              disabled={stock <= 0}
              onClick={handleAdd}
              className={`pm-btn-shine flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2 text-[11px] font-bold tracking-wide whitespace-nowrap sm:h-12 sm:gap-2 sm:px-4 sm:text-xs ${
                added
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : stock <= 0
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                    : 'border-[#141D2B] bg-[#141D2B] text-white hover:bg-[#233047]'
              }`}
            >
              {added ? (
                <>
                  <Check className="h-3.5 w-3.5 pm-check-pop sm:h-4 sm:w-4" /> Added!
                </>
              ) : (
                <>
                  <ShoppingCart className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Add to Cart
                </>
              )}
            </button>

            <button
              type="button"
              disabled={stock <= 0}
              onClick={handleBuyNow}
              className={`pm-btn-shine flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-bold tracking-wide whitespace-nowrap shadow-sm sm:h-12 sm:gap-2 sm:px-4 sm:text-xs ${
                stock <= 0
                  ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                  : 'bg-[#F98636] text-[#0E1520] hover:bg-[#E26E1F] hover:text-white'
              }`}
            >
              <Zap className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span>Buy Now</span>
            </button>
          </div>

          <a
            href={whatsappInquiry}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#D5DCE6] px-2 text-[10px] font-semibold text-[#141D2B] transition-colors hover:border-[#141D2B] hover:bg-[#F6F7F9] sm:mt-3 sm:h-10 sm:gap-2 sm:text-xs"
          >
            <MessageCircle className="h-3.5 w-3.5 shrink-0 text-emerald-600 sm:h-4 sm:w-4" />
            <span className="truncate">WhatsApp ({STORE_CONFIG.phoneDisplay})</span>
          </a>
        </div>
      </div>
    </div>
  );
}
