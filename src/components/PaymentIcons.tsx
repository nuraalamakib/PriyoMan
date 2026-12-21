/**
 * Crisp custom inline vector badges for Cash on Delivery, bKash, Nagad & Bangladesh flag.
 * Zero external image URLs — instant sharp rendering on every device.
 */

export function BdFlagIcon() {
  return (
    <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0 rounded-[2px] shadow-xs" aria-hidden="true">
      <rect width="24" height="16" fill="#006A4E" />
      <circle cx="10.5" cy="8" r="4.5" fill="#F42A41" />
    </svg>
  );
}

export function CodIcon({ active }: { active?: boolean }) {
  return (
    <svg viewBox="0 0 40 32" className="h-8 w-10" fill="none" aria-hidden="true">
      <rect x="4" y="10" width="24" height="17" rx="3" fill={active ? '#141D2B' : '#334561'} />
      <path d="M4 15H28" stroke="#F98636" strokeWidth="2.5" />
      <path d="M13 10V15" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="29" cy="11" r="8" fill="#F98636" stroke="#FFFFFF" strokeWidth="2" />
      <path d="M25.5 11.2L27.9 13.5L32.8 8.8" stroke="#0E1520" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BkashLogoIcon() {
  return (
    <div className="inline-flex items-center gap-1.5" aria-hidden="true">
      <svg viewBox="0 0 36 32" className="h-6 w-7 shrink-0" fill="none">
        <path d="M6 2L19 16L13 21L6 2Z" fill="#E2136E" />
        <path d="M19 16L33 10L25 22L19 16Z" fill="#D11063" />
        <path d="M19 16L25 22L14 30L13 21L19 16Z" fill="#F43A8B" />
        <path d="M6 2L20 5L19 16L6 2Z" fill="#F7599E" />
        <path d="M33 10L29 15L25 22L33 10Z" fill="#B50D54" />
      </svg>
      <span className="font-display text-sm font-bold tracking-tight text-[#E2136E]">bKash</span>
    </div>
  );
}

export function NagadLogoIcon() {
  return (
    <div className="inline-flex items-center gap-1.5" aria-hidden="true">
      <svg viewBox="0 0 32 32" className="h-6 w-6 shrink-0" fill="none">
        <circle cx="16" cy="16" r="14" fill="#F15A24" />
        <path
          d="M16 5.5C19.5 8.5 22 12 22 16C22 19.6 19.3 22.5 16 22.5C12.7 22.5 10 19.6 10 16C10 14.2 10.8 12.6 12 11.4C11.9 13.8 13.2 15.2 14.6 15.2C14.1 12.2 14.8 8.6 16 5.5Z"
          fill="#FFFFFF"
        />
        <circle cx="17.8" cy="17.2" r="2.2" fill="#FBB03B" />
      </svg>
      <span className="font-display text-sm font-bold tracking-tight text-[#E44E19]">Nagad</span>
    </div>
  );
}
