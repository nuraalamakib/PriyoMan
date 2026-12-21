import { useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { GarmentSilhouette } from '../types/store';
import GarmentVisual from './GarmentVisual';

interface ZoomableImageProps {
  silhouette: GarmentSilhouette;
  colorHex: string;
  imageUrl?: string;
  alt: string;
  className?: string;
  showToggleButton?: boolean;
  lensSize?: number;
  zoomFactor?: number;
  compactCard?: boolean;
}

export default function ZoomableImage({
  silhouette,
  colorHex,
  imageUrl,
  alt,
  className = '',
  showToggleButton = true,
  lensSize = 148,
  zoomFactor = 2.4,
  compactCard = false,
}: ZoomableImageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const [touchZoomActive, setTouchZoomActive] = useState(false);
  const [pos, setPos] = useState({ x: 50, y: 50, px: 0, py: 0, w: 0, h: 0 });
  const [imgFailed, setImgFailed] = useState(false);

  const hasPhoto = Boolean(imageUrl && !imgFailed);
  const showLens = hovering || touchZoomActive;

  const updatePoint = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const py = Math.max(0, Math.min(rect.height, clientY - rect.top));
    setPos({
      x: (px / rect.width) * 100,
      y: (py / rect.height) * 100,
      px,
      py,
      w: rect.width,
      h: rect.height,
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    updatePoint(e.clientX, e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchZoomActive) return;
    const touch = e.touches[0];
    if (touch) updatePoint(touch.clientX, touch.clientY);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchZoomActive) return;
    const touch = e.touches[0];
    if (touch) updatePoint(touch.clientX, touch.clientY);
  };

  const toggleMobileZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const el = containerRef.current;
    if (!touchZoomActive && el) {
      const rect = el.getBoundingClientRect();
      setPos({
        x: 50,
        y: 50,
        px: rect.width / 2,
        py: rect.height / 2,
        w: rect.width,
        h: rect.height,
      });
    }
    setTouchZoomActive((prev) => !prev);
  };

  const half = lensSize / 2;

  return (
    <div
      ref={containerRef}
      onMouseEnter={(e) => {
        setHovering(true);
        updatePoint(e.clientX, e.clientY);
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHovering(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      className={`relative h-full w-full overflow-hidden select-none ${
        touchZoomActive ? 'touch-none cursor-crosshair' : 'cursor-zoom-in'
      } ${className}`}
    >
      {/* Base Garment Image or Fallback Illustration */}
      {hasPhoto ? (
        <img
          src={imageUrl}
          alt={alt}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center transition-transform duration-300"
          draggable={false}
        />
      ) : (
        <GarmentVisual silhouette={silhouette} colorHex={colorHex} alt={alt} />
      )}

      {/* Magnifying Glass Circular Lens */}
      {showLens && pos.w > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-20 overflow-hidden rounded-full border-2 border-white shadow-[0_12px_32px_rgba(14,21,32,0.38)] ring-2 ring-[#F98636]/75"
          style={{
            width: `${lensSize}px`,
            height: `${lensSize}px`,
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

      {/* Subtle Magnifier Toggle / Hint Button (essential for mobile touch!) */}
      {showToggleButton && (
        <button
          type="button"
          onClick={toggleMobileZoom}
          aria-label={touchZoomActive ? 'Disable zoom lens' : 'Zoom in image'}
          className={`absolute right-2.5 bottom-2.5 z-30 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold shadow-sm backdrop-blur-xs transition-all ${
            touchZoomActive
              ? 'border-[#F98636] bg-[#141D2B] text-[#F98636]'
              : compactCard
                ? 'border-white/70 bg-white/88 text-[#141D2B] hover:bg-[#141D2B] hover:text-white'
                : 'border-white/80 bg-white/92 text-[#141D2B] hover:bg-[#141D2B] hover:text-white'
          }`}
        >
          {touchZoomActive ? (
            <>
              <ZoomOut className="h-3 w-3" />
              <span>Exit</span>
            </>
          ) : (
            <>
              <ZoomIn className="h-3 w-3" />
              {!compactCard && <span>Zoom</span>}
            </>
          )}
        </button>
      )}
    </div>
  );
}
