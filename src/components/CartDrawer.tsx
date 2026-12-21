import { useState, FormEvent } from 'react';
import {
  X,
  Minus,
  Plus,
  Trash2,
  Tag,
  CheckCircle2,
  MessageCircle,
  ArrowLeft,
  ShoppingBag,
} from 'lucide-react';
import { CartItem, DeliveryZone, OrderSubmission, PromoCode } from '../types/store';
import { buildWhatsAppOrderUrl, calculateTotals, formatBDT, submitOrderToSheet } from '../lib/sheets';
import { STORE_CONFIG } from '../config';
import GarmentVisual from './GarmentVisual';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  promoCodes: PromoCode[];
  appliedPromo: PromoCode | null;
  onApplyPromo: (promo: PromoCode | null) => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onOrderConfirmed: (order: OrderSubmission) => void;
  fees?: { inside?: number; outside?: number; freeThreshold?: number };
  whatsappDigits?: string;
  bkashNumber?: string;
  nagadNumber?: string;
}

export default function CartDrawer({
  open,
  onClose,
  items,
  promoCodes,
  appliedPromo,
  onApplyPromo,
  onUpdateQty,
  onRemove,
  onOrderConfirmed,
  fees,
  whatsappDigits,
  bkashNumber,
  nagadNumber,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'done'>('bag');
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>('inside_dhaka');

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Dhaka');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'bKash' | 'Nagad'>('COD');
  const [trxId, setTrxId] = useState('');
  const [note, setNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderSubmission | null>(null);
  const [sheetSynced, setSheetSynced] = useState(false);

  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const totalCost = items.reduce((sum, i) => sum + (i.buyCost || 0) * i.quantity, 0);
  const freeThreshold = fees?.freeThreshold ?? STORE_CONFIG.freeDeliveryThreshold;
  const remainingForFree = Math.max(0, freeThreshold - subtotal);
  const { discount, deliveryFee, total, freeShippingApplied } = calculateTotals(
    subtotal,
    deliveryZone,
    appliedPromo,
    fees
  );

  const handleApplyPromo = (e: FormEvent) => {
    e.preventDefault();
    setPromoError('');
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    const match = promoCodes.find((p) => p.code.toUpperCase() === code && p.active);
    if (!match) {
      setPromoError('Invalid or expired promo code.');
      return;
    }
    if (subtotal < match.minOrder) {
      setPromoError(`Minimum order ${formatBDT(match.minOrder)} required for ${match.code}.`);
      return;
    }
    onApplyPromo(match);
    setPromoInput('');
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!customerName.trim() || !phone.trim() || !address.trim()) {
      setSubmitError('Please fill in your name, phone number, and delivery address.');
      return;
    }
    setSubmitting(true);
    const orderId = `PM-${String(Math.floor(100000 + Math.random() * 900000))}`;
    const estimatedProfit = Math.max(0, subtotal - discount) - totalCost;
    const order: OrderSubmission = {
      orderId,
      customerName: customerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      city: city.trim() || (deliveryZone === 'inside_dhaka' ? 'Dhaka' : 'Outside Dhaka'),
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
      createdAt: new Date().toISOString(),
    };

    try {
      const result = await submitOrderToSheet(order);
      setSheetSynced(result.sent);
    } catch {
      setSheetSynced(false);
    } finally {
      setConfirmedOrder(order);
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
      aria-label="Shopping Bag"
      onClick={resetAndClose}
    >
      <div
        className="pm-drawer-in flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E9F0] px-5 py-4">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('bag')}
                aria-label="Back to bag"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#141D2B] hover:bg-[#F1F4F8]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="font-display text-lg font-bold text-[#141D2B]">
              {step === 'bag'
                ? `Your Bag (${items.reduce((s, i) => s + i.quantity, 0)})`
                : step === 'checkout'
                  ? 'Delivery & Checkout'
                  : 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close bag"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#526075] hover:bg-[#F1F4F8] hover:text-[#141D2B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        {step === 'done' && confirmedOrder ? (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto p-6">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-2xl font-bold text-[#141D2B]">
                Thank you, {confirmedOrder.customerName}
              </h3>
              <p className="mt-1.5 text-sm text-[#526075]">
                Order <span className="font-mono font-semibold text-[#141D2B]">{confirmedOrder.orderId}</span> is confirmed.
                {sheetSynced
                  ? ' Saved to Google Sheets and stock deducted automatically.'
                  : ' Tap below to send your order receipt on WhatsApp.'}
              </p>

              <div className="mt-6 space-y-2 border-t border-b border-[#E5E9F0] py-4 text-sm">
                <div className="flex justify-between text-[#526075]">
                  <span>Items subtotal</span>
                  <span className="font-mono tabular-nums text-[#141D2B]">{formatBDT(confirmedOrder.subtotal)}</span>
                </div>
                {confirmedOrder.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Promo ({confirmedOrder.promoCode})</span>
                    <span className="font-mono tabular-nums">-{formatBDT(confirmedOrder.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#526075]">
                  <span>Delivery ({confirmedOrder.paymentMethod})</span>
                  <span className="font-mono tabular-nums text-[#141D2B]">
                    {confirmedOrder.deliveryFee === 0 ? 'Free' : formatBDT(confirmedOrder.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-base font-bold text-[#141D2B]">
                  <span>Total payable</span>
                  <span className="font-mono tabular-nums">{formatBDT(confirmedOrder.total)}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <a
                href={buildWhatsAppOrderUrl(confirmedOrder, whatsappDigits)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                <MessageCircle className="h-4.5 w-4.5" />
                Send Receipt on WhatsApp
              </a>
              <button
                type="button"
                onClick={resetAndClose}
                className="flex h-10 w-full items-center justify-center rounded-lg border border-[#D5DCE6] text-xs font-semibold text-[#141D2B] hover:bg-[#F6F7F9]"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        ) : step === 'checkout' ? (
          <form onSubmit={handlePlaceOrder} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#141D2B]">Full Name</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g., Tanvir Ahmed"
                  className="h-10 w-full rounded-lg border border-[#D5DCE6] px-3 text-sm focus:border-[#141D2B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#141D2B]">Mobile Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="h-10 w-full rounded-lg border border-[#D5DCE6] px-3 text-sm focus:border-[#141D2B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#141D2B]">Delivery Area</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryZone('inside_dhaka')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      deliveryZone === 'inside_dhaka'
                        ? 'border-[#141D2B] bg-[#141D2B] text-white'
                        : 'border-[#D5DCE6] text-[#141D2B] hover:border-[#141D2B]'
                    }`}
                  >
                    Inside Dhaka ({formatBDT(fees?.inside ?? STORE_CONFIG.insideDhakaFee)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryZone('outside_dhaka')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      deliveryZone === 'outside_dhaka'
                        ? 'border-[#141D2B] bg-[#141D2B] text-white'
                        : 'border-[#D5DCE6] text-[#141D2B] hover:border-[#141D2B]'
                    }`}
                  >
                    Outside Dhaka ({formatBDT(fees?.outside ?? STORE_CONFIG.outsideDhakaFee)})
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#141D2B]">District / City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Dhaka / Bhairab / Kishoreganj"
                  className="h-10 w-full rounded-lg border border-[#D5DCE6] px-3 text-sm focus:border-[#141D2B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#141D2B]">Full Delivery Address</label>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House, Road, Area / Thana"
                  className="w-full rounded-lg border border-[#D5DCE6] p-3 text-sm focus:border-[#141D2B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#141D2B]">Payment Method</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['COD', 'bKash', 'Nagad'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                        paymentMethod === m
                          ? 'border-[#141D2B] bg-[#141D2B] text-white'
                          : 'border-[#D5DCE6] text-[#141D2B] hover:border-[#141D2B]'
                      }`}
                    >
                      {m === 'COD' ? 'Cash on Delivery' : m}
                    </button>
                  ))}
                </div>
                {paymentMethod !== 'COD' && (
                  <div className="mt-2.5 space-y-1.5 rounded-lg bg-[#F6F7F9] p-3 text-xs text-[#465468]">
                    <p>
                      Send total to <span className="font-mono font-semibold text-[#141D2B]">{payNumber}</span> ({paymentMethod}) and enter TrxID:
                    </p>
                    <input
                      type="text"
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value)}
                      placeholder="Transaction ID (optional)"
                      className="h-9 w-full rounded-md border border-[#D5DCE6] bg-white px-2.5 font-mono text-xs focus:border-[#141D2B] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#141D2B]">Order Note (optional)</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Preferred delivery time or fit note"
                  className="h-10 w-full rounded-lg border border-[#D5DCE6] px-3 text-sm focus:border-[#141D2B] focus:outline-none"
                />
              </div>

              {submitError && <p className="text-xs font-medium text-red-600">{submitError}</p>}
            </div>

            <div className="border-t border-[#E5E9F0] bg-[#F8FAFC] p-5">
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="font-medium text-[#526075]">Total payable</span>
                <span className="font-display text-lg font-bold text-[#141D2B] tabular-nums">
                  {formatBDT(total)}
                </span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center rounded-lg bg-[#F98636] text-sm font-semibold text-[#0E1520] transition-colors hover:bg-[#E26E1F] hover:text-white disabled:opacity-60"
              >
                {submitting ? 'Confirming Order...' : `Confirm Order · ${formatBDT(total)}`}
              </button>
            </div>
          </form>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F1F4F8] text-[#526075]">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-display text-lg font-semibold text-[#141D2B]">Your bag is empty</h3>
            <p className="mt-1 text-sm text-[#526075]">Explore hoodies, drop shoulder tees, and winter layers.</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 rounded-lg bg-[#141D2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#233047]"
            >
              Browse Collection
            </button>
          </div>
        ) : (
          <>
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
              <form onSubmit={handleApplyPromo} className="mb-3">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#6B778C]" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Promo code (e.g. PRIYO10)"
                      className="h-9 w-full rounded-lg border border-[#D5DCE6] bg-white pr-3 pl-8 font-mono text-xs uppercase tracking-wider focus:border-[#141D2B] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-[#141D2B] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#233047] whitespace-nowrap shrink-0"
                  >
                    Apply
                  </button>
                </div>
                {promoError && <p className="mt-1.5 text-[11px] font-medium text-red-600">{promoError}</p>}
                {appliedPromo ? (
                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium text-emerald-700">
                    <span>
                      Applied: <span className="font-mono">{appliedPromo.code}</span> — {appliedPromo.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => onApplyPromo(null)}
                      className="underline hover:text-emerald-900"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  promoCodes.length > 0 && (
                    <p className="mt-1.5 text-[11px] text-[#526075]">
                      Try:{' '}
                      {promoCodes
                        .filter((p) => p.active)
                        .slice(0, 3)
                        .map((p, i, arr) => (
                          <button
                            key={p.code}
                            type="button"
                            onClick={() => setPromoInput(p.code)}
                            className="mr-1.5 font-mono font-semibold text-[#E26E1F] underline decoration-dotted hover:text-[#141D2B]"
                          >
                            {p.code}
                            {i < arr.length - 1 ? ',' : ''}
                          </button>
                        ))}
                    </p>
                  )
                )}
              </form>

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-[#526075]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-[#141D2B]">{formatBDT(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between font-medium text-emerald-700">
                    <span>Discount ({appliedPromo?.code})</span>
                    <span className="font-mono tabular-nums">-{formatBDT(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#526075]">
                  <span>Estimated delivery</span>
                  <span className="font-mono tabular-nums text-[#141D2B]">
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
                onClick={() => setStep('checkout')}
                className="mt-4 flex h-11 w-full items-center justify-center rounded-lg bg-[#F98636] text-sm font-semibold text-[#0E1520] transition-colors hover:bg-[#E26E1F] hover:text-white"
              >
                Proceed to Checkout
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
