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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0E1520]/65 p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={onClose}
    >
      <div
        className="pm-modal-in relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[92vh] sm:grid-cols-2 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product view"
          className="absolute top-3.5 right-3.5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#141D2B] shadow-sm transition-colors hover:bg-[#141D2B] hover:text-white"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {/* Left: Product Image Stage with Magnifying-Glass Zoom */}
        <div className="relative aspect-[4/4] w-full bg-[#ECEFF3] sm:aspect-auto sm:min-h-[500px]">
          <ZoomableImage
            silhouette={product.silhouette}
            colorHex={activeColorObj?.colorHex || '#192334'}
            imageUrl={displayImage}
            alt={`${product.name} in ${activeColorObj?.color || ''}`}
            showToggleButton
            lensSize={156}
            zoomFactor={2.4}
          />
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="flex max-h-[64vh] flex-col overflow-y-auto p-6 sm:max-h-[92vh] sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-[#526075]">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span>{product.subcategory}</span>
            {activeVariant?.sku && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px]">{activeVariant.sku}</span>
              </>
            )}
          </div>

          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#141D2B] sm:text-3xl">
            {product.name}
          </h2>

          <div className="mt-3 flex items-baseline gap-3">
            <span className="font-display text-2xl font-bold text-[#141D2B] tabular-nums">
              {formatBDT(price)}
            </span>
            {compare && compare > price && (
              <>
                <span className="text-sm text-[#6B778C] line-through tabular-nums">
                  {formatBDT(compare)}
                </span>
                <span className="text-xs font-semibold text-[#E26E1F]">Save {savings}%</span>
              </>
            )}
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#465468]">{product.description}</p>

          <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl border border-[#E5E9F0] bg-[#F8FAFC] p-3 text-xs">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6B778C]">
                Fabric
              </div>
              <div className="mt-0.5 font-semibold text-[#141D2B]">
                {product.fabric || 'Premium Cotton'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6B778C]">
                GSM (Weight)
              </div>
              <div className="mt-0.5 font-mono font-semibold text-[#141D2B]">
                {product.gsm || 'Standard'}
              </div>
            </div>
          </div>

          {/* Color Swatches */}
          <div className="mt-4">
            <div className="text-xs font-semibold text-[#141D2B]">
              Color: <span className="font-normal text-[#526075]">{activeColorObj?.color}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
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
                    className={`relative h-8 w-8 rounded-full border transition-transform ${
                      active
                        ? 'scale-105 border-[#F98636] ring-2 ring-[#F98636]/40'
                        : 'border-[#CBD5E1] hover:scale-105'
                    } ${soldOut ? 'opacity-45' : ''}`}
                    style={{ backgroundColor: c.colorHex }}
                  >
                    {soldOut && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="block h-[2px] w-7 rotate-45 bg-red-500" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Per-Size Selector with exact live Stock */}
          <div className="mt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#141D2B]">Available Sizes</span>
              <span
                className={`text-xs font-semibold ${
                  stock === 0
                    ? 'text-red-600'
                    : stock <= 3
                      ? 'text-[#E26E1F]'
                      : 'text-emerald-700'
                }`}
              >
                {stock === 0
                  ? 'Out of stock'
                  : stock <= 3
                    ? `Only ${stock} left`
                    : `${stock} in stock`}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap gap-2">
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
                    className={`relative min-w-[54px] rounded-lg border px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 active:scale-95 ${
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
          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#141D2B]">Quantity</span>
            <div className="flex items-center rounded-lg border border-[#D5DCE6] bg-[#F8FAFC]">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-9 w-9 items-center justify-center text-[#141D2B] hover:bg-[#E8EDF3]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-9 text-center font-mono text-sm font-semibold tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                disabled={qty >= stock}
                onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
                aria-label="Increase quantity"
                className="flex h-9 w-9 items-center justify-center text-[#141D2B] hover:bg-[#E8EDF3] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Premium Animated Add to Cart + Buy Now Action Buttons */}
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={stock <= 0}
              onClick={handleAdd}
              className={`pm-btn-shine flex h-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold tracking-wide whitespace-nowrap shrink-0 sm:h-12 sm:gap-2 sm:px-4 ${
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
              className={`pm-btn-shine flex h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold tracking-wide whitespace-nowrap shrink-0 shadow-sm sm:h-12 sm:gap-2 sm:px-4 ${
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
            className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#D5DCE6] text-xs font-semibold text-[#141D2B] transition-colors hover:border-[#141D2B] hover:bg-[#F6F7F9]"
          >
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            Ask on WhatsApp ({STORE_CONFIG.phoneDisplay})
          </a>
        </div>
      </div>
    </div>
  );
}
