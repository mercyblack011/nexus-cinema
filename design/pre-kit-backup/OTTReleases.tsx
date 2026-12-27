import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Film, RefreshCw, Star, Tv, X, AlertCircle, AudioLines, Search, ChevronLeft, ChevronRight, Play, Download, ExternalLink } from 'lucide-react';
import {
  IMAGE_BASE,
  PLATFORMS,
  daysBetween,
  fetchOttReleases,
  languageName,
  localIso,
  type OttItem,
} from '../api/ott';

type TypeFilter = 'all' | 'movie' | 'tv';
type AudioFilter = 'tamil' | 'all';

const AUDIO_OPTIONS: { id: AudioFilter; name: string }[] = [
  { id: 'tamil', name: 'Tamil' },
  { id: 'all', name: 'All languages' },
];

function TamilBadge({ item }: { item: OttItem }) {
  if (item.tamil !== 'dub' && item.tamil !== 'likely') return null;
  const likely = item.tamil === 'likely';
  return (
    <span
      title={likely ? 'No audio data for this platform; released with a Tamil title' : `Tamil audio track, originally ${languageName(item.language)}`}
      className="inline-flex items-center gap-1 rounded-md bg-black/65 backdrop-blur px-1.5 py-0.5 text-[10px] font-semibold text-white"
    >
      <AudioLines size={10} />
      {likely ? 'Tamil dub?' : 'Tamil dub'}
    </span>
  );
}

const TYPE_OPTIONS: { id: TypeFilter; name: string }[] = [
  { id: 'all', name: 'All' },
  { id: 'movie', name: 'Movies' },
  { id: 'tv', name: 'Series' },
];

const platformById = (id: string) => PLATFORMS.find(p => p.id === id);

function formatDate(iso: string, withYear = false) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}

function relativeDay(iso: string, today: string) {
  const n = daysBetween(iso, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Yesterday';
  if (n < 7) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'long' });
  }
  return formatDate(iso);
}

const GROUPS = [
  { title: 'This week', max: 6 },
  { title: 'Last week', max: 13 },
  { title: 'Earlier this month', max: 30 },
  { title: 'Last two months', max: Infinity },
];

// ---------- small pieces ----------

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; name: string; count?: number }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-white/[0.04] p-1 border border-white/[0.06]">
      {options.map(o => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.id)}
            className={`relative px-3.5 sm:px-4 h-9 rounded-lg text-sm font-medium transition-colors duration-200 whitespace-nowrap ${
              active ? 'bg-white text-black shadow-sm' : 'text-foreground-muted hover:text-foreground'
            }`}
          >
            {o.name}
            {o.count !== undefined && (
              <span className={`ml-1.5 tabular text-xs ${active ? 'text-black/50' : 'text-foreground-subtle'}`}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function PlatformBadge({ id, size = 'sm' }: { id: string; size?: 'sm' | 'md' }) {
  const p = platformById(id);
  if (!p) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-semibold text-white ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
      style={{ backgroundColor: p.color }}
    >
      {p.name}
    </span>
  );
}

function Poster({ item, className = '' }: { item: OttItem; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!item.posterPath || failed) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-white/[0.06] to-white/[0.02] ${className}`}>
        {item.type === 'tv' ? <Tv className="text-white/20" size={32} /> : <Film className="text-white/20" size={32} />}
      </div>
    );
  }
  return (
    <img
      src={`${IMAGE_BASE}w342${item.posterPath}`}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

function metaLine(item: OttItem, today: string) {
  const when = relativeDay(item.ottDate, today);
  return item.type === 'tv' && item.seasonLabel ? `${item.seasonLabel} · ${when}` : when;
}

function ReleaseCard({ item, today, onOpen }: { item: OttItem; today: string; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      data-grid-card
      className="group text-left flex flex-col gap-3 rounded-xl focus-visible:outline-offset-4"
      aria-label={`${item.title}, ${item.type === 'tv' ? 'series' : 'movie'}, ${metaLine(item, today)}`}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-panel ring-1 ring-white/[0.06] transition-all duration-300 ease-out-expo group-hover:ring-white/20 group-hover:-translate-y-1 group-hover:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.8)]">
        <Poster item={item} className="absolute inset-0 h-full w-full transition-transform duration-500 ease-out-expo group-hover:scale-[1.04]" />
        <div className="absolute inset-x-0 top-0 p-2 flex justify-between items-start">
          <PlatformBadge id={item.platforms[0]} />
          {item.type === 'tv' && (
            <span className="rounded-md bg-black/60 backdrop-blur px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/90">
              Series
            </span>
          )}
        </div>
        <div className="absolute inset-x-2 bottom-2 flex items-end justify-between gap-1">
          <TamilBadge item={item} />
          {(item.imdbRating || item.rating >= 0.1) && (
            <div className="ml-auto rounded-md bg-black/65 backdrop-blur px-1.5 py-0.5">
              <RatingTag item={item} />
            </div>
          )}
        </div>
      </div>
      <div className="min-w-0 px-0.5">
        <h3 className="text-sm font-medium text-foreground leading-snug line-clamp-2 group-hover:text-white">{item.title}</h3>
        <p className="mt-1 text-xs text-foreground-subtle tabular">
          {metaLine(item, today)}
          {item.estimated && <span className="text-foreground-subtle/80"> · date est.</span>}
        </p>
      </div>
    </button>
  );
}

const HERO_INTERVAL_MS = 7000;

function ratingOf(item: OttItem) {
  return item.imdbRating ?? item.rating;
}

function RatingTag({ item, large = false }: { item: OttItem; large?: boolean }) {
  if (item.imdbRating) {
    return (
      <span className={`inline-flex items-center gap-1.5 font-semibold text-white tabular ${large ? 'text-sm' : 'text-xs'}`}>
        <span className="rounded bg-[#F5C518] px-1 py-px text-[10px] font-black text-black leading-none">IMDb</span>
        {item.imdbRating.toFixed(1)}
        {large && item.imdbVotes ? <span className="font-normal text-white/60">({formatVotes(item.imdbVotes)})</span> : null}
      </span>
    );
  }
  if (item.rating >= 0.1) {
    return (
      <span className={`inline-flex items-center gap-1 font-semibold text-white tabular ${large ? 'text-sm' : 'text-xs'}`}>
        <Star size={large ? 13 : 11} className="fill-amber-400 text-amber-400" />
        {item.rating.toFixed(1)}
      </span>
    );
  }
  return null;
}

function formatVotes(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K votes` : `${n} votes`;
}

/**
 * Full-width hero for the top 3 new releases. All three are on screen at once as cards,
 * so none is hidden; the page leaves them out of the grid to avoid showing them twice.
 */
function Hero({ items, today, onOpen }: { items: OttItem[]; today: string; onOpen: (i: OttItem) => void }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  const autoplay = !paused && !reducedMotion && items.length > 1;
  const item = items[Math.min(active, items.length - 1)];

  const go = useCallback((dir: 1 | -1) => setActive(a => (a + dir + items.length) % items.length), [items.length]);

  useEffect(() => {
    if (!autoplay) return;
    const t = window.setTimeout(() => go(1), HERO_INTERVAL_MS);
    return () => window.clearTimeout(t);
  }, [autoplay, active, go]);

  const origin = ORIGIN_LABEL[item.language] ?? languageName(item.language);
  const platform = platformById(item.platforms[0]);
  const direct = item.links?.[item.platforms.find(p => item.links?.[p]) ?? ''];
  const watchHref = direct?.videoLink ?? direct?.link ?? item.watchPage;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Top rated new releases"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className="relative w-full min-h-[600px] lg:h-[620px] overflow-hidden rounded-3xl ring-1 ring-white/[0.08] bg-panel shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]"
    >
      {/* Backdrops crossfade */}
      {items.map((it, i) => (
        <img
          key={it.key}
          src={it.backdropPath ? `${IMAGE_BASE}w1280${it.backdropPath}` : `${IMAGE_BASE}w780${it.posterPath}`}
          alt=""
          aria-hidden
          fetchPriority={i === 0 ? 'high' : 'auto'}
          className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[1200ms] ease-out-expo ${
            i === active ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.04]'
          }`}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-black/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30" />

      <div className="relative h-full p-6 sm:p-10 lg:p-12 flex flex-col justify-end lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end gap-8 lg:gap-10">
        {/* Copy */}
        <div key={item.key} className="max-w-xl animate-fade-up" aria-live="polite">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-0.5 w-8 rounded-full bg-accent-bright" />
            <span className="text-sm font-medium text-white/85">
              {origin}
              {platform && <> · {platform.name}</>}
            </span>
          </div>
          <h2 className="text-[clamp(2.25rem,5vw,4rem)] font-bold uppercase leading-[0.92] tracking-[-0.02em] text-white line-clamp-2 [text-wrap:balance]">
            {item.title}
          </h2>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/75">
            <RatingTag item={item} large />
            <span className="tabular">{relativeDay(item.ottDate, today) === 'Today' ? 'Out today' : `On OTT ${formatDate(item.ottDate)}`}</span>
            {item.type === 'tv' && item.seasonLabel && <span>{item.seasonLabel}</span>}
            <TamilBadge item={item} />
          </div>
          {item.overview && <p className="mt-4 text-[15px] leading-relaxed text-white/75 line-clamp-3">{item.overview}</p>}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href={watchHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-white text-black text-sm font-semibold transition-all hover:bg-white/90 active:scale-[0.98]"
            >
              <Play size={16} className="fill-black" />
              {direct && platform ? `Watch on ${platform.name}` : 'Where to watch'}
            </a>
            <button
              onClick={() => onOpen(item)}
              className="inline-flex items-center h-12 px-6 rounded-full ring-1 ring-white/40 text-white text-sm font-semibold uppercase tracking-wide transition-all hover:bg-white/10 hover:ring-white/70 active:scale-[0.98]"
            >
              Details
            </button>
          </div>
        </div>

        {/* Top 3 cards + controls */}
        <div className="flex flex-col gap-6 lg:w-[480px]">
          <div className="grid grid-cols-3 gap-3 sm:gap-4" role="tablist" aria-label="Top 3">
            {items.map((it, i) => {
              const on = i === active;
              return (
                <button
                  key={it.key}
                  role="tab"
                  aria-selected={on}
                  aria-label={`${i + 1}. ${it.title}`}
                  data-hero-card
                  onClick={() => (on ? onOpen(it) : setActive(i))}
                  className={`group relative aspect-[2/3] overflow-hidden rounded-2xl text-left transition-all duration-500 ease-out-expo ${
                    on ? 'ring-2 ring-white shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9)] -translate-y-2' : 'ring-1 ring-white/15 opacity-75 hover:opacity-100'
                  }`}
                >
                  <Poster item={it} className="absolute inset-0 h-full w-full transition-transform duration-700 ease-out-expo group-hover:scale-[1.05]" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
                  <span className="absolute top-2 left-3 text-2xl sm:text-3xl font-bold text-white/90 tabular drop-shadow">{String(i + 1).padStart(2, '0')}</span>
                  <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3">
                    <span className="block h-0.5 w-6 rounded-full bg-white/80 mb-2" />
                    <p className="text-[11px] sm:text-xs text-white/70 line-clamp-1">{ORIGIN_LABEL[it.language] ?? languageName(it.language)}</p>
                    <p className="text-xs sm:text-sm font-semibold text-white leading-tight line-clamp-2">{it.title}</p>
                    <div className="mt-1 hidden sm:block"><RatingTag item={it} /></div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4">
            <button onClick={() => go(-1)} aria-label="Previous" className="grid place-items-center h-12 w-12 shrink-0 rounded-full ring-1 ring-white/40 text-white transition-all hover:bg-white/10 hover:ring-white/70 active:scale-95">
              <ChevronLeft size={20} />
            </button>
            <button onClick={() => go(1)} aria-label="Next" className="grid place-items-center h-12 w-12 shrink-0 rounded-full ring-1 ring-white/40 text-white transition-all hover:bg-white/10 hover:ring-white/70 active:scale-95">
              <ChevronRight size={20} />
            </button>
            {/* Progress: which slide, and time until the next one */}
            <div className="relative h-0.5 flex-1 rounded-full bg-white/20 overflow-hidden" aria-hidden>
              <div
                className="absolute inset-y-0 left-0 bg-white/50 transition-[width] duration-500 ease-out-expo"
                style={{ width: `${(active / items.length) * 100}%` }}
              />
              <div
                key={`${active}-${autoplay}`}
                className="absolute inset-y-0 bg-accent-bright"
                style={{
                  left: `${(active / items.length) * 100}%`,
                  width: `${100 / items.length}%`,
                  transformOrigin: 'left',
                  animation: autoplay ? `hero-progress ${HERO_INTERVAL_MS}ms linear forwards` : undefined,
                  transform: autoplay ? undefined : 'scaleX(1)',
                }}
              />
            </div>
            <span className="text-4xl font-bold text-white tabular leading-none" aria-label={`Slide ${active + 1} of ${items.length}`}>
              {String(active + 1).padStart(2, '0')}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

const ORIGIN_LABEL: Record<string, string> = {
  ta: 'Kollywood', te: 'Tollywood', ml: 'Mollywood', hi: 'Bollywood', kn: 'Sandalwood', en: 'Hollywood', ko: 'Korean', ja: 'Japanese',
};

/**
 * Watch and Download open the title on its official service. Download lands on the title page,
 * where the service's app offers offline download. Without a direct link, both go to TMDB's
 * "where to watch in India" page, which links out to each service.
 */
function WatchActions({ item }: { item: OttItem }) {
  const platformId = item.platforms.find(p => item.links?.[p]) ?? item.platforms[0];
  const platform = platformById(platformId);
  const direct = item.links?.[platformId];
  const name = platform?.name ?? 'the platform';
  const watchHref = direct?.videoLink ?? direct?.link ?? item.watchPage;
  const downloadHref = direct?.link ?? item.watchPage;
  const external = { target: '_blank', rel: 'noopener noreferrer' } as const;

  return (
    <div className="mt-5">
      <div className="grid grid-cols-2 gap-3">
        <a
          href={watchHref}
          {...external}
          className="inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-white text-black text-sm font-semibold transition-all hover:bg-white/90 active:scale-[0.98]"
        >
          <Play size={16} className="fill-black" />
          {direct ? `Watch on ${name}` : 'Watch'}
        </a>
        <a
          href={downloadHref}
          {...external}
          className="inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-white/[0.06] ring-1 ring-white/15 text-white text-sm font-semibold transition-all hover:bg-white/[0.1] hover:ring-white/25 active:scale-[0.98]"
        >
          <Download size={16} />
          Download
        </a>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-foreground-subtle">
        <ExternalLink size={11} className="shrink-0" />
        {direct
          ? `Opens on ${name}. Download for offline viewing in the ${name} app (subscription needed).`
          : 'Opens the list of services streaming this in India.'}
      </p>
    </div>
  );
}

function DetailSheet({ item, today, onClose }: { item: OttItem; today: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // w780: the same file the cards use, so it's usually cached and shows at once
  const img = item.backdropPath ? `${IMAGE_BASE}w780${item.backdropPath}` : null;
  const days = daysBetween(item.ottDate, today);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="ott-detail-title">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-in" onClick={onClose} />
      <div className="relative w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-background-elevated ring-1 ring-white/10 shadow-2xl animate-fade-up">
        <div className="relative aspect-[16/8] bg-panel">
          {img && <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-background-elevated via-background-elevated/30 to-transparent" />
          <button
            ref={closeRef}
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 grid place-items-center h-9 w-9 rounded-full bg-black/60 backdrop-blur text-white hover:bg-black/80 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-5 sm:px-7 pb-7 -mt-16 relative flex gap-5">
          <Poster item={item} className="hidden sm:block self-start w-28 h-auto aspect-[2/3] rounded-xl ring-1 ring-white/10 shrink-0 shadow-xl" />
          <div className="min-w-0 flex-1 pt-8 sm:pt-10">
            <h2 id="ott-detail-title" className="text-2xl font-semibold text-white leading-tight">{item.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground-muted">
              <span>{item.type === 'tv' ? 'Series' : 'Movie'}</span>
              {item.language && <span>{languageName(item.language)} original</span>}
              {item.rating >= 0.1 && (
                <span className="inline-flex items-center gap-1 tabular">
                  <Star size={12} className="fill-amber-400 text-amber-400" /> {item.rating.toFixed(1)}
                </span>
              )}
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]">
                <dt className="text-xs text-foreground-subtle">{item.type === 'tv' ? 'Latest episode' : item.estimated ? 'Streaming (est.)' : 'On OTT since'}</dt>
                <dd className="mt-1 text-sm font-medium text-foreground tabular">
                  {formatDate(item.ottDate, true)}
                  <span className="text-foreground-subtle font-normal"> · {days === 0 ? 'today' : `${days}d ago`}</span>
                </dd>
              </div>
              <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]">
                <dt className="text-xs text-foreground-subtle">{item.type === 'tv' ? 'Episode' : 'In cinemas'}</dt>
                <dd className="mt-1 text-sm font-medium text-foreground tabular">
                  {item.type === 'tv' ? item.seasonLabel ?? '-' : item.theatricalDate ? formatDate(item.theatricalDate, true) : 'Direct to OTT'}
                </dd>
              </div>
            </dl>

            <WatchActions item={item} />

            <div className="mt-5">
              <p className="text-xs text-foreground-subtle mb-2">Streaming on</p>
              <div className="flex flex-wrap gap-2">
                {item.platforms.map(p => {
                  const href = item.links?.[p]?.link ?? item.watchPage;
                  return (
                    <a key={p} href={href} target="_blank" rel="noopener noreferrer" className="rounded-md transition-opacity hover:opacity-85" aria-label={`Open on ${platformById(p)?.name}`}>
                      <PlatformBadge id={p} size="md" />
                    </a>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs text-foreground-subtle mb-2">Audio</p>
              {item.audio.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {[...item.audio]
                    .sort((a, b) => Number(b === 'tam') - Number(a === 'tam'))
                    .map(code => (
                      <span
                        key={code}
                        className={`rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                          code === 'tam' ? 'bg-accent/15 ring-accent/40 text-accent-bright' : 'ring-white/10 text-foreground-muted'
                        }`}
                      >
                        {languageName(code)}
                      </span>
                    ))}
                </div>
              ) : (
                <p className="text-sm text-foreground-muted">
                  {item.tamil === 'original'
                    ? 'Tamil (original language)'
                    : item.tamil === 'likely'
                      ? 'No audio track data for this platform. It was released with a Tamil title, so a Tamil dub is likely.'
                      : 'No audio track data yet.'}
                </p>
              )}
            </div>

            {item.overview && <p className="mt-5 text-sm leading-relaxed text-foreground-muted">{item.overview}</p>}
            {item.estimated && (
              <p className="mt-4 text-xs text-foreground-subtle">
                TMDB lists this as streaming in India but has no digital release date yet, so the cinema date is shown.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- page ----------

export default function OTTReleases() {
  const [items, setItems] = useState<OttItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [audio, setAudio] = useState<AudioFilter>('tamil');
  const [type, setType] = useState<TypeFilter>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<OttItem | null>(null);
  const today = localIso();

  const load = useCallback(async (force: boolean, signal?: AbortSignal) => {
    setError(null);
    if (force) setRefreshing(true);
    try {
      const data = await fetchOttReleases(signal, force);
      setItems(data.items);
      setUpdatedAt(data.updatedAt);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Could not load releases');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    load(false, ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  const inAudio = useMemo(() => items.filter(i => audio === 'all' || i.tamil !== null), [items, audio]);
  const inType = useMemo(() => inAudio.filter(i => type === 'all' || i.type === type), [inAudio, type]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? inType.filter(i => i.title.toLowerCase().includes(q)) : inType;
  }, [inType, query]);

  // Hero: top 3 by IMDb rating (enough votes to mean something) among the last 30 days.
  // Movies unless "Series" is picked: a series' rating covers all its seasons, not the new one.
  const hero = useMemo(() => {
    if (query.trim()) return [];
    const pool = visible.filter(
      i => daysBetween(i.ottDate, today) <= 30 && i.backdropPath && (type === 'tv' ? i.type === 'tv' : i.type === 'movie'),
    );
    const score = (i: OttItem) => (i.imdbRating && (i.imdbVotes ?? 0) >= 100 ? i.imdbRating : -1);
    const ranked = [...pool].sort((a, b) => score(b) - score(a) || ratingOf(b) - ratingOf(a) || b.ottDate.localeCompare(a.ottDate));
    return ranked.length >= 3 ? ranked.slice(0, 3) : [];
  }, [visible, today, type, query]);

  // Every visible title is in exactly one place: the hero, or one date group of the grid
  const groups = useMemo(() => {
    const inHero = new Set(hero.map(h => h.key));
    let lower = -1;
    return GROUPS.map(g => {
      const list = visible.filter(i => {
        if (inHero.has(i.key)) return false;
        const d = daysBetween(i.ottDate, today);
        return d > lower && d <= g.max;
      });
      lower = g.max;
      return { ...g, list };
    }).filter(g => g.list.length > 0);
  }, [visible, today, hero]);

  const audioOptions = AUDIO_OPTIONS.map(o => ({ ...o, count: o.id === 'all' ? items.length : items.filter(i => i.tamil !== null).length }));
  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : null;

  return (
    <div className="w-full max-w-7xl mx-auto px-5 sm:px-8 pt-24 sm:pt-28 pb-32 md:pb-20">
      {hero.length === 3 && (
        <div className="mb-14 animate-fade-up">
          {/* Keyed by its titles: a new top 3 (e.g. after switching filters) starts at slide 1 */}
          <Hero key={hero.map(h => h.key).join()} items={hero} today={today} onOpen={setSelected} />
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 animate-fade-up">
        <div>
          <p className="text-sm font-medium text-accent-bright mb-2">India · last 60 days</p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">New on OTT</h1>
          <p className="mt-2 text-foreground-muted max-w-xl">
            Tamil films and series plus Tamil dubs from Telugu, Malayalam, Hindi, Kannada, Hollywood and more, on Netflix,
            Prime Video, JioHotstar, Sun NXT, ZEE5, Sony LIV and aha.
          </p>
          {updatedLabel && <p className="mt-2 text-xs text-foreground-subtle">Updated {updatedLabel}</p>}
        </div>
        <button
          onClick={() => load(true)}
          disabled={refreshing || loading}
          className="self-start sm:self-auto inline-flex items-center gap-2 h-9 px-3.5 rounded-lg text-sm font-medium text-foreground-muted ring-1 ring-white/10 hover:text-foreground hover:bg-white/[0.04] disabled:opacity-50 transition-colors"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Refreshing' : 'Refresh'}
        </button>
      </header>

      {/* Controls */}
      <div className="sticky top-16 z-30 -mx-5 sm:-mx-8 px-5 sm:px-8 py-3 mb-8 bg-background-base/85 backdrop-blur-xl border-b border-white/[0.05]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label="Audio" value={audio} options={audioOptions} onChange={setAudio} />
            <Segmented label="Format" value={type} options={TYPE_OPTIONS} onChange={setType} />
            <label className="relative w-full sm:w-64 sm:ml-auto">
              <span className="sr-only">Find a title</span>
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-subtle pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Find a title"
                className="w-full h-11 pl-9 pr-3 rounded-xl bg-white/[0.04] ring-1 ring-white/[0.08] text-sm text-foreground placeholder:text-foreground-subtle focus:outline-none focus:ring-accent/60"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-8" aria-busy="true" aria-label="Loading releases">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-3">
              <div className="aspect-[2/3] rounded-xl bg-white/[0.04] animate-pulse" />
              <div className="h-3.5 w-3/4 rounded bg-white/[0.04] animate-pulse" />
              <div className="h-3 w-1/3 rounded bg-white/[0.03] animate-pulse" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center text-center py-20 rounded-2xl ring-1 ring-red-500/15 bg-red-500/[0.04]">
          <AlertCircle className="text-red-400 mb-4" size={28} />
          <p className="text-foreground font-medium">Couldn't load releases</p>
          <p className="mt-1 text-sm text-foreground-muted max-w-md">{error}</p>
          <button onClick={() => load(true)} className="mt-6 h-9 px-4 rounded-lg bg-white text-black text-sm font-medium hover:bg-white/90 transition-colors">
            Try again
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center text-center py-24 rounded-2xl ring-1 ring-white/[0.06] bg-white/[0.02]">
          <Calendar className="text-white/25 mb-4" size={28} />
          <p className="text-foreground font-medium">{query ? `No title matching "${query.trim()}"` : 'Nothing new here yet'}</p>
          <p className="mt-1 text-sm text-foreground-muted">
            {query && audio === 'tamil'
              ? 'It may not have a Tamil audio track. Try All languages.'
              : 'No releases in the last 60 days match these filters.'}
          </p>
          {(type !== 'all' || query) && (
            <button
              onClick={() => {
                if (query && audio === 'tamil') { setAudio('all'); return; } // keep the search, widen it
                setType('all');
                setQuery('');
              }}
              className="mt-6 h-9 px-4 rounded-lg ring-1 ring-white/15 text-sm font-medium hover:bg-white/[0.05] transition-colors">
              {query && audio === 'tamil' ? 'Search all languages' : 'Clear filters'}
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-14">
          {groups.map(g => (
            <section key={g.title} aria-labelledby={`g-${g.title}`}>
              <div className="flex items-baseline gap-3 mb-5">
                <h2 id={`g-${g.title}`} className="text-lg font-semibold text-white">{g.title}</h2>
                <span className="text-sm text-foreground-subtle tabular">{g.list.length}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-8">
                {g.list.map(i => (
                  <ReleaseCard key={i.key} item={i} today={today} onOpen={() => setSelected(i)} />
                ))}
              </div>
            </section>
          ))}

          <p className="text-xs text-foreground-subtle">
            Release data from TMDB; audio tracks from Streaming Availability. Dates marked "est." have no confirmed
            digital release date for India. "Tamil dub?" means the platform gives no audio data but the title was released
            with a Tamil name.
          </p>
        </div>
      )}

      {selected && <DetailSheet item={selected} today={today} onClose={() => setSelected(null)} />}
    </div>
  );
}
