import { useState, useEffect } from 'react';
import { GarmentSilhouette } from '../types/store';

interface GarmentVisualProps {
  silhouette: GarmentSilhouette;
  colorHex: string;
  imageUrl?: string;
  alt: string;
  className?: string;
}

function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 180;
}

export default function GarmentVisual({
  silhouette,
  colorHex,
  imageUrl,
  alt,
  className = '',
}: GarmentVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  const light = isLightColor(colorHex);
  const stroke = light ? 'rgba(20,29,43,0.18)' : 'rgba(255,255,255,0.12)';
  const shade = light ? 'rgba(20,29,43,0.08)' : 'rgba(0,0,0,0.28)';
  const highlight = light ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.14)';
  const markColor = light ? '#141D2B' : '#FFFFFF';
  const uid = `${silhouette}-${colorHex.replace('#', '')}`;

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center bg-[#ECEFF3] ${className}`}
      role="img"
      aria-label={alt}
    >
      {/* Subtle studio lighting backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.92) 0%, rgba(232,236,242,0.7) 58%, rgba(220,226,235,0.85) 100%)',
        }}
      />

      <svg
        viewBox="0 0 280 280"
        className="relative z-10 h-[84%] w-[84%] transition-transform duration-300"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={`grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={highlight} />
            <stop offset="48%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor={shade} />
          </linearGradient>
          <filter id={`sh-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="14" stdDeviation="10" floodColor="#141D2B" floodOpacity="0.16" />
          </filter>
        </defs>

        {/* Ground contact shadow */}
        <ellipse cx="140" cy="248" rx="70" ry="9" fill="#141D2B" opacity="0.10" />

        {silhouette === 'hoodie' && (
          <g filter={`url(#sh-${uid})`}>
            {/* Back hood volume */}
            <path
              d="M96 66 C96 34, 184 34, 184 66 C182 82, 166 92, 140 92 C114 92, 98 82, 96 66 Z"
              fill={colorHex}
              stroke={stroke}
              strokeWidth="1.4"
            />
            {/* Main hoodie torso + dropped sleeves */}
            <path
              d="M98 72 L52 94 L32 174 L62 184 L80 128 L82 222 L198 222 L200 128 L218 184 L248 174 L228 94 L182 72 Q140 96 98 72 Z"
              fill={colorHex}
              stroke={stroke}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M98 72 L52 94 L32 174 L62 184 L80 128 L82 222 L198 222 L200 128 L218 184 L248 174 L228 94 L182 72 Q140 96 98 72 Z"
              fill={`url(#grad-${uid})`}
            />
            {/* Ribbed cuffs & hem */}
            <rect x="82" y="210" width="116" height="14" rx="3" fill={shade} />
            <path d="M33 166 L64 176 L62 184 L32 174 Z" fill={shade} />
            <path d="M247 166 L216 176 L218 184 L248 174 Z" fill={shade} />
            {/* Hood inner fold & drawstrings */}
            <path
              d="M104 68 Q140 92 176 68 Q166 44 140 44 Q114 44 104 68 Z"
              fill={shade}
            />
            <line x1="127" y1="84" x2="125" y2="128" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="153" y1="84" x2="156" y2="132" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="125" cy="129" r="2.2" fill="#F98636" />
            <circle cx="156" cy="133" r="2.2" fill="#F98636" />
            {/* Kangaroo pocket */}
            <path
              d="M106 168 L174 168 L182 204 L98 204 Z"
              fill={shade}
              stroke={stroke}
              strokeWidth="1"
              strokeLinejoin="round"
            />
            {/* PriyoMan twin slanted mark on left chest */}
            <polygon points="164,116 168,116 162,130 158,130" fill={markColor} />
            <polygon points="171,116 175,116 169,130 165,130" fill="#F98636" />
            <polygon points="178,116 182,116 176,130 172,130" fill="#F98636" />
          </g>
        )}

        {silhouette === 'dropshoulder' && (
          <g filter={`url(#sh-${uid})`}>
            <path
              d="M102 68 L40 92 L24 146 L68 158 L78 122 L78 224 L202 224 L202 122 L212 158 L256 146 L240 92 L178 68 Q140 88 102 68 Z"
              fill={colorHex}
              stroke={stroke}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M102 68 L40 92 L24 146 L68 158 L78 122 L78 224 L202 224 L202 122 L212 158 L256 146 L240 92 L178 68 Q140 88 102 68 Z"
              fill={`url(#grad-${uid})`}
            />
            {/* Thick 1-inch collar rib */}
            <path
              d="M102 68 Q140 94 178 68 Q168 62 140 62 Q112 62 102 68 Z"
              fill={shade}
              stroke={stroke}
              strokeWidth="1.1"
            />
            {/* Drop shoulder seam lines */}
            <line x1="76" y1="82" x2="78" y2="122" stroke={stroke} strokeWidth="1.2" />
            <line x1="204" y1="82" x2="202" y2="122" stroke={stroke} strokeWidth="1.2" />
            {/* Chest emblem */}
            <polygon points="158,118 162,118 156,134 152,134" fill={markColor} />
            <polygon points="166,118 170,118 164,134 160,134" fill="#F98636" />
            <polygon points="174,118 178,118 172,134 168,134" fill="#F98636" />
            <line x1="78" y1="214" x2="202" y2="214" stroke={stroke} strokeWidth="1.2" />
          </g>
        )}

        {silhouette === 'sweatshirt' && (
          <g filter={`url(#sh-${uid})`}>
            <path
              d="M100 68 L48 92 L30 176 L62 186 L82 126 L82 222 L198 222 L198 126 L218 186 L250 176 L232 92 L180 68 Q140 88 100 68 Z"
              fill={colorHex}
              stroke={stroke}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M100 68 L48 92 L30 176 L62 186 L82 126 L82 222 L198 222 L198 126 L218 186 L250 176 L232 92 L180 68 Q140 88 100 68 Z"
              fill={`url(#grad-${uid})`}
            />
            <path d="M104 68 Q140 94 176 68 Q166 60 140 60 Q114 60 104 68 Z" fill={shade} />
            <path d="M132 82 L140 96 L148 82 Z" fill={stroke} />
            <rect x="82" y="210" width="116" height="14" rx="2" fill={shade} />
            <polygon points="158,122 162,122 156,136 152,136" fill={markColor} />
            <polygon points="165,122 169,122 163,136 159,136" fill="#F98636" />
            <polygon points="172,122 176,122 170,136 166,136" fill="#F98636" />
          </g>
        )}

        {silhouette === 'polo' && (
          <g filter={`url(#sh-${uid})`}>
            <path
              d="M104 72 L46 92 L34 142 L74 152 L82 118 L84 224 L196 224 L198 118 L206 152 L246 142 L234 92 L176 72 Q140 84 104 72 Z"
              fill={colorHex}
              stroke={stroke}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M104 72 L46 92 L34 142 L74 152 L82 118 L84 224 L196 224 L198 118 L206 152 L246 142 L234 92 L176 72 Q140 84 104 72 Z"
              fill={`url(#grad-${uid})`}
            />
            {/* Structured collar & placket */}
            <path d="M104 72 L140 94 L118 58 Z" fill={shade} stroke={stroke} strokeWidth="1" />
            <path d="M176 72 L140 94 L162 58 Z" fill={shade} stroke={stroke} strokeWidth="1" />
            <rect x="134" y="88" width="12" height="44" rx="2" fill={shade} />
            <circle cx="140" cy="100" r="2.2" fill="#F8FAFC" />
            <circle cx="140" cy="116" r="2.2" fill="#F8FAFC" />
            <polygon points="160,118 164,118 159,130 155,130" fill="#F98636" />
            <polygon points="167,118 171,118 166,130 162,130" fill={markColor} />
          </g>
        )}

        {silhouette === 'jacket' && (
          <g filter={`url(#sh-${uid})`}>
            <path
              d="M98 66 L44 88 L28 184 L62 192 L80 128 L80 226 L200 226 L200 128 L218 192 L252 184 L236 88 L182 66 Q140 78 98 66 Z"
              fill={colorHex}
              stroke={stroke}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M98 66 L44 88 L28 184 L62 192 L80 128 L80 226 L200 226 L200 128 L218 192 L252 184 L236 88 L182 66 Q140 78 98 66 Z"
              fill={`url(#grad-${uid})`}
            />
            {/* Shirt collar & center snap placket */}
            <path d="M100 66 L140 90 L120 54 Z" fill={shade} stroke={stroke} strokeWidth="1" />
            <path d="M180 66 L140 90 L160 54 Z" fill={shade} stroke={stroke} strokeWidth="1" />
            <line x1="140" y1="88" x2="140" y2="226" stroke={stroke} strokeWidth="2" />
            {[106, 134, 162, 190].map((y) => (
              <circle key={y} cx="140" cy={y} r="2.6" fill="#F98636" />
            ))}
            {/* Twin chest utility pockets */}
            <rect x="96" y="114" width="32" height="34" rx="2" fill={shade} stroke={stroke} strokeWidth="1" />
            <rect x="152" y="114" width="32" height="34" rx="2" fill={shade} stroke={stroke} strokeWidth="1" />
          </g>
        )}

        {silhouette === 'jogger' && (
          <g filter={`url(#sh-${uid})`}>
            <path
              d="M84 48 L196 48 L212 224 L172 224 L148 116 L132 116 L108 224 L68 224 Z"
              fill={colorHex}
              stroke={stroke}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M84 48 L196 48 L212 224 L172 224 L148 116 L132 116 L108 224 L68 224 Z"
              fill={`url(#grad-${uid})`}
            />
            {/* Waistband + drawstring */}
            <rect x="84" y="48" width="112" height="18" rx="3" fill={shade} />
            <line x1="132" y1="62" x2="124" y2="92" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="148" y1="62" x2="156" y2="92" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="124" cy="93" r="2" fill="#F98636" />
            <circle cx="156" cy="93" r="2" fill="#F98636" />
            {/* Ankle cuffs */}
            <rect x="68" y="212" width="40" height="12" rx="3" fill={shade} />
            <rect x="172" y="212" width="40" height="12" rx="3" fill={shade} />
          </g>
        )}

        {(silhouette === 'cap' || silhouette === 'tote') && (
          <g filter={`url(#sh-${uid})`}>
            {/* Structured 6-panel cap */}
            <path
              d="M66 154 C66 86, 214 86, 214 154 L214 166 L66 166 Z"
              fill={colorHex}
              stroke={stroke}
              strokeWidth="1.4"
            />
            <path
              d="M66 154 C66 86, 214 86, 214 154 L214 166 L66 166 Z"
              fill={`url(#grad-${uid})`}
            />
            <path
              d="M52 166 Q140 144 236 172 Q220 198 140 192 Q66 196 52 166 Z"
              fill={colorHex}
              stroke={stroke}
              strokeWidth="1.4"
            />
            <path d="M52 166 Q140 144 236 172 Q220 198 140 192 Q66 196 52 166 Z" fill={shade} />
            <line x1="140" y1="88" x2="140" y2="156" stroke={stroke} strokeWidth="1.2" />
            <circle cx="140" cy="90" r="4" fill={shade} />
            {/* Embroidered orange twin stripes */}
            <polygon points="128,126 135,126 127,146 120,146" fill={markColor} />
            <polygon points="140,126 147,126 139,146 132,146" fill="#F98636" />
            <polygon points="152,126 159,126 151,146 144,146" fill="#F98636" />
          </g>
        )}
      </svg>
    </div>
  );
}
