import { useState, useEffect, useMemo, FormEvent } from 'react';
import {
  X,
  Minus,
  Plus,
  Trash2,
  Tag,
  CheckCircle2,
  MessageCircle,
  ArrowLeft,
  ShoppingCart,
  Check,
  ShieldCheck,
  Download,
  Share2,
  Copy,
  Calendar,
  Clock,
  Printer,
} from 'lucide-react';
import { CartItem, DeliveryZone, OrderSubmission, PromoCode } from '../types/store';
import {
  buildWhatsAppOrderText,
  buildWhatsAppOrderUrl,
  calculateTotals,
  evaluateDiscountCode,
  formatBDT,
  submitOrderToSheet,
} from '../lib/sheets';
import {
  downloadOrderReceiptPDF,
  formatOrderDateTime,
  MEMO_PAGE_SIZES,
  MemoPageSize,
  printOrderReceiptPDF,
  ReceiptBrandInfo,
  shareOrderReceiptPDF,
} from '../lib/receipt';
import { saveRecentOrder } from '../lib/orderTracker';
import { STORE_CONFIG } from '../config';
import { BANGLADESH_DIVISIONS } from '../data/bangladeshLocations';
import { playErrorSound, playOrderSuccessSound, playSelectSound } from '../lib/sounds';
import { BdFlagIcon } from './PaymentIcons';
import GarmentVisual from './GarmentVisual';

function parseBangladeshPhone(raw: string): {
  digitCount: number;
  normalized: string;
  isValid: boolean;
  isTypingCode: boolean;
  error: string;
} {
  const digits = raw.replace(/\D/g, '');
  if (!digits) {
    return { digitCount: 0, normalized: '', isValid: false, isTypingCode: false, error: '' };
  }
  if (digits === '8' || digits === '88' || digits === '880') {
    return { digitCount: 0, normalized: '', isValid: false, isTypingCode: true, error: 'Enter 10 digits after +880' };
  }

  let local = digits;
  if (local.startsWith('880')) {
    local = local.slice(3);
  } else if (local.startsWith('88') && local.length > 10) {
    local = local.slice(2);
  }
  if (local.length > 0 && !local.startsWith('0')) {
    local = `0${local}`;
  }

  const digitCount = local.length;
  if (!/^01[3-9]/.test(local) && local.length >= 3) {
    return {
      digitCount,
      normalized: '',
      isValid: false,
      isTypingCode: false,
      error: 'Start with 013–019 (e.g. 017XXXXXXXX)',
    };
  }
  if (local.length === 11 && /^01[3-9]\d{8}$/.test(local)) {
    return {
      digitCount: 11,
      normalized: `+88${local}`,
      isValid: true,
      isTypingCode: false,
      error: '',
    };
  }
  if (local.length > 11) {
    return {
      digitCount,
      normalized: '',
      isValid: false,
      isTypingCode: false,
      error: 'Bangladesh number must be 11 digits (01...) or +880 + 10 digits.',
    };
  }
  const left = 11 - local.length;
  return {
    digitCount,
    normalized: '',
    isValid: false,
    isTypingCode: false,
    error: `${left} more digit${left === 1 ? '' : 's'} needed`,
  };
}

interface CartDrawerProps {
  open: boolean;
  initialStep?: 'bag' | 'checkout';
  isExpressCheckout?: boolean;
  onClose: () => void;
  items: CartItem[];
  promoCodes: PromoCode[];
  appliedPromo: PromoCode | null;
  onApplyPromo: (promo: PromoCode | null) => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onOrderConfirmed: (order: OrderSubmission) => void;
  fees?: { inside?: number; outside?: number; freeThreshold?: number };
  showDiscountBox?: boolean;
  whatsappDigits?: string;
  bkashNumber?: string;
  nagadNumber?: string;
  brandInfo?: ReceiptBrandInfo;
}

export default function CartDrawer({
  open,
  initialStep = 'bag',
  isExpressCheckout = false,
  onClose,
  items,
  promoCodes,
  appliedPromo,
  onApplyPromo,
  onUpdateQty,
  onRemove,
  onOrderConfirmed,
  fees,
  showDiscountBox = true,
  whatsappDigits,
  bkashNumber,
  nagadNumber,
  brandInfo,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'done'>(initialStep);
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');

  // Contact & Personal Info (clean Bangladesh Checkout structure)
  const [phone, setPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [address, setAddress] = useState('');
  const [division, setDivision] = useState('');
  const [district, setDistrict] = useState('');
  const [area, setArea] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>('outside_bhairab');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'bKash' | 'Nagad'>('COD');
  const [trxId, setTrxId] = useState('');
  const [note, setNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderSubmission | null>(null);
  const [sheetSynced, setSheetSynced] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<string>('');
  const [memoPageSize, setMemoPageSize] = useState<MemoPageSize>('a4');

  // Sync step whenever drawer opens (e.g., Buy Now opens straight into Checkout)
  useEffect(() => {
    if (open) {
      setStep((prev) => (prev === 'done' ? initialStep : initialStep));
      setSubmitError('');
    }
  }, [open, initialStep]);

  const selectedDivisionObj = useMemo(
    () => BANGLADESH_DIVISIONS.find((d) => d.name === division) || null,
    [division]
  );

  const selectedDistrictObj = useMemo(
    () => selectedDivisionObj?.districts.find((d) => d.name === district) || null,
    [selectedDivisionObj, district]
  );

  // Auto-detect Inside Bhairab when area is Bhairab
  useEffect(() => {
    if (area.toLowerCase().includes('bhairab')) {
      setDeliveryZone('inside_bhairab');
    } else if (district && district !== 'Kishoreganj') {
      setDeliveryZone('outside_bhairab');
    }
  }, [area, district]);

  const phoneStatus = useMemo(() => parseBangladeshPhone(phone), [phone]);

  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const totalCost = items.reduce((sum, i) => sum + (i.buyCost || 0) * i.quantity, 0);
  const freeThreshold = fees?.freeThreshold ?? STORE_CONFIG.freeDeliveryThreshold;
  const remainingForFree = Math.max(0, freeThreshold - subtotal);
  const { discount, deliveryFee, total, freeShippingApplied, discountInvalidReason } = calculateTotals(
    subtotal,
    deliveryZone,
    appliedPromo,
    fees,
    items
  );

  const visibleOffersInCart = showDiscountBox
    ? promoCodes.filter((p) => p.active && p.showOnSite)
    : [];

  const handleApplyPromo = (e: FormEvent) => {
    e.preventDefault();
    setPromoError('');
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    const match = promoCodes.find((p) => p.code.toUpperCase() === code);
    if (!match) {
      playErrorSound();
      setPromoError('Invalid or expired code.');
      return;
    }
    const check = evaluateDiscountCode(match, items, subtotal);
    if (!check.valid) {
      playErrorSound();
      setPromoError(check.reason || 'Code is not eligible for this cart.');
      return;
    }
    playSelectSound();
    onApplyPromo(match);
    setPromoInput('');
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!phoneStatus.isValid) {
      playErrorSound();
      setSubmitError(
        phoneStatus.error
          ? `Invalid mobile number: ${phoneStatus.error}`
          : 'Please enter a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX or +88017XXXXXXXX).'
      );
      return;
    }
    const trimmedEmail = customerEmail.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      playErrorSound();
      setSubmitError('Please enter a valid Gmail/email address or leave it blank.');
      return;
    }
    if (!customerName.trim() || !address.trim()) {
      playErrorSound();
      setSubmitError('Please fill in your Full Name and Address.');
      return;
    }
    if (!division || !district) {
      playErrorSound();
      setSubmitError('Please select your Division and District.');
      return;
    }

    setSubmitting(true);
    const fullPhone = phoneStatus.normalized;

    const fullCity = [area && area !== 'Other' ? area : null, district, division]
      .filter(Boolean)
      .join(', ');

    const now = new Date();
    const { orderDate, orderTime } = formatOrderDateTime(now);
    const orderId = `PM-${String(Math.floor(100000 + Math.random() * 900000))}`;
    const estimatedProfit = Math.max(0, subtotal - discount) - totalCost;
    const order: OrderSubmission = {
      orderId,
      customerName: customerName.trim(),
      phone: fullPhone,
      customerEmail: trimmedEmail || undefined,
      address: address.trim(),
      city: fullCity,
      deliveryZone,
      paymentMethod,
      trxId: paymentMethod === 'COD' ? '' : trxId.trim(),
      note: note.trim(),
      items: [...items],
      subtotal,
      totalCost,
      discount,
      promoCode: appliedPromo?.code,
      deliveryFee,
      total,
      estimatedProfit,
      createdAt: now.toISOString(),
      orderDate,
      orderTime,
    };

    try {
      const result = await submitOrderToSheet(order);
      setSheetSynced(result.sent);
    } catch {
      setSheetSynced(false);
    } finally {
      playOrderSuccessSound();
      saveRecentOrder(order);
      setConfirmedOrder(order);
      setCopiedText(false);
      setPdfFeedback('');
      onOrderConfirmed(order);
      onApplyPromo(null);
      setStep('done');
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    if (step === 'done') {
      setStep('bag');
      setConfirmedOrder(null);
    }
    onClose();
  };

  const payNumber =
    paymentMethod === 'bKash'
      ? bkashNumber || STORE_CONFIG.phoneDisplay
      : nagadNumber || STORE_CONFIG.phoneDisplay;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0E1520]/60"
      role="dialog"
      aria-modal="true"
      aria-label={step === 'checkout' ? 'Checkout' : 'Shopping Cart'}
      onClick={resetAndClose}
    >
      <div
        className="pm-drawer-in flex h-full w-full max-w-md flex-col bg-[#F4F6F9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && !isExpressCheckout && (
              <button
                type="button"
                onClick={() => {
                  playSelectSound();
                  setStep('bag');
                }}
                aria-label="Back to cart"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#141D2B] hover:bg-[#F1F4F8]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="font-display text-lg font-bold text-[#141D2B]">
              {step === 'bag'
                ? `Your Cart (${items.reduce((s, i) => s + i.quantity, 0)})`
                : step === 'checkout'
                  ? 'Checkout'
                  : 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close drawer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#526075] hover:bg-[#F1F4F8] hover:text-[#141D2B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        {step === 'done' && confirmedOrder ? (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto bg-white p-4 sm:p-6">
            <div>
              <div className="flex items-center gap-3.5">
                <div className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center sm:h-14 sm:w-14">
                  <span
                    aria-hidden="true"
                    className="pm-ring-burst pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-400"
                  />
                  <div className="pm-check-pop relative flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 shadow-[0_0_20px_rgba(16,185,129,0.28)] sm:h-14 sm:w-14">
                    <CheckCircle2 className="h-6 w-6 sm:h-7 sm:w-7" />
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-display text-xl font-bold text-[#141D2B] sm:text-2xl">
                    Thank you, {confirmedOrder.customerName}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#526075]">
                    Order <span className="font-mono font-bold text-[#141D2B]">{confirmedOrder.orderId}</span>{' '}
                    {sheetSynced ? 'saved & confirmed!' : 'confirmed!'}
                  </p>
                </div>
              </div>

              {/* Separate Order Date & 12-Hour Time Strip */}
              <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[#E5E9F0] bg-[#F8FAFC] p-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#E26E1F]" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium text-[#6B778C]">Order Date</div>
                    <div className="truncate font-mono text-[11.5px] font-bold text-[#141D2B]">
                      {confirmedOrder.orderDate || formatOrderDateTime(confirmedOrder.createdAt).orderDate}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 border-l border-[#E5E9F0] pl-2.5">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#E26E1F]" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium text-[#6B778C]">Time (12h)</div>
                    <div className="truncate font-mono text-[11.5px] font-bold text-[#141D2B]">
                      {confirmedOrder.orderTime || formatOrderDateTime(confirmedOrder.createdAt).orderTime}
                    </div>
                  </div>
                </div>
              </div>

              <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#526075]">
                {sheetSynced
                  ? 'Order date, time & stock synced to Google Sheets. Send details on WhatsApp or download/share your PDF receipt below.'
                  : 'Tap below to send your order receipt on WhatsApp or download/share the PDF receipt to any app.'}
              </p>

              {/* Customer & Delivery Details */}
              <div className="mt-3 rounded-xl bg-[#F6F7F9] p-3.5 text-xs text-[#465468] space-y-1">
                <div><strong className="text-[#141D2B]">Phone:</strong> {confirmedOrder.phone}</div>
                {confirmedOrder.customerEmail && (
                  <div className="break-all">
                    <strong className="text-[#141D2B]">Gmail:</strong> {confirmedOrder.customerEmail}{' '}
                    <span className="font-semibold text-emerald-700">(memo sent)</span>
                  </div>
                )}
                <div><strong className="text-[#141D2B]">Location:</strong> {confirmedOrder.city}</div>
                <div><strong className="text-[#141D2B]">Address:</strong> {confirmedOrder.address}</div>
                <div><strong className="text-[#141D2B]">Payment:</strong> {confirmedOrder.paymentMethod}{confirmedOrder.trxId ? ` (${confirmedOrder.trxId})` : ''}</div>
                {confirmedOrder.note && (
                  <div><strong className="text-[#141D2B]">Note:</strong> {confirmedOrder.note}</div>
                )}
              </div>

              {/* Compact Ordered Items */}
              <div className="mt-3 rounded-xl border border-[#EEF1F5] bg-white p-3">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#6B778C]">
                  Ordered Items ({confirmedOrder.items.reduce((s, i) => s + i.quantity, 0)})
                </div>
                <div className="max-h-28 space-y-1.5 overflow-y-auto text-[11.5px]">
                  {confirmedOrder.items.map((item) => (
                    <div key={item.key} className="flex items-start justify-between gap-2 text-[#465468]">
                      <span className="min-w-0 leading-snug">
                        <strong className="text-[#141D2B]">{item.name}</strong> ({item.size}, {item.color}) × {item.quantity}
                      </span>
                      <span className="shrink-0 font-mono font-semibold text-[#141D2B] tabular-nums">
                        {formatBDT(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <div className="mt-3 space-y-1.5 border-t border-b border-[#E5E9F0] py-3 text-xs sm:text-sm">
                <div className="flex justify-between text-[#526075]">
                  <span>Items subtotal</span>
                  <span className="font-mono tabular-nums text-[#141D2B]">{formatBDT(confirmedOrder.subtotal)}</span>
                </div>
                {confirmedOrder.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums">-{formatBDT(confirmedOrder.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#526075]">
                  <span>
                    Delivery ({confirmedOrder.deliveryZone === 'inside_bhairab' ? 'Inside Bhairab' : 'Outside Bhairab'})
                  </span>
                  <span className="font-mono tabular-nums text-[#141D2B]">
                    {confirmedOrder.deliveryFee === 0 ? 'Free' : formatBDT(confirmedOrder.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 text-base font-bold text-[#141D2B]">
                  <span>Total payable</span>
                  <span className="font-mono tabular-nums">{formatBDT(confirmedOrder.total)}</span>
                </div>
              </div>

              {pdfFeedback && (
                <p className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-center text-[11px] font-semibold text-emerald-800">
                  {pdfFeedback}
                </p>
              )}
            </div>

            <div className="mt-4 space-y-2">
              {/* Primary: Send full formatted text to WhatsApp */}
              <a
                href={buildWhatsAppOrderUrl(confirmedOrder, whatsappDigits, brandInfo?.name)}
                target="_blank"
                rel="noopener noreferrer"
                className="pm-btn-shine flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4.5 w-4.5" />
                Send Details on WhatsApp
              </a>

              {/* Page Size Selector for PDF Memo & Print */}
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E3E8F0] bg-[#F8FAFC] px-2.5 py-1.5">
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Page Size
                </span>
                <div className="flex flex-wrap items-center justify-end gap-1">
                  {MEMO_PAGE_SIZES.map((opt) => {
                    const active = memoPageSize === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        title={`${opt.label} (${opt.hint})`}
                        onClick={() => {
                          playSelectSound();
                          setMemoPageSize(opt.id);
                        }}
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition-colors ${
                          active
                            ? 'bg-[#141D2B] text-white'
                            : 'bg-white text-[#475569] border border-[#D5DCE6] hover:border-[#F98636] hover:text-[#141D2B]'
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Secondary: Download PDF Receipt, Direct Print & Native Share PDF */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playSelectSound();
                    const file = downloadOrderReceiptPDF(confirmedOrder, brandInfo, memoPageSize);
                    setPdfFeedback(`PDF downloaded: ${file}`);
                    window.setTimeout(() => setPdfFeedback(''), 3200);
                  }}
                  className="pm-btn-shine inline-flex h-10 items-center justify-center gap-1 rounded-lg bg-[#141D2B] px-2 text-[11px] font-semibold text-white hover:bg-[#233047]"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSelectSound();
                    const res = printOrderReceiptPDF(confirmedOrder, brandInfo, memoPageSize);
                    setPdfFeedback(
                      res === 'printing'
                        ? `Opening ${memoPageSize.toUpperCase()} print preview...`
                        : `PDF downloaded for printing (${memoPageSize.toUpperCase()})`
                    );
                    window.setTimeout(() => setPdfFeedback(''), 3200);
                  }}
                  className="pm-btn-shine inline-flex h-10 items-center justify-center gap-1 rounded-lg border border-[#141D2B] bg-white px-2 text-[11px] font-bold text-[#141D2B] hover:bg-[#141D2B] hover:text-white"
                >
                  <Printer className="h-3.5 w-3.5 shrink-0" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    playSelectSound();
                    const text = buildWhatsAppOrderText(confirmedOrder, brandInfo?.name);
                    const result = await shareOrderReceiptPDF(
                      confirmedOrder,
                      text,
                      brandInfo,
                      memoPageSize
                    );
                    if (result === 'shared') {
                      setPdfFeedback('Receipt shared!');
                    } else if (result === 'downloaded') {
                      setPdfFeedback('PDF downloaded — attach & share on any app!');
                    }
                    if (result !== 'cancelled') {
                      window.setTimeout(() => setPdfFeedback(''), 3400);
                    }
                  }}
                  className="pm-btn-shine inline-flex h-10 items-center justify-center gap-1 rounded-lg bg-[#F98636] px-2 text-[11px] font-bold text-[#0E1520] hover:bg-[#E26E1F] hover:text-white"
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Share PDF</span>
                </button>
              </div>

              {/* Copy formatted order text + Continue Shopping */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    playSelectSound();
                    const text = buildWhatsAppOrderText(confirmedOrder, brandInfo?.name);
                    try {
                      await navigator.clipboard.writeText(text);
                      setCopiedText(true);
                      window.setTimeout(() => setCopiedText(false), 2200);
                    } catch {
                      setCopiedText(false);
                    }
                  }}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#D5DCE6] bg-white px-2 text-xs font-semibold text-[#141D2B] hover:bg-[#F6F7F9]"
                >
                  {copiedText ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Text</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="flex h-9 items-center justify-center rounded-lg border border-[#D5DCE6] text-xs font-semibold text-[#141D2B] hover:bg-[#F6F7F9]"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </div>
        ) : step === 'checkout' ? (
          <form onSubmit={handlePlaceOrder} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {/* Compact Order Preview */}
              {items.length > 0 && (
                <div className="rounded-xl border border-[#E5E9F0] bg-white p-3.5 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#141D2B]">
                    <span>
                      {isExpressCheckout
                        ? 'Direct Checkout Item'
                        : `${items.reduce((s, i) => s + i.quantity, 0)} item(s) in order`}
                    </span>
                    {!isExpressCheckout && (
                      <button
                        type="button"
                        onClick={() => setStep('bag')}
                        className="text-[#E26E1F] hover:underline"
                      >
                        Edit cart
                      </button>
                    )}
                  </div>
                  <div className="mt-2 max-h-28 space-y-2 overflow-y-auto">
                    {items.map((i) => (
                      <div key={i.key} className="flex items-center justify-between gap-2 text-[12px] text-[#526075]">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium text-[#141D2B]">{i.name}</div>
                          <div className="text-[11px] text-[#6B778C]">
                            {i.size} · {i.color}
                            {!isExpressCheckout ? ` × ${i.quantity}` : ''}
                          </div>
                        </div>
                        {isExpressCheckout && (
                          <div className="flex shrink-0 items-center rounded-md border border-[#DCE2EB] bg-[#F8FAFC]">
                            <button
                              type="button"
                              disabled={i.quantity <= 1}
                              onClick={() => onUpdateQty(i.key, -1)}
                              aria-label="Decrease quantity"
                              className="flex h-6 w-6 items-center justify-center text-[#141D2B] hover:bg-[#E8EDF3] disabled:opacity-35"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center font-mono text-[11px] font-semibold text-[#141D2B] tabular-nums">
                              {i.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={i.quantity >= i.maxStock}
                              onClick={() => onUpdateQty(i.key, 1)}
                              aria-label="Increase quantity"
                              className="flex h-6 w-6 items-center justify-center text-[#141D2B] hover:bg-[#E8EDF3] disabled:opacity-35"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                        <span className="font-mono font-semibold text-[#141D2B] tabular-nums shrink-0">
                          {formatBDT(i.price * i.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Card 1: Contact (Bangladesh flag +880 with 11-digit / +880 live counter) */}
              <div className="rounded-xl border border-[#E5E9F0] bg-white p-4 shadow-2xs">
                <h3 className="font-display text-sm font-bold text-[#141D2B]">Contact</h3>
                <div className="mt-3 mb-1.5 flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#141D2B]">
                    Phone number <span className="text-red-500">*</span>
                  </label>
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums ${
                      phoneStatus.isValid
                        ? 'bg-emerald-50 text-emerald-700'
                        : phoneStatus.digitCount > 11
                          ? 'bg-red-50 text-red-600'
                          : 'bg-[#F1F5F9] text-[#526075]'
                    }`}
                  >
                    {phoneStatus.digitCount}/11{phoneStatus.isValid ? ' ✓' : ''}
                  </span>
                </div>
                <div className="flex gap-2">
                  <div className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[#D5DCE6] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#141D2B]">
                    <BdFlagIcon />
                    <span className="font-mono">+880</span>
                  </div>
                  <input
                    type="tel"
                    required
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^\d+\s-]/g, '');
                      setPhone(cleaned);
                    }}
                    placeholder="01XXXXXXXXX or 1XXXXXXXXX"
                    className={`h-11 min-w-0 flex-1 rounded-lg border bg-white px-3 font-mono text-sm text-[#141D2B] focus:outline-none focus:ring-2 ${
                      phone && phoneStatus.isValid
                        ? 'border-emerald-400 focus:border-emerald-500 focus:ring-emerald-500/20'
                        : phone && phoneStatus.digitCount > 11
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                          : 'border-[#D5DCE6] focus:border-[#F98636] focus:ring-[#F98636]/20'
                    }`}
                  />
                </div>
                {phone.trim() && (
                  <p
                    className={`mt-1.5 text-[11px] font-medium ${
                      phoneStatus.isValid
                        ? 'text-emerald-700'
                        : phoneStatus.digitCount > 11 || (!phoneStatus.isTypingCode && phoneStatus.error.startsWith('Start'))
                          ? 'text-red-600'
                          : 'text-[#6B778C]'
                    }`}
                  >
                    {phoneStatus.isValid
                      ? `Valid BD number: ${phoneStatus.normalized}`
                      : phoneStatus.error}
                  </p>
                )}
              </div>

              {/* Card 2: Personal Info + Full Bangladesh Cascading Dropdowns */}
              <div className="space-y-3.5 rounded-xl border border-[#E5E9F0] bg-white p-4 shadow-2xs">
                <h3 className="font-display text-sm font-bold text-[#141D2B]">Personal Info</h3>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#141D2B]">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your full name"
                    className="h-11 w-full rounded-lg border border-[#D5DCE6] bg-white px-3 text-sm focus:border-[#F98636] focus:outline-none focus:ring-2 focus:ring-[#F98636]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#141D2B]">
                    Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House, road, area..."
                    className="h-11 w-full rounded-lg border border-[#D5DCE6] bg-white px-3 text-sm focus:border-[#F98636] focus:outline-none focus:ring-2 focus:ring-[#F98636]/20"
                  />
                </div>

                {/* Optional Gmail for Automatic Order Memo / Receipt */}
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-semibold text-[#141D2B]">
                    <span>Gmail / Email</span>
                    <span className="text-[10px] font-medium text-[#6B778C]">Optional</span>
                  </label>
                  <input
                    type="email"
                    autoComplete="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="example@gmail.com (for auto receipt)"
                    className="h-11 w-full rounded-lg border border-[#D5DCE6] bg-white px-3 text-sm focus:border-[#F98636] focus:outline-none focus:ring-2 focus:ring-[#F98636]/20"
                  />
                  <p className="mt-1 text-[10.5px] leading-snug text-[#6B778C]">
                    Order confirmation &amp; memo will be auto-sent to your Gmail (optional).
                  </p>
                </div>

                {/* Division Dropdown (All 8 Divisions of Bangladesh) */}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#141D2B]">
                    Division <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={division}
                    onChange={(e) => {
                      playSelectSound();
                      setDivision(e.target.value);
                      setDistrict('');
                      setArea('');
                    }}
                    className="h-11 w-full rounded-lg border border-[#D5DCE6] bg-white px-3 text-sm text-[#141D2B] focus:border-[#F98636] focus:outline-none focus:ring-2 focus:ring-[#F98636]/20"
                  >
                    <option value="">Select division</option>
                    {BANGLADESH_DIVISIONS.map((div) => (
                      <option key={div.name} value={div.name}>
                        {div.name} Division
                      </option>
                    ))}
                  </select>
                </div>

                {/* District Dropdown (All 64 Districts filtered by Division) */}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#141D2B]">
                    District <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    disabled={!selectedDivisionObj}
                    value={district}
                    onChange={(e) => {
                      playSelectSound();
                      setDistrict(e.target.value);
                      setArea('');
                    }}
                    className="h-11 w-full rounded-lg border border-[#D5DCE6] bg-white px-3 text-sm text-[#141D2B] focus:border-[#F98636] focus:outline-none focus:ring-2 focus:ring-[#F98636]/20 disabled:bg-[#F4F6F9] disabled:text-[#94A3B8]"
                  >
                    <option value="">
                      {selectedDivisionObj ? 'Select district' : 'Select division first'}
                    </option>
                    {selectedDivisionObj?.districts.map((dist) => (
                      <option key={dist.name} value={dist.name}>
                        {dist.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Area / Upazila Dropdown */}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#141D2B]">
                    Area / Upazila
                  </label>
                  <select
                    disabled={!selectedDistrictObj}
                    value={area}
                    onChange={(e) => {
                      playSelectSound();
                      setArea(e.target.value);
                    }}
                    className="h-11 w-full rounded-lg border border-[#D5DCE6] bg-white px-3 text-sm text-[#141D2B] focus:border-[#F98636] focus:outline-none focus:ring-2 focus:ring-[#F98636]/20 disabled:bg-[#F4F6F9] disabled:text-[#94A3B8]"
                  >
                    <option value="">
                      {selectedDistrictObj ? 'Select area / upazila' : 'Select district first'}
                    </option>
                    {selectedDistrictObj?.areas.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                    <option value="Other">Other (written in address)</option>
                  </select>
                </div>

                {/* Delivery Charge Selector: Inside Bhairab ৳30 / Outside Bhairab ৳130 */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#141D2B]">
                    Delivery Area <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playSelectSound();
                        setDeliveryZone('inside_bhairab');
                      }}
                      className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-all active:scale-[0.98] ${
                        deliveryZone === 'inside_bhairab'
                          ? 'border-[#141D2B] bg-[#F8FAFC] ring-2 ring-[#141D2B]/10'
                          : 'border-[#E2E8F0] bg-white hover:border-[#94A3B8]'
                      }`}
                    >
                      <span className="text-[11px] font-bold text-[#141D2B]">Inside Bhairab</span>
                      <span className="mt-0.5 font-mono text-xs font-semibold text-[#E26E1F]">
                        {formatBDT(fees?.inside ?? STORE_CONFIG.insideBhairabFee)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSelectSound();
                        setDeliveryZone('outside_bhairab');
                      }}
                      className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-all active:scale-[0.98] ${
                        deliveryZone === 'outside_bhairab'
                          ? 'border-[#141D2B] bg-[#F8FAFC] ring-2 ring-[#141D2B]/10'
                          : 'border-[#E2E8F0] bg-white hover:border-[#94A3B8]'
                      }`}
                    >
                      <span className="text-[11px] font-bold text-[#141D2B]">Outside Bhairab</span>
                      <span className="mt-0.5 font-mono text-xs font-semibold text-[#E26E1F]">
                        {formatBDT(fees?.outside ?? STORE_CONFIG.outsideBhairabFee)}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Card 3: Payment (Clean Typography-Only Buttons for COD, bKash, Nagad) */}
              <div className="rounded-xl border border-[#E5E9F0] bg-white p-4 shadow-2xs">
                <h3 className="font-display text-sm font-bold text-[#141D2B]">Payment</h3>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  {/* Cash on Delivery */}
                  <button
                    type="button"
                    onClick={() => {
                      playSelectSound();
                      setPaymentMethod('COD');
                    }}
                    className={`relative flex h-12 items-center justify-center gap-1 rounded-xl border px-2 text-center transition-all duration-200 active:scale-[0.96] ${
                      paymentMethod === 'COD'
                        ? 'border-[#141D2B] bg-[#141D2B] text-white shadow-xs'
                        : 'border-[#D5DCE6] bg-white text-[#141D2B] hover:border-[#141D2B]'
                    }`}
                  >
                    <span className="font-display text-[11px] font-bold leading-tight">
                      Cash on Delivery
                    </span>
                    {paymentMethod === 'COD' && (
                      <Check className="pm-check-pop absolute top-1 right-1 h-3 w-3 text-[#F98636]" />
                    )}
                  </button>

                  {/* bKash (font button only) */}
                  <button
                    type="button"
                    onClick={() => {
                      playSelectSound();
                      setPaymentMethod('bKash');
                    }}
                    className={`relative flex h-12 items-center justify-center rounded-xl border px-2 text-center transition-all duration-200 active:scale-[0.96] ${
                      paymentMethod === 'bKash'
                        ? 'border-[#E2136E] bg-[#E2136E] text-white shadow-xs'
                        : 'border-[#E2E8F0] bg-[#FFF5F9] text-[#E2136E] hover:border-[#E2136E]'
                    }`}
                  >
                    <span className="font-display text-sm font-extrabold tracking-tight">bKash</span>
                    {paymentMethod === 'bKash' && (
                      <Check className="pm-check-pop absolute top-1 right-1 h-3 w-3 text-white" />
                    )}
                  </button>

                  {/* Nagad (font button only) */}
                  <button
                    type="button"
                    onClick={() => {
                      playSelectSound();
                      setPaymentMethod('Nagad');
                    }}
                    className={`relative flex h-12 items-center justify-center rounded-xl border px-2 text-center transition-all duration-200 active:scale-[0.96] ${
                      paymentMethod === 'Nagad'
                        ? 'border-[#F15A24] bg-[#F15A24] text-white shadow-xs'
                        : 'border-[#E2E8F0] bg-[#FFF7F3] text-[#E44E19] hover:border-[#F15A24]'
                    }`}
                  >
                    <span className="font-display text-sm font-extrabold tracking-tight">Nagad</span>
                    {paymentMethod === 'Nagad' && (
                      <Check className="pm-check-pop absolute top-1 right-1 h-3 w-3 text-white" />
                    )}
                  </button>
                </div>

                {paymentMethod !== 'COD' && (
                  <div className="pm-fade-up mt-3 space-y-2 rounded-lg border border-[#E5E9F0] bg-[#F8FAFC] p-3 text-xs text-[#465468]">
                    <p>
                      Send total <strong className="font-mono text-[#141D2B]">{formatBDT(total)}</strong> via{' '}
                      <strong>{paymentMethod}</strong> (Send Money) to{' '}
                      <span className="font-mono font-bold text-[#141D2B]">{payNumber}</span>
                    </p>
                    <input
                      type="text"
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value)}
                      placeholder={`${paymentMethod} Transaction ID (TrxID)`}
                      className="h-9 w-full rounded-md border border-[#D5DCE6] bg-white px-2.5 font-mono text-xs focus:border-[#F98636] focus:outline-none"
                    />
                  </div>
                )}

                <div className="mt-3 rounded-lg border border-red-100 bg-red-50/70 px-3 py-2 text-[11px] font-medium leading-relaxed text-[#C22F2F]">
                  কোন কারণে প্রোডাক্ট রিটার্ন করতে চাইলে ডেলিভারি চার্জ দিয়ে রিটার্ন করতে হবে !
                </div>
              </div>

              {/* Optional note */}
              <div className="rounded-xl border border-[#E5E9F0] bg-white p-4 shadow-2xs">
                <label className="mb-1 block text-xs font-semibold text-[#141D2B]">Order Note (optional)</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Preferred delivery time or size note"
                  className="h-10 w-full rounded-lg border border-[#D5DCE6] bg-white px-3 text-sm focus:border-[#F98636] focus:outline-none"
                />
              </div>

              {submitError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 border border-red-200">
                  {submitError}
                </p>
              )}
            </div>

            {/* Sticky Submit Footer */}
            <div className="border-t border-[#E2E8F0] bg-white p-4">
              <div className="mb-2.5 flex items-center justify-between text-xs text-[#526075]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  {deliveryFee === 0 ? 'Free delivery applied' : `Includes ${formatBDT(deliveryFee)} delivery`}
                </span>
                <span className="font-display text-lg font-bold text-[#141D2B] tabular-nums">
                  {formatBDT(total)}
                </span>
              </div>
              <button
                type="submit"
                disabled={submitting || items.length === 0}
                className="pm-btn-shine flex h-12 w-full items-center justify-center rounded-xl bg-[#F98636] text-sm font-bold tracking-wide text-[#0E1520] shadow-md hover:bg-[#E26E1F] hover:text-white disabled:opacity-60"
              >
                {submitting ? 'Confirming Order...' : `Confirm Order · ${formatBDT(total)}`}
              </button>
            </div>
          </form>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center bg-white p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F1F4F8] text-[#526075]">
              <ShoppingCart className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-display text-lg font-semibold text-[#141D2B]">Your cart is empty</h3>
            <p className="mt-1 text-sm text-[#526075]">Explore hoodies, drop shoulder tees, and winter layers.</p>
            <button
              type="button"
              onClick={onClose}
              className="pm-btn-shine mt-5 rounded-lg bg-[#141D2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#233047]"
            >
              Browse Collection
            </button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden bg-white">
            <div className="border-b border-[#E5E9F0] bg-[#F8FAFC] px-5 py-2.5 text-xs text-[#465468]">
              {freeShippingApplied ? (
                <span className="font-medium text-emerald-700">Free delivery unlocked on this order.</span>
              ) : (
                <span>
                  Add <strong className="tabular-nums text-[#141D2B]">{formatBDT(remainingForFree)}</strong> more for free delivery.
                </span>
              )}
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full bg-[#F98636] transition-all duration-300"
                  style={{ width: `${Math.min(100, (subtotal / freeThreshold) * 100)}%` }}
                />
              </div>
            </div>

            <div className="flex-1 divide-y divide-[#EEF1F5] overflow-y-auto px-5">
              {items.map((item) => (
                <div key={item.key} className="flex gap-3.5 py-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#ECEFF3]">
                    <GarmentVisual
                      silhouette={item.silhouette}
                      colorHex={item.colorHex}
                      imageUrl={item.imageUrl}
                      alt={item.name}
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-[#141D2B]">{item.name}</h4>
                        <p className="mt-0.5 text-[12px] text-[#526075]">
                          {item.size} · {item.color}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(item.key)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1 text-[#7B8798] hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-md border border-[#D5DCE6]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          aria-label="Decrease quantity"
                          className="flex h-7 w-7 items-center justify-center hover:bg-[#F1F4F8]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.maxStock}
                          onClick={() => onUpdateQty(item.key, 1)}
                          aria-label="Increase quantity"
                          className="flex h-7 w-7 items-center justify-center hover:bg-[#F1F4F8] disabled:opacity-35"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#141D2B] tabular-nums">
                        {formatBDT(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#E5E9F0] bg-[#F8FAFC] p-5">
              {showDiscountBox && (
                <form onSubmit={handleApplyPromo} className="mb-3">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#6B778C]" />
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="Discount code"
                        aria-label="Discount code"
                        className="h-9 w-full rounded-lg border border-[#D5DCE6] bg-white pr-3 pl-8 font-mono text-xs uppercase tracking-wider focus:border-[#F98636] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="pm-btn-shine h-9 rounded-lg bg-[#141D2B] px-3.5 text-xs font-semibold text-white hover:bg-[#233047] whitespace-nowrap shrink-0"
                    >
                      Apply
                    </button>
                  </div>
                  {promoError && <p className="mt-1.5 text-[11px] font-medium text-red-600">{promoError}</p>}
                  {appliedPromo ? (
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium">
                      {discountInvalidReason ? (
                        <span className="text-amber-700">{discountInvalidReason}</span>
                      ) : (
                        <span className="text-emerald-700">Discount applied — {appliedPromo.label}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => onApplyPromo(null)}
                        className="shrink-0 text-[#526075] underline hover:text-[#141D2B]"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    visibleOffersInCart.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {visibleOffersInCart.slice(0, 3).map((offer) => (
                          <button
                            key={offer.code}
                            type="button"
                            onClick={() => {
                              const check = evaluateDiscountCode(offer, items, subtotal);
                              if (!check.valid) {
                                playErrorSound();
                                setPromoError(check.reason || 'Add more items for this offer.');
                                return;
                              }
                              playSelectSound();
                              setPromoError('');
                              onApplyPromo(offer);
                            }}
                            className="rounded-md border border-[#F98636]/40 bg-[#FFF4EC] px-2 py-1 text-[10px] font-semibold text-[#C85A11] hover:bg-[#F98636] hover:text-[#0E1520] transition-colors"
                          >
                            {offer.label} · Tap to apply
                          </button>
                        ))}
                      </div>
                    )
                  )}
                </form>
              )}

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-[#526075]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-[#141D2B]">{formatBDT(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between font-medium text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums">-{formatBDT(discount)}</span>
                  </div>
                )}
                <div className="flex items-start justify-between gap-2 text-[#526075]">
                  <span>Delivery (Inside Bhairab ৳{fees?.inside ?? STORE_CONFIG.insideBhairabFee} · Outside ৳{fees?.outside ?? STORE_CONFIG.outsideBhairabFee})</span>
                  <span className="shrink-0 font-mono tabular-nums text-[#141D2B]">
                    {deliveryFee === 0 ? 'Free' : formatBDT(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#E2E8F0] pt-2 font-display text-base font-bold text-[#141D2B]">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{formatBDT(total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playSelectSound();
                  setStep('checkout');
                }}
                className="pm-btn-shine mt-4 flex h-12 w-full items-center justify-center rounded-xl bg-[#F98636] text-sm font-bold tracking-wide text-[#0E1520] shadow-sm hover:bg-[#E26E1F] hover:text-white"
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
