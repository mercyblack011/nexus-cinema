import { useId } from 'react';

// CineSearch emblem, from the Logo Kit (CineSearch Logo Kit & Dark Mode UI Guide.pdf):
// a bold "C" arc with film-strip sprockets cut into its left spine and a centred play triangle.
// Drawn on a 100 x 100 grid: arc centre (50,50), radius 30, 18 thick, opening to the right.
// The same geometry is inlined in index.html for the preloader and in public/favicon.svg.

const ARC = 'M72.98 30.72A30 30 0 1 0 72.98 69.28';
const SPINE = 'M29.64 79.08A35.5 35.5 0 0 1 29.64 20.92'; // outer band, 125° to 235°
const SEAM = 'M36.48 79.00A32 32 0 0 1 36.48 21.00'; // thin line between band and arc
const SPROCKETS = [40, 46.67, 53.33, 60];
const PLAY = '45 40.5 45 59.5 61 50';

const PALETTE = {
  // On dark surfaces: glowing violet emblem, white play triangle
  dark: { from: '#4C2BC9', mid: '#7C3AED', to: '#9B6BFF', spine: '#8B6CF6', play: '#FFFFFF' },
  // On light surfaces: deep indigo to violet, dark indigo play triangle
  light: { from: '#3B1E8A', mid: '#5B2BC9', to: '#7C3AED', spine: '#6D4BDC', play: '#3B1E8A' },
};

export function BrandMark({
  size = 32,
  variant = 'dark',
  glow = false,
  className = '',
}: {
  size?: number;
  variant?: 'dark' | 'light';
  glow?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, '');
  const c = PALETTE[variant];
  return (
    <svg width={size} height={size} viewBox="8 8 84 84" className={`shrink-0 ${className}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`g${id}`} x1="20" y1="14" x2="80" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={c.from} />
          <stop offset="0.55" stopColor={c.mid} />
          <stop offset="1" stopColor={c.to} />
        </linearGradient>
        {/* Sprockets are true cut-outs, so the surface shows through */}
        <mask id={`m${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
          <rect width="100" height="100" fill="#fff" />
          {SPROCKETS.map(y => (
            <rect key={y} x="13.4" y={y - 1.7} width="3.4" height="3.4" rx="0.8" fill="#000" />
          ))}
        </mask>
        {glow && (
          <filter id={`f${id}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
        )}
      </defs>
      <g mask={`url(#m${id})`}>
        <path d={ARC} fill="none" stroke={`url(#g${id})`} strokeWidth="18" strokeLinecap="round" />
        <path d={SPINE} fill="none" stroke={c.spine} strokeWidth="7" opacity="0.9" />
        <path d={SEAM} fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="0.6" />
      </g>
      {glow && <polygon points={PLAY} fill={c.play} stroke={c.play} strokeWidth="3" strokeLinejoin="round" opacity="0.6" filter={`url(#f${id})`} />}
      <polygon points={PLAY} fill={c.play} stroke={c.play} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

/** Horizontal lockup: emblem + two-tone wordmark ("Cine" white, "Search" violet). */
export function BrandLockup({ size = 30, textClass = 'text-[19px]' }: { size?: number; textClass?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <BrandMark size={size} />
      <span className={`font-brand font-bold tracking-[-0.03em] leading-none ${textClass}`}>
        <span className="text-white">Cine</span>
        <span className="text-brand-violet">Search</span>
      </span>
    </span>
  );
}
