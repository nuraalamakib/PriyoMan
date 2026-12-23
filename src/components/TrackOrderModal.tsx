import { FormEvent, useEffect, useState } from 'react';
import {
  X,
  Search,
  Package,
  CheckCircle2,
  Truck,
  Clock,
  XCircle,
  MessageCircle,
  Calendar,
  MapPin,
  CreditCard,
  Loader2,
} from 'lucide-react';
import { formatBDT } from '../lib/sheets';
import { getRecentOrders, TrackedOrder, trackOrdersLive } from '../lib/orderTracker';
import { STORE_CONFIG } from '../config';
import { playSelectSound } from '../lib/sounds';

interface TrackOrderModalProps {
  open: boolean;
  whatsappDigits?: string;
  brandName?: string;
  onClose: () => void;
}

const PROGRESS_STEPS = ['Pending', 'Confirmed', 'Shipped', 'Delivered'] as const;

function getPaymentBadgeClass(status: string): string {
  const s = status.toLowerCase();
  if (s === 'paid') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (s === 'pending verify') return 'bg-blue-50 text-blue-700 border-blue-200';
  if (s === 'partial') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (s === 'refunded') return 'bg-slate-100 text-slate-700 border-slate-300';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

function getStatusBadgeClass(status: string): string {
  const s = status.toLowerCase();
  if (s === 'delivered') return 'bg-emerald-600 text-white';
  if (s === 'shipped') return 'bg-blue-600 text-white';
  if (s === 'confirmed') return 'bg-indigo-600 text-white';
  if (s === 'cancelled' || s === 'returned') return 'bg-red-600 text-white';
  return 'bg-amber-500 text-[#0E1520]';
}

export default function TrackOrderModal({
  open,
  whatsappDigits,
  brandName,
  onClose,
}: TrackOrderModalProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<TrackedOrder[]>([]);
  const [resultSource, setResultSource] = useState<'sheet' | 'local' | 'empty'>('empty');
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setRecentIds(getRecentOrders().slice(0, 4).map((o) => o.orderId));
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const runSearch = async (value: string) => {
    const clean = value.trim();
    if (!clean) {
      setError('Enter your Order ID (e.g. PM-123456) or Mobile Number.');
      return;
    }
    setLoading(true);
    setError('');
    setSearched(false);
    try {
      const res = await trackOrdersLive(clean);
      if (res.error) {
        setError(res.error);
        setResults([]);
      } else {
        setResults(res.orders);
        setResultSource(res.source);
        setSearched(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    playSelectSound();
    runSearch(query);
  };

  const digits = (whatsappDigits || STORE_CONFIG.whatsappDigits).replace(/\D/g, '');
  const storeName = brandName || STORE_CONFIG.brandName;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0E1520]/65 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Track Order"
      onClick={onClose}
    >
      <div
        className="pm-modal-in flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-[#F6F7F9] shadow-2xl sm:max-w-lg sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E9F0] bg-white px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF4EC] text-[#E26E1F]">
              <Package className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#141D2B] sm:text-lg">
                Track Your Order
              </h2>
              <p className="text-[11px] text-[#6B778C]">
                Search by Order ID or Mobile Number
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order tracker"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#526075] hover:bg-[#F1F4F8] hover:text-[#141D2B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="border-b border-[#E5E9F0] bg-white px-4 py-3 sm:px-5">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B778C]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="PM-123456 or 01XXXXXXXXX"
                aria-label="Order ID or Mobile Number"
                className="h-10 w-full rounded-lg border border-[#D5DCE6] bg-[#F8FAFC] pr-8 pl-9 font-mono text-xs text-[#141D2B] placeholder:font-sans placeholder:text-[#8A95A5] focus:border-[#F98636] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F98636]/20 sm:text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setResults([]);
                    setSearched(false);
                    setError('');
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-[#6B778C] hover:bg-[#E5E9F0]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="pm-btn-shine inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#141D2B] px-4 text-xs font-semibold text-white hover:bg-[#233047] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Track'}
            </button>
          </form>

          {recentIds.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[10.5px] font-medium text-[#6B778C]">Recent:</span>
              {recentIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    playSelectSound();
                    setQuery(id);
                    runSearch(id);
                  }}
                  className="rounded-md border border-[#DCE2EB] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#141D2B] transition-colors hover:border-[#F98636] hover:bg-[#FFF4EC] hover:text-[#E26E1F]"
                >
                  {id}
                </button>
              ))}
            </div>
          )}

          {error && (
            <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11.5px] font-medium text-red-700">
              {error}
            </p>
          )}
        </div>

        {/* Results Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#F98636]" />
              <p className="mt-2 text-xs font-medium text-[#526075]">Checking order status…</p>
            </div>
          ) : searched && results.length === 0 ? (
            <div className="rounded-xl border border-[#E5E9F0] bg-white p-6 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F1F4F8] text-[#6B778C]">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="mt-3 font-display text-sm font-bold text-[#141D2B]">
                No matching order found
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#526075]">
                Double-check your Order ID (like <span className="font-mono font-semibold">PM-123456</span>) or mobile number, or message us on WhatsApp for help.
              </p>
              <a
                href={`https://wa.me/${digits}?text=${encodeURIComponent(`Hi ${storeName}, please check the status of my order: ${query.trim()}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Ask on WhatsApp
              </a>
            </div>
          ) : !searched && results.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D5DCE6] bg-white/70 p-6 text-center text-xs text-[#6B778C]">
              Enter your <strong className="text-[#141D2B]">Order ID</strong> (sent on your receipt) or your{' '}
              <strong className="text-[#141D2B]">Mobile Number</strong> to check live delivery &amp; payment status.
            </div>
          ) : (
            results.map((order) => {
              const normalizedStatus = order.status.toLowerCase();
              const isStopped = normalizedStatus === 'cancelled' || normalizedStatus === 'returned';
              const stepIdx = Math.max(
                0,
                PROGRESS_STEPS.findIndex((s) => s.toLowerCase() === normalizedStatus)
              );
              const parsedItems = order.itemsText
                ? order.itemsText.split('|').map((s) => s.trim()).filter(Boolean)
                : [];
              const waUrl = `https://wa.me/${digits}?text=${encodeURIComponent(
                `Hi ${storeName}, I want an update on my order ${order.orderId} (${order.customerName}, ${order.phone}).`
              )}`;

              return (
                <article
                  key={order.orderId}
                  className="overflow-hidden rounded-xl border border-[#E5E9F0] bg-white shadow-2xs"
                >
                  {/* Top Order ID + Status Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF1F5] bg-[#F8FAFC] px-3.5 py-2.5">
                    <div>
                      <div className="font-mono text-sm font-bold text-[#141D2B]">
                        {order.orderId}
                      </div>
                      {(order.orderDate || order.orderTime) && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10.5px] text-[#6B778C]">
                          {order.orderDate && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-[#E26E1F]" />
                              {order.orderDate}
                            </span>
                          )}
                          {order.orderTime && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-[#E26E1F]" />
                              {order.orderTime}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${getStatusBadgeClass(order.status)}`}
                      >
                        {order.status}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getPaymentBadgeClass(order.paymentStatus)}`}
                      >
                        {order.paymentStatus}
                      </span>
                    </div>
                  </div>

                  {/* Live Status Stepper */}
                  <div className="px-3.5 pt-3.5 pb-2">
                    {isStopped ? (
                      <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                        <XCircle className="h-4 w-4 shrink-0" />
                        <span>This order is marked as {order.status}.</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 gap-1">
                        {PROGRESS_STEPS.map((label, idx) => {
                          const done = idx <= stepIdx;
                          const Icon =
                            idx === 0
                              ? Clock
                              : idx === 1
                                ? CheckCircle2
                                : idx === 2
                                  ? Truck
                                  : Package;
                          return (
                            <div key={label} className="flex flex-col items-center text-center">
                              <div
                                className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                                  done
                                    ? 'border-[#141D2B] bg-[#141D2B] text-white'
                                    : 'border-[#DCE2EB] bg-[#F8FAFC] text-[#94A3B8]'
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                              </div>
                              <span
                                className={`mt-1 text-[10px] font-semibold ${
                                  done ? 'text-[#141D2B]' : 'text-[#94A3B8]'
                                }`}
                              >
                                {label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Details */}
                  <div className="space-y-2.5 border-t border-[#EEF1F5] px-3.5 py-3 text-xs text-[#465468]">
                    <div className="grid grid-cols-1 gap-1">
                      <div>
                        <strong className="text-[#141D2B]">Customer:</strong> {order.customerName}{' '}
                        <span className="font-mono text-[#6B778C]">({order.phone})</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6B778C]" />
                        <span>
                          {order.address}
                          {order.city ? `, ${order.city}` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CreditCard className="h-3.5 w-3.5 shrink-0 text-[#6B778C]" />
                        <span>
                          {order.paymentMethod}
                          {order.trxId ? ` · TrxID: ${order.trxId}` : ''}
                        </span>
                      </div>
                    </div>

                    {parsedItems.length > 0 && (
                      <div className="rounded-lg bg-[#F8FAFC] p-2.5">
                        <div className="mb-1 text-[10px] font-semibold tracking-wider text-[#6B778C] uppercase">
                          Items
                        </div>
                        <ul className="space-y-1 text-[11px] text-[#141D2B]">
                          {parsedItems.map((itemLine, i) => (
                            <li key={i} className="leading-snug">
                              • {itemLine}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-[#EEF1F5] pt-2 text-xs">
                      <span className="text-[#526075]">
                        Subtotal {formatBDT(order.subtotal)}
                        {order.discount > 0 ? ` · Disc -${formatBDT(order.discount)}` : ''}
                        {` · Del ${order.deliveryFee === 0 ? 'Free' : formatBDT(order.deliveryFee)}`}
                      </span>
                      <span className="font-display text-sm font-bold text-[#141D2B] tabular-nums">
                        {formatBDT(order.total)}
                      </span>
                    </div>

                    {resultSource === 'local' && (
                      <p className="text-[10.5px] text-amber-700">
                        Showing saved order copy from this phone (redeploy Apps Script for live status updates).
                      </p>
                    )}

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Message Support on WhatsApp
                    </a>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
