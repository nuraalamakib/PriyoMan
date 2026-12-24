import { useEffect, useRef, useState } from 'react';
import { ZoomIn } from 'lucide-react';
import { GarmentSilhouette } from '../types/store';
import GarmentVisual from './GarmentVisual';

interface ZoomableImageProps {
  silhouette: GarmentSilhouette;
  colorHex: string;
  imageUrl?: string;
  alt: string;
  className?: string;
  lensSize?: number;
  zoomFactor?: number;
  transitionKey?: string;
}

export default function ZoomableImage({
  silhouette,
  colorHex,
  imageUrl,
  alt,
  className = '',
  lensSize = 148,
  zoomFactor = 2.4,
  transitionKey,
}: ZoomableImageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isPressing, setIsPressing] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [pos, setPos] = useState({ px: 0, py: 0, w: 0, h: 0, top: 0 });
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const hasPhoto = Boolean(imageUrl && !imgFailed);
  const swapKey = transitionKey || `${imageUrl || ''}-${colorHex}`;

  const updatePoint = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const py = Math.max(0, Math.min(rect.height, clientY - rect.top));
    setPos({
      px,
      py,
      w: rect.width,
      h: rect.height,
      top: rect.top,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    setIsTouch(e.pointerType !== 'mouse');
    updatePoint(e.clientX, e.clientY);
    setIsPressing(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPressing) return;
    e.preventDefault();
    setIsTouch(e.pointerType !== 'mouse');
    updatePoint(e.clientX, e.clientY);
  };

  const endPress = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPressing) {
      setIsPressing(false);
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
  };

  const activeLensSize = pos.w > 0
    ? isTouch
      ? Math.min(lensSize, Math.max(108, Math.min(pos.w * 0.42, 138)))
      : Math.min(lensSize, Math.max(96, pos.w * 0.68))
    : lensSize;
  const half = activeLensSize / 2;

  // On touch screens, float the magnifying glass cleanly above the finger so the finger never blocks the view
  const touchGap = 36;
  const lensLeft = isTouch
    ? Math.max(6, Math.min(pos.w - activeLensSize - 6, pos.px - half))
    : pos.px - half;
  const desiredTouchTop = pos.py - activeLensSize - touchGap;
  const minViewportTop = -pos.top + 68;
  const lensTop = isTouch
    ? Math.max(minViewportTop, desiredTouchTop)
    : pos.py - half;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endPress}
      onPointerCancel={endPress}
      onPointerLeave={endPress}
      onContextMenu={(e) => e.preventDefault()}
      style={{ touchAction: 'none' }}
      className={`relative h-full w-full select-none ${
        isPressing ? 'cursor-none' : 'cursor-zoom-in'
      } ${className}`}
    >
      {/* Animated Base Garment Image or Fallback Illustration */}
      <div key={swapKey} className="pm-img-swap h-full w-full overflow-hidden">
        {hasPhoto ? (
          <img
            src={imageUrl}
            alt={alt}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-center"
            draggable={false}
          />
        ) : (
          <GarmentVisual silhouette={silhouette} colorHex={colorHex} alt={alt} />
        )}
      </div>

      {/* Subtle Touch Target Dot at Exact Finger Position */}
      {isPressing && isTouch && pos.w > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-20 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#F98636]/90 shadow-sm"
          style={{ left: `${pos.px}px`, top: `${pos.py}px` }}
        />
      )}

      {/* Press-and-Hold Circular Magnifying Glass Lens */}
      {isPressing && pos.w > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-30 overflow-hidden rounded-full border-2 border-white shadow-[0_12px_32px_rgba(14,21,32,0.42)] ring-2 ring-[#F98636]"
          style={{
            width: `${activeLensSize}px`,
            height: `${activeLensSize}px`,
            left: `${lensLeft}px`,
            top: `${lensTop}px`,
            backgroundColor: '#ECEFF3',
          }}
        >
          {hasPhoto ? (
            <div
              className="h-full w-full bg-no-repeat"
              style={{
                backgroundImage: `url("${imageUrl}")`,
                backgroundSize: `${pos.w * zoomFactor}px ${pos.h * zoomFactor}px`,
                backgroundPosition: `${-(pos.px * zoomFactor - half)}px ${-(pos.py * zoomFactor - half)}px`,
              }}
            />
          ) : (
            <div
              className="relative"
              style={{
                width: `${pos.w}px`,
                height: `${pos.h}px`,
                transform: `translate3d(${half - pos.px * zoomFactor}px, ${half - pos.py * zoomFactor}px, 0) scale(${zoomFactor})`,
                transformOrigin: 'top left',
              }}
            >
              <GarmentVisual silhouette={silhouette} colorHex={colorHex} alt="" />
            </div>
          )}
        </div>
      )}

      {/* Subtle Hold-to-Zoom Hint Badge (hides cleanly while pressing) */}
      {!isPressing && (
        <div className="pointer-events-none absolute right-2 bottom-2 z-10 inline-flex items-center gap-1 rounded-full border border-white/70 bg-white/80 px-1.5 py-0.5 text-[8.5px] leading-tight font-semibold text-[#141D2B] opacity-75 shadow-xs backdrop-blur-xs sm:right-2.5 sm:bottom-2.5 sm:border-white/80 sm:bg-white/92 sm:px-2.5 sm:py-1 sm:text-[10px] sm:opacity-100">
          <ZoomIn className="h-2.5 w-2.5 shrink-0 text-[#E26E1F] sm:h-3 sm:w-3" />
          <span>Hold to Zoom</span>
        </div>
      )}
    </div>
  );
}
