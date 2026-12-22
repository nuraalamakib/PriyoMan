import { useEffect, useState } from 'react';
import { ArrowRight, Flame, Clock } from 'lucide-react';
import { OfferCard } from '../types/store';
import { playSelectSound } from '../lib/sounds';

interface OffersShowcaseProps {
  offers: OfferCard[];
  onSelectCategory: (category: string) => void;
}

function getCountdownParts(endDate?: string, nowMs = Date.now()) {
  if (!endDate) return null;
  const parsed = Date.parse(endDate.includes('T') ? endDate : `${endDate}T23:59:59+06:00`);
  if (!Number.isFinite(parsed)) return null;
  const diff = parsed - nowMs;
  if (diff <= 0) return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return { expired: false, days, hours, minutes, seconds };
}

function getAccentStyles(accent?: OfferCard['accentColor']) {
  switch (accent) {
    case 'crimson':
      return {
        bg: 'from-[#3B0F1A] via-[#231019] to-[#0E1520]',
        badge: 'bg-[#F43F5E] text-white',
        glow: 'bg-[#F43F5E]/25',
        btn: 'bg-[#F43F5E] text-white hover:bg-[#E11D48]',
        discount: 'text-[#FDA4AF]',
      };
    case 'emerald':
      return {
        bg: 'from-[#0C2F26] via-[#102421] to-[#0E1520]',
        badge: 'bg-[#10B981] text-[#052E24]',
        glow: 'bg-[#10B981]/22',
        btn: 'bg-[#10B981] text-[#052E24] hover:bg-[#34D399]',
        discount: 'text-[#6EE7B7]',
      };
    case 'navy':
      return {
        bg: 'from-[#1D2D44] via-[#141D2B] to-[#0E1520]',
        badge: 'bg-[#FFFFFF] text-[#141D2B]',
        glow: 'bg-[#F98636]/20',
        btn: 'bg-white text-[#141D2B] hover:bg-[#F98636] hover:text-[#0E1520]',
        discount: 'text-[#FBA15E]',
      };
    case 'orange':
    default:
      return {
        bg: 'from-[#3A1E0C] via-[#192334] to-[#0E1520]',
        badge: 'bg-[#F98636] text-[#0E1520]',
        glow: 'bg-[#F98636]/28',
        btn: 'bg-[#F98636] text-[#0E1520] hover:bg-[#FBA15E]',
        discount: 'text-[#FBA15E]',
      };
  }
}

export default function OffersShowcase({ offers, onSelectCategory }: OffersShowcaseProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasCountdown = offers.some((o) => Boolean(o.active && o.endDate));

  useEffect(() => {
    if (!hasCountdown) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasCountdown]);

  const visibleOffers = offers.filter((offer) => {
    if (!offer.active) return false;
    const cd = getCountdownParts(offer.endDate, nowMs);
    if (cd && cd.expired) return false;
    return true;
  });

  // Auto-hide entire section when no offers are active in Google Sheet
  if (visibleOffers.length === 0) return null;

  return (
    <section
      aria-label="Special Offers and Flash Sales"
      className="mx-auto max-w-7xl px-3.5 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8"
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E26E1F]">
            <Flame className="h-3.5 w-3.5 animate-pulse" />
            <span>Live Offers</span>
          </div>
          <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-[#141D2B] sm:text-3xl">
            Flash Deals &amp; Photocards
          </h2>
        </div>
        <span className="hidden text-xs text-[#526075] sm:inline">
          Updated live from Google Sheet
        </span>
      </div>

      {/* Horizontal snap strip on mobile, responsive grid on tablet/desktop */}
      <div
        className={`mt-3.5 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 no-scrollbar sm:gap-4 md:grid md:overflow-visible md:pb-0 ${
          visibleOffers.length === 1
            ? 'md:grid-cols-1'
            : visibleOffers.length === 2
              ? 'md:grid-cols-2'
              : 'md:grid-cols-3'
        }`}
      >
        {visibleOffers.map((offer) => {
          const theme = getAccentStyles(offer.accentColor);
          const cd = getCountdownParts(offer.endDate, nowMs);
          const isFlash = (offer.badge || '').toUpperCase().includes('FLASH');

          return (
            <article
              key={offer.id}
              className={`pm-offer-card group relative min-w-[85%] snap-center overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${theme.bg} p-5 text-white shadow-lg transition-all duration-300 hover:-translate-y-1.5 hover:border-[#F98636]/55 hover:shadow-[0_18px_36px_-10px_rgba(249,134,54,0.28)] sm:min-w-[65%] sm:p-6 md:min-w-0`}
            >
              {/* Background Photo (if provided in Sheet "Offers" tab) */}
              {offer.imageUrl && (
                <>
                  <img
                    src={offer.imageUrl}
                    alt={offer.title}
                    loading="lazy"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50 transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0E1520]/95 via-[#0E1520]/75 to-[#0E1520]/30" />
                </>
              )}

              {/* Subtle animated radial accent */}
              <div
                aria-hidden="true"
                className={`pm-offer-glow pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full blur-3xl ${theme.glow}`}
              />

              <div className="relative z-10 flex h-full flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {offer.badge && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wider uppercase ${theme.badge}`}
                      >
                        {isFlash && (
                          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-current" />
                        )}
                        {offer.badge}
                      </span>
                    )}

                    {cd && !cd.expired && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 font-mono text-[10px] font-semibold text-white/95 backdrop-blur-xs tabular-nums">
                        <Clock className="h-3 w-3 text-[#F98636]" />
                        {cd.days > 0 ? `${cd.days}d ` : ''}
                        {String(cd.hours).padStart(2, '0')}:
                        {String(cd.minutes).padStart(2, '0')}:
                        {String(cd.seconds).padStart(2, '0')}
                      </span>
                    )}
                  </div>

                  {offer.discountText && (
                    <div
                      className={`mt-3 font-display text-2xl font-extrabold tracking-tight sm:text-3xl ${theme.discount}`}
                    >
                      {offer.discountText}
                    </div>
                  )}

                  <h3 className="mt-1 font-display text-lg font-bold leading-snug text-white sm:text-xl">
                    {offer.title}
                  </h3>
                  {offer.subtitle && (
                    <p className="mt-1.5 max-w-md text-xs leading-relaxed text-white/80 sm:text-[13px]">
                      {offer.subtitle}
                    </p>
                  )}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => {
                      playSelectSound();
                      onSelectCategory(offer.targetCategory || 'All');
                    }}
                    className={`pm-btn-shine inline-flex h-10 items-center gap-2 rounded-lg px-4 text-xs font-bold shadow-sm ${theme.btn}`}
                  >
                    <span>{offer.buttonText || 'Shop Offer'}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
