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
  const [pos, setPos] = useState({ px: 0, py: 0, w: 0, h: 0 });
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
    updatePoint(e.clientX, e.clientY);
    setIsPressing(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPressing) return;
    e.preventDefault();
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

  const activeLensSize = pos.w > 0 ? Math.min(lensSize, Math.max(96, pos.w * 0.68)) : lensSize;
  const half = activeLensSize / 2;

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
      className={`relative h-full w-full overflow-hidden select-none ${
        isPressing ? 'cursor-none' : 'cursor-zoom-in'
      } ${className}`}
    >
      {/* Animated Base Garment Image or Fallback Illustration */}
      <div key={swapKey} className="pm-img-swap h-full w-full">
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

      {/* Press-and-Hold Circular Magnifying Glass Lens */}
      {isPressing && pos.w > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-20 overflow-hidden rounded-full border-2 border-white shadow-[0_12px_32px_rgba(14,21,32,0.42)] ring-2 ring-[#F98636]"
          style={{
            width: `${activeLensSize}px`,
            height: `${activeLensSize}px`,
            left: `${pos.px - half}px`,
            top: `${pos.py - half}px`,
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
        <div className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/92 px-2.5 py-1 text-[10px] font-semibold text-[#141D2B] shadow-xs backdrop-blur-xs">
          <ZoomIn className="h-3 w-3 shrink-0 text-[#E26E1F]" />
          <span>Hold to Zoom</span>
        </div>
      )}
    </div>
  );
}
