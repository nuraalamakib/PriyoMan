import { useEffect, useState, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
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

  const handleCta = () => {
    if (active.targetUrl) {
      window.open(active.targetUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    onSelectCategory(active.targetCategory || 'All');
  };

  // Auto-adjust hero typography cleanly according to Google Sheet text length
  const titleLen = (active.title || '').trim().length;
  const subtitleLen = (active.subtitle || '').trim().length;
  const titleClamp =
    titleLen > 42
      ? 'clamp(0.95rem, 1.9vw, 1.55rem)'
      : titleLen > 24
        ? 'clamp(1.08rem, 2.35vw, 1.9rem)'
        : 'clamp(1.22rem, 2.85vw, 2.35rem)';

  return (
    <section
      id="top"
      className="relative w-full overflow-hidden bg-[#0E1520] text-white"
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
      {/* Responsive aspect frame for crisp zero-CLS rendering on mobile & PC */}
      <div className="relative min-h-[300px] w-full sm:min-h-[410px] lg:min-h-[500px]">
        {/* Stacked Background Slides — silky crossfade & subtle slow zoom */}
        <div className="absolute inset-0 overflow-hidden bg-[#0E1520]">
          {banners.map((banner, i) => {
            const isActive = i === safeIndex;
            const slideHasImage = Boolean(banner.imageUrl) && !failedImages[banner.id];

            return (
              <div
                key={`bg-${banner.id}`}
                aria-hidden={!isActive}
                className={`absolute inset-0 transition-opacity duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isActive ? 'z-[2] opacity-100' : 'z-[1] opacity-0 pointer-events-none'
                }`}
              >
                {slideHasImage ? (
                  <picture className="block h-full w-full">
                    {banner.mobileImageUrl && (
                      <source media="(max-width: 639px)" srcSet={banner.mobileImageUrl} />
                    )}
                    <img
                      src={banner.imageUrl}
                      alt={banner.title}
                      referrerPolicy="no-referrer"
                      loading={i === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      fetchPriority={i === 0 ? 'high' : 'auto'}
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [banner.id]: true }))
                      }
                      className={`h-full w-full object-cover object-center transition-transform duration-[6500ms] ease-out ${
                        isActive ? 'scale-[1.05]' : 'scale-100'
                      }`}
                    />
                  </picture>
                ) : (
                  /* Editorial Fallback Canvas when no Banner ImageURL is set in Sheet yet */
                  <div
                    className={`relative h-full w-full bg-[#141D2B] transition-transform duration-[6500ms] ease-out ${
                      isActive ? 'scale-[1.04]' : 'scale-100'
                    }`}
                  >
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          i % 3 === 0
                            ? 'radial-gradient(ellipse 72% 82% at 76% 42%, rgba(249,134,54,0.36) 0%, rgba(28,42,64,0.45) 48%, #121D2D 100%)'
                            : i % 3 === 1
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
              </div>
            );
          })}

          {/* Light editorial scrim keeps the background photo bright & highlighted while grounding bottom text */}
          <div className="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-t from-[#0A101B]/62 via-[#0A101B]/14 to-transparent" />
          <div className="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-r from-[#0A101B]/30 via-transparent to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
        </div>

        {/* Foreground Copy — Compact, auto-adjusting & anchored bottom-left */}
        <div
          key={`fg-${active.id}-${safeIndex}`}
          className="relative z-10 mx-auto flex min-h-[300px] max-w-7xl flex-col justify-end px-3.5 pt-28 pb-3.5 sm:min-h-[410px] sm:px-6 sm:pt-32 sm:pb-5 lg:min-h-[500px] lg:px-8 lg:pb-7"
        >
          <div
            className={`min-w-0 max-w-md drop-shadow-[0_1px_4px_rgba(0,0,0,0.62)] sm:max-w-lg ${
              count > 1 ? 'pr-[92px] sm:pr-[150px]' : ''
            }`}
          >
            {active.kicker && (
              <div className="pm-fade-up inline-flex max-w-full items-center gap-1.5 text-[9.5px] font-medium tracking-[0.04em] text-[#FDB175] sm:text-[11px]">
                <span className="h-1 w-1 shrink-0 rounded-full bg-[#F98636] shadow-[0_0_6px_rgba(249,134,54,0.85)]" />
                <span className="truncate">{active.kicker}</span>
              </div>
            )}

            <h1
              className="pm-fade-up pm-delay-1 mt-1 break-words font-display font-bold tracking-tight text-white sm:mt-1.5"
              style={{
                fontSize: titleClamp,
                lineHeight: 1.08,
                textWrap: 'balance',
              }}
            >
              {active.title}
            </h1>

            {active.subtitle && (
              <p
                className={`pm-fade-up pm-delay-2 mt-1 max-w-md break-words leading-snug text-[#E2E8F0]/92 line-clamp-2 sm:mt-1.5 sm:line-clamp-3 sm:leading-relaxed ${
                  subtitleLen > 85
                    ? 'text-[9.5px] sm:text-[11.5px]'
                    : 'text-[10.5px] sm:text-[12.5px] lg:text-[13px]'
                }`}
              >
                {active.subtitle}
              </p>
            )}

            <div className="pm-fade-up pm-delay-3 mt-2.5 flex flex-wrap items-center gap-2.5 sm:mt-3.5 sm:gap-3.5">
              <button
                type="button"
                onClick={handleCta}
                className="pm-btn-shine inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg bg-[#F98636] px-3 text-[11px] font-bold text-[#0E1520] shadow-[0_6px_18px_rgba(249,134,54,0.3)] transition-colors hover:bg-[#FBA15E] whitespace-nowrap shrink-0 sm:h-9.5 sm:px-4.5 sm:text-xs"
              >
                <span className="truncate">{active.buttonText || 'Shop Now'}</span>
                <ArrowRight className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
              </button>
              <a
                href="#shop"
                className="text-[10.5px] font-medium text-white/88 underline decoration-white/35 underline-offset-4 transition-colors hover:text-white hover:decoration-[#F98636] whitespace-nowrap shrink-0 sm:text-xs"
              >
                Browse All Items
              </a>
            </div>
          </div>
        </div>

        {/* Bottom-Right Compact Slide Progress Indicator */}
        {count > 1 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 mx-auto flex max-w-7xl justify-end px-3 sm:bottom-5 sm:px-6 lg:bottom-7 lg:px-8">
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A101B]/42 px-2 py-1 backdrop-blur-md sm:px-2.5 sm:py-1.5">
              {banners.map((b, i) => {
                const isActive = i === safeIndex;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`Go to banner ${i + 1}: ${b.title}`}
                    className={`group relative h-1 overflow-hidden rounded-full transition-all duration-300 sm:h-1.5 ${
                      isActive
                        ? count > 4
                          ? 'w-4 bg-white/30 sm:w-6'
                          : 'w-6 bg-white/30 sm:w-8'
                        : count > 4
                          ? 'w-1.5 bg-white/35 hover:bg-white/65 sm:w-2.5'
                          : 'w-2.5 bg-white/35 hover:bg-white/65 sm:w-3.5'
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
              <span className="ml-0.5 font-mono text-[9px] font-medium text-white/90 tabular-nums sm:text-[10px]">
                {String(safeIndex + 1).padStart(2, '0')}/{String(count).padStart(2, '0')}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
