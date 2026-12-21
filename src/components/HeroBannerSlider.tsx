import { useEffect, useState, useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { HeroBanner } from '../types/store';
import { STORE_CONFIG } from '../config';

interface HeroBannerSliderProps {
  banners: HeroBanner[];
  onSelectCategory: (category: string) => void;
}

const SLIDE_MS = 5500;

export default function HeroBannerSlider({ banners, onSelectCategory }: HeroBannerSliderProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  const count = banners.length;
  const safeIndex = count > 0 ? index % count : 0;
  const active = banners[safeIndex];

  // Reset slide index if Google Sheet banner count shrinks
  useEffect(() => {
    if (index >= count && count > 0) setIndex(0);
  }, [count, index]);

  // Preload next banner image for zero-flicker superfast switching
  useEffect(() => {
    if (count < 2) return;
    const next = banners[(safeIndex + 1) % count];
    if (next?.imageUrl && !failedImages[next.id]) {
      const img = new Image();
      img.src = next.imageUrl;
    }
  }, [banners, count, safeIndex, failedImages]);

  // Auto-advance timer
  useEffect(() => {
    if (paused || count < 2) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % count);
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [paused, count, safeIndex]);

  if (!active) return null;

  const goPrev = () => setIndex((i) => (i - 1 + count) % count);
  const goNext = () => setIndex((i) => (i + 1) % count);

  const hasImage = Boolean(active.imageUrl) && !failedImages[active.id];

  const handleCta = () => {
    if (active.targetUrl) {
      window.open(active.targetUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    onSelectCategory(active.targetCategory || 'All');
  };

  return (
    <section
      id="top"
      className="relative w-full overflow-hidden bg-[#111926] text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          setPaused(false);
        }
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(delta) > 48) {
          if (delta < 0) goNext();
          else goPrev();
        }
        touchStartX.current = null;
      }}
      aria-roledescription="carousel"
      aria-label="Featured Campaigns"
    >
      {/* Fixed responsive aspect frame for fast zero-CLS rendering */}
      <div className="relative min-h-[340px] w-full sm:min-h-[420px] lg:min-h-[490px]">
        {/* Background layer */}
        <div
          key={`bg-${active.id}-${safeIndex}`}
          className="absolute inset-0 overflow-hidden"
        >
          {hasImage ? (
            <picture className="block h-full w-full">
              {active.mobileImageUrl && (
                <source media="(max-width: 639px)" srcSet={active.mobileImageUrl} />
              )}
              <img
                src={active.imageUrl}
                alt={active.title}
                referrerPolicy="no-referrer"
                loading={safeIndex === 0 ? 'eager' : 'lazy'}
                decoding="async"
                fetchPriority={safeIndex === 0 ? 'high' : 'auto'}
                onError={() => setFailedImages((prev) => ({ ...prev, [active.id]: true }))}
                className="pm-banner-zoom h-full w-full object-cover object-center"
              />
            </picture>
          ) : (
            /* Editorial Fallback Canvas when no Banner ImageURL is set in Sheet yet */
            <div className="pm-banner-zoom relative h-full w-full bg-[#141D2B]">
              <div
                className="absolute inset-0"
                style={{
                  background:
                    safeIndex % 3 === 0
                      ? 'radial-gradient(ellipse 72% 82% at 76% 42%, rgba(249,134,54,0.36) 0%, rgba(28,42,64,0.45) 48%, #121D2D 100%)'
                      : safeIndex % 3 === 1
                        ? 'radial-gradient(ellipse 70% 85% at 72% 36%, rgba(102,132,166,0.48) 0%, rgba(28,42,64,0.5) 52%, #121D2D 100%)'
                        : 'radial-gradient(ellipse 72% 82% at 78% 52%, rgba(226,110,31,0.38) 0%, rgba(28,42,64,0.46) 50%, #121D2D 100%)',
                }}
              />
              {/* Subtle geometric angled bars echoing PriyoMan logo DNA */}
              <div className="pointer-events-none absolute -right-12 -bottom-24 hidden h-[130%] w-[46%] skew-x-[-24deg] border-l border-white/10 bg-white/[0.025] md:block" />
              <div className="pointer-events-none absolute right-[18%] -bottom-20 hidden h-[95%] w-16 skew-x-[-24deg] bg-[#F98636]/14 md:block" />
              <div className="pointer-events-none absolute right-[11%] -bottom-20 hidden h-[78%] w-16 skew-x-[-24deg] bg-[#F98636]/8 md:block" />

              {/* Clean framed emblem on desktop right side */}
              <div className="pointer-events-none absolute inset-y-0 right-10 hidden items-center lg:flex lg:right-20">
                <div className="flex h-64 w-64 items-center justify-center rounded-3xl border border-white/12 bg-[#141D2B]/70 shadow-2xl">
                  <img
                    src={STORE_CONFIG.logoPath}
                    alt={STORE_CONFIG.brandName}
                    className="h-44 w-44 rounded-2xl object-cover"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Lighter, refined scrim so background image/glow shines through cleanly */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0E1520]/62 via-[#0E1520]/26 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0E1520]/62 via-[#0E1520]/16 to-transparent" />
        </div>

        {/* Foreground Content — Compact & anchored lower for balanced mobile/desktop framing */}
        <div
          key={`fg-${active.id}-${safeIndex}`}
          className="relative z-10 mx-auto flex min-h-[340px] max-w-7xl flex-col justify-end px-4 pt-20 pb-14 sm:min-h-[420px] sm:px-6 sm:pt-24 sm:pb-16 lg:min-h-[490px] lg:px-8 lg:pb-16"
        >
          <div className="max-w-md drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] sm:max-w-lg">
            {active.kicker && (
              <div className="pm-fade-up text-[11px] font-medium tracking-wide text-[#FBA15E] sm:text-xs">
                {active.kicker}
              </div>
            )}

            <h1
              className="pm-fade-up pm-delay-1 mt-1.5 font-display font-bold tracking-tight text-white sm:mt-2"
              style={{
                fontSize: 'clamp(1.6rem, 3.4vw, 2.75rem)',
                lineHeight: 1.08,
                textWrap: 'balance',
              }}
            >
              {active.title}
            </h1>

            {active.subtitle && (
              <p className="pm-fade-up pm-delay-2 mt-2 max-w-md text-xs leading-relaxed text-[#E6ECF5] sm:text-sm">
                {active.subtitle}
              </p>
            )}

            <div className="pm-fade-up pm-delay-3 mt-4 flex flex-wrap items-center gap-3 sm:mt-5">
              <button
                type="button"
                onClick={handleCta}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F98636] px-4 text-xs font-semibold text-[#0E1520] transition-colors hover:bg-[#FBA15E] whitespace-nowrap shrink-0 sm:h-10 sm:px-5 sm:text-[13px]"
              >
                {active.buttonText || 'Shop Now'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <a
                href="#shop"
                className="text-xs font-medium text-white/90 underline decoration-white/40 underline-offset-4 transition-colors hover:text-white hover:decoration-[#F98636] whitespace-nowrap shrink-0 sm:text-[13px]"
              >
                Browse All Items
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Controls Bar: Slide Indicators + Prev/Next/Pause */}
        {count > 1 && (
          <div className="absolute right-0 bottom-3.5 left-0 z-20 mx-auto flex max-w-7xl items-center justify-between px-4 sm:bottom-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              {banners.map((b, i) => {
                const isActive = i === safeIndex;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`Go to banner ${i + 1}: ${b.title}`}
                    className={`group relative h-1.5 overflow-hidden rounded-full transition-all ${
                      isActive ? 'w-10 bg-white/30' : 'w-4 bg-white/35 hover:bg-white/60'
                    }`}
                  >
                    {isActive && (
                      <span
                        key={`prog-${safeIndex}-${paused}`}
                        className={`block h-full w-full bg-[#F98636] ${
                          paused ? '' : 'pm-progress-fill'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
              <span className="ml-1.5 font-mono text-[10px] text-white/80 tabular-nums sm:text-[11px]">
                {String(safeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Play banner slider' : 'Pause banner slider'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E1520]/55 text-white transition-colors hover:bg-[#0E1520]/85"
              >
                {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              </button>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous banner"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E1520]/55 text-white transition-colors hover:bg-[#0E1520]/85"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next banner"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E1520]/55 text-white transition-colors hover:bg-[#0E1520]/85"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
