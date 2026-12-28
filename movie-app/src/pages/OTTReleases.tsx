import { Link } from 'react-router-dom';
import { useLinks } from '../api/links';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Calendar, Film, RefreshCw, Star, Tv, X, AlertCircle, AudioLines, Search, ChevronLeft, ChevronRight, Play, Download } from 'lucide-react';
import {
  IMAGE_BASE,
  PLATFORMS,
  daysBetween,
  fetchOttReleases,
  refreshOttReleases,
  languageName,
  localIso,
  type OttItem,
} from '../api/ott';

// Styled to design/CineSearch-UI-Kit.pdf (sections 07–14).

type TypeFilter = 'all' | 'movie' | 'tv';
type AudioFilter = 'tamil' | 'all';

const AUDIO_OPTIONS: { id: AudioFilter; name: string }[] = [
  { id: 'tamil', name: 'Tamil' },
  { id: 'all', name: 'All languages' },
];

const TYPE_OPTIONS: { id: TypeFilter; name: string }[] = [
  { id: 'all', name: 'All' },
  { id: 'movie', name: 'Movies' },
  { id: 'tv', name: 'Series' },
];

const ORIGIN_LABEL: Record<string, string> = {
  ta: 'Kollywood', te: 'Tollywood', ml: 'Mollywood', hi: 'Bollywood', kn: 'Sandalwood', en: 'Hollywood', ko: 'Korean', ja: 'Japanese',
};
const originOf = (item: OttItem) => ORIGIN_LABEL[item.language] ?? languageName(item.language);

const platformById = (id: string) => PLATFORMS.find(p => p.id === id);

function formatDate(iso: string, withYear = false) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}

function shiftIso(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - days));
  return t.toISOString().slice(0, 10);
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
  className = '',
}: {
  label: string;
  value: T;
  options: { id: T; name: string; count?: number }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`ui-seg ${className}`}>
      {options.map(o => (
        <button key={o.id} role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)}>
          {o.name}
          {o.count !== undefined && <em>{o.count}</em>}
        </button>
      ))}
    </div>
  );
}

function PlatformChip({ id }: { id: string }) {
  const p = platformById(id);
  if (!p) return null;
  return (
    <span className="ui-plat">
      <i style={{ backgroundColor: p.color }} />
      {p.name}
    </span>
  );
}

function RatingTag({ item, big = false }: { item: OttItem; big?: boolean }) {
  if (item.imdbRating) {
    return (
      <span className={`ui-imdb ${big ? 'ui-imdb-big' : ''}`}>
        <b>IMDb</b>
        {item.imdbRating.toFixed(1)}
      </span>
    );
  }
  if (item.rating >= 0.1) {
    return (
      <span className={`ui-imdb ${big ? 'ui-imdb-big' : ''} !pl-1.5`} title="TMDB user score">
        <Star size={big ? 13 : 11} className="fill-imdb text-imdb" />
        {item.rating.toFixed(1)}
      </span>
    );
  }
  return null;
}

function formatVotes(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K votes` : `${n} votes`;
}

function TamilTag({ item }: { item: OttItem }) {
  if (item.tamil === 'original') return <span className="ui-tag ui-tag-tamil-solid">Tamil</span>;
  if (item.tamil === 'dub')
    return (
      <span className="ui-tag ui-tag-tamil" title={`Tamil audio track, originally ${languageName(item.language)}`}>
        <AudioLines size={12} />
        Tamil dub
      </span>
    );
  if (item.tamil === 'likely')
    return (
      <span className="ui-tag ui-tag-warn" title="No audio data for this platform; released with a Tamil title">
        Tamil likely
      </span>
    );
  return null;
}

function Poster({ item, className = '', size = 'w342' }: { item: OttItem; className?: string; size?: string }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (!item.posterPath || failed) {
    return (
      <div className={`flex flex-col items-center justify-center gap-2.5 p-4 text-center text-txt-4 bg-gradient-to-br from-ink-700 to-ink-800 ${className}`}>
        {item.type === 'tv' ? <Tv size={28} /> : <Film size={28} />}
        <span className="font-display text-[15px] font-bold leading-tight text-txt-2 line-clamp-3">{item.title}</span>
      </div>
    );
  }
  return (
    <>
      {/* Shimmer behind a filling poster until it loads (only for posters that fill a frame) */}
      {!loaded && className.includes('absolute') && <span aria-hidden className="ui-skel absolute inset-0" />}
      <img
        src={`${IMAGE_BASE}${size}${item.posterPath}`}
        alt=""
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`object-cover transition-[opacity,filter,transform] duration-400 ease-move ${loaded ? 'opacity-100 blur-0' : 'opacity-0 blur-md'} ${className}`}
      />
    </>
  );
}

/** Meta line under a card: "Tamil dub" (teal) · episode · day */
function MetaLine({ item, today }: { item: OttItem; today: string }) {
  const parts: ReactNode[] = [];
  if (item.tamil === 'dub') parts.push(<span key="d" className="text-tamil font-medium">Tamil dub</span>);
  if (item.tamil === 'likely') parts.push(<span key="d" className="text-warning font-medium">Tamil dub?</span>);
  if (item.type === 'tv' && item.seasonLabel) parts.push(<span key="s">{item.seasonLabel}</span>);
  parts.push(<span key="w">{relativeDay(item.ottDate, today)}{item.estimated ? ' (est.)' : ''}</span>);
  return (
    <p className="mt-0.5 text-[12.5px] leading-[18px] text-txt-3 truncate tabular">
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && <span className="mx-1.5 text-txt-4">·</span>}
          {p}
        </span>
      ))}
    </p>
  );
}

function ariaMeta(item: OttItem, today: string) {
  const when = relativeDay(item.ottDate, today);
  return item.type === 'tv' && item.seasonLabel ? `${item.seasonLabel} · ${when}` : when;
}

/** Grid card. `rank` (1-3) marks the top 3 at the start of "This week" with a big outlined number. */
function ReleaseCard({ item, today, onOpen, index, rank }: { item: OttItem; today: string; onOpen: () => void; index: number; rank?: number }) {
  return (
    <button
      onClick={onOpen}
      data-grid-card
      className="group min-w-0 flex flex-col justify-start text-left rounded-xl focus-visible:outline-none ui-enter"
      style={index < 14 ? { animationDelay: `${index * 25}ms` } : { animation: 'none' }}
      aria-label={`${rank ? `Number ${rank}: ` : ''}${item.title}, ${item.type === 'tv' ? 'series' : 'movie'}, ${ariaMeta(item, today)}`}
    >
      <div className="@container relative w-full">
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-ink-850 shadow-[0_0_0_1px_var(--color-line)] transition-[transform,box-shadow] duration-400 ease-enter group-hover:-translate-y-1 group-hover:shadow-[0_0_0_1px_rgba(255,255,255,0.14),0_18px_36px_-10px_rgba(0,0,0,0.8)] group-focus-visible:-translate-y-1 group-focus-visible:shadow-[0_0_0_2px_var(--color-ink-900),0_0_0_4px_var(--color-iris-400),0_18px_36px_-10px_rgba(0,0,0,0.8)]">
        <Poster item={item} className="absolute inset-0 h-full w-full group-hover:scale-[1.04]" />
        {/* top and bottom shade so the chips stay readable */}
        <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(180deg,rgba(0,0,0,0.35),transparent_22%,transparent_72%,rgba(0,0,0,0.55))] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]" />
        <div className="absolute top-2 left-2 z-[1]">
          <PlatformChip id={item.platforms[0]} />
        </div>
        <div className="absolute bottom-2 right-2 z-[1]">
          <RatingTag item={item} />
        </div>
      </div>
        {rank && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-3.5 bottom-[4%] z-[2] select-none text-[82cqw] leading-[0.73] tracking-[-0.06em] font-black [font-family:'Arial_Black','Arial_Bold',var(--font-display),sans-serif] text-transparent [-webkit-text-stroke:4px_#fff] transition-transform duration-400 ease-enter group-hover:-translate-y-1 group-focus-visible:-translate-y-1"
          >
            {rank}
          </span>
        )}
      </div>
      <h3 className="mt-2.5 text-sm leading-5 font-semibold text-txt line-clamp-2">{item.title}</h3>
      <MetaLine item={item} today={today} />
    </button>
  );
}

function SkeletonCard() {
  return (
    <div>
      <div className="aspect-[2/3] rounded-xl ui-skel" />
      <div className="mt-3 h-3 w-[85%] rounded-md ui-skel" />
      <div className="mt-2 h-3 w-[55%] rounded-md ui-skel" />
    </div>
  );
}

const HERO_INTERVAL_MS = 7000;

function ratingOf(item: OttItem) {
  return item.imdbRating ?? item.rating;
}

/**
 * Hero panel for the top 3 new releases by IMDb. All three cards are always on screen
 * (desktop and mobile), so none is hidden; the grid leaves them out to avoid showing them twice.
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

  const platform = platformById(item.platforms[0]);
  const out = relativeDay(item.ottDate, today) === 'Today' ? 'Out today' : `On OTT ${formatDate(item.ottDate)}`;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Top rated new releases"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className="relative w-full min-h-[520px] sm:min-h-[600px] lg:min-h-0 lg:h-[560px] overflow-hidden rounded-3xl lg:rounded-[32px] bg-ink-850 shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_40px_80px_-30px_rgba(0,0,0,0.9)]"
    >
      {/* Backdrops crossfade + settle from 1.04, 1200 ms */}
      {items.map((it, i) => (
        <img
          key={it.key}
          src={it.backdropPath ? `${IMAGE_BASE}w1280${it.backdropPath}` : `${IMAGE_BASE}w780${it.posterPath}`}
          alt=""
          aria-hidden
          fetchPriority={i === 0 ? 'high' : 'auto'}
          className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[1200ms] ease-enter ${
            i === active ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.04]'
          }`}
        />
      ))}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,8,11,0.94)_0%,rgba(8,8,11,0.7)_42%,rgba(8,8,11,0.15)_100%),linear-gradient(0deg,rgba(8,8,11,0.92),transparent_60%)]" />

      <div className="relative h-full p-5 sm:p-10 lg:p-[52px] flex flex-col justify-end lg:grid lg:grid-cols-[minmax(0,1fr)_470px] lg:items-end gap-7 lg:gap-12">
        {/* Copy */}
        <div key={item.key} className="max-w-xl ui-enter" aria-live="polite">
          <p className="ui-eyebrow">
            {originOf(item)}
            {platform && <> · {platform.name}</>}
          </p>
          <h2 className="mt-3.5 mb-4 font-display text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-[1] tracking-[-0.03em] text-txt line-clamp-2 [text-wrap:balance]">
            {item.title}
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-txt-2">
            <RatingTag item={item} big />
            {item.imdbVotes ? <span className="text-[13px] text-txt-3">{formatVotes(item.imdbVotes)}</span> : null}
            <span className="w-px h-3.5 bg-white/20" aria-hidden />
            <span className="inline-flex items-center gap-1.5 tabular">
              <Calendar size={14} />
              {out}
            </span>
            {item.type === 'tv' && item.seasonLabel && <span>{item.seasonLabel}</span>}
            {item.tamil === 'dub' || item.tamil === 'likely' ? <TamilTag item={item} /> : null}
          </div>
          {item.overview && <p className="mt-4 text-[15px] sm:text-base leading-[25px] text-txt-2 line-clamp-3 max-w-[540px]">{item.overview}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link to={`/watch?type=${item.type}&id=${item.id}`} className="ui-btn ui-btn-primary ui-btn-lg">
              <Play size={17} className="fill-current" />
              Watch
            </Link>
            <button onClick={() => onOpen(item)} className="ui-btn ui-btn-secondary ui-btn-lg">
              Details
            </button>
          </div>
        </div>

        {/* Top 3 cards + controls */}
        <div className="flex flex-col gap-5 lg:gap-6">
          <div className="grid grid-cols-3 items-end gap-3 sm:gap-3.5" role="tablist" aria-label="Top 3">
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
                  className={`group relative aspect-[2/3] overflow-hidden rounded-2xl text-left transition-[transform,opacity,box-shadow] duration-700 ease-move focus-visible:outline-none ${
                    on
                      ? 'opacity-100 -translate-y-2.5 shadow-[0_0_0_2px_var(--color-soft-lavender),0_24px_40px_-12px_rgba(0,0,0,0.9)]'
                      : 'opacity-70 hover:opacity-100 shadow-[0_0_0_1px_rgba(255,255,255,0.1)] focus-visible:shadow-[0_0_0_2px_var(--color-iris-400)]'
                  }`}
                >
                  <Poster item={it} className="absolute inset-0 h-full w-full group-hover:scale-[1.05] !duration-700" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 to-transparent to-55%" />
                  <span className="absolute top-2 left-3 font-display text-xl sm:text-[22px] font-extrabold text-white tabular [text-shadow:0_2px_8px_rgba(0,0,0,0.6)]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3">
                    <p className="text-[10px] uppercase tracking-[0.06em] text-txt-2 line-clamp-1">{originOf(it)}</p>
                    <p className="mt-0.5 text-xs sm:text-[13px] font-semibold leading-[17px] text-white line-clamp-2">{it.title}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <button onClick={() => go(-1)} aria-label="Previous" className="ui-iconbtn">
              <ChevronLeft size={18} />
            </button>
            <button onClick={() => go(1)} aria-label="Next" className="ui-iconbtn">
              <ChevronRight size={18} />
            </button>
            {/* Which slide, and time until the next one */}
            <div className="relative mx-2 h-[3px] flex-1 rounded-full bg-white/15 overflow-hidden" aria-hidden>
              <div
                className="absolute inset-y-0 left-0 bg-white/40 transition-[width] duration-500 ease-move"
                style={{ width: `${(active / items.length) * 100}%` }}
              />
              <div
                key={`${active}-${autoplay}`}
                className="absolute inset-y-0 bg-soft-lavender rounded-full"
                style={{
                  left: `${(active / items.length) * 100}%`,
                  width: `${100 / items.length}%`,
                  transformOrigin: 'left',
                  animation: autoplay ? `hero-progress ${HERO_INTERVAL_MS}ms linear forwards` : undefined,
                  transform: autoplay ? undefined : 'scaleX(1)',
                }}
              />
            </div>
            <span className="font-display font-extrabold tracking-[-0.03em] leading-none text-txt tabular">
              <span className="text-[34px] sm:text-[40px]" aria-label={`Slide ${active + 1} of ${items.length}`}>
                {String(active + 1).padStart(2, '0')}
              </span>
              <span className="ml-0.5 text-base font-semibold text-txt-3" aria-hidden>/{String(items.length).padStart(2, '0')}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Watch opens our Watch page for the title (/watch?type=…&id=…), same tab.
 * Download opens Audio check for the title on the other site (SITE_ORIGIN + title).
 */
// Download link: everything before the title, set on the admin page (/mercyblack011).
// The title is added at the end (spaces become +). Default is in api/links.ts.
const audioCheckHref = (base: string, title: string) => base + encodeURIComponent(title).replace(/%20/g, '+');

function WatchActions({ item }: { item: OttItem }) {
  const links = useLinks();
  return (
    <div>
      <div className="flex gap-3">
        <Link to={`/watch?type=${item.type}&id=${item.id}`} className="ui-btn ui-btn-primary flex-1">
          <Play size={16} className="fill-current" />
          Watch
        </Link>
        <a href={audioCheckHref(links.download, item.title)} target="_blank" rel="noopener noreferrer" className="ui-btn ui-btn-secondary">
          <Download size={16} />
          Download
        </a>
      </div>
    </div>
  );
}

/** Desktop: side sheet from the right. Mobile: bottom sheet. Esc or the scrim closes it. */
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

  const img = item.backdropPath ? `${IMAGE_BASE}w780${item.backdropPath}` : null;
  const days = daysBetween(item.ottDate, today);

  return (
    <div className="fixed inset-0 z-[60] font-ui" role="dialog" aria-modal="true" aria-labelledby="ott-detail-title">
      <div className="absolute inset-0 bg-ink-950/75 backdrop-blur-[2px] animate-[ui-fade_240ms_var(--ease-enter)_both]" onClick={onClose} />
      <aside
        className="absolute inset-x-0 bottom-0 max-h-[88vh] rounded-t-[28px] sm:inset-x-auto sm:top-0 sm:right-0 sm:bottom-0 sm:max-h-none sm:w-[520px] sm:rounded-none overflow-y-auto overscroll-contain bg-ink-850 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_-20px_60px_rgba(0,0,0,0.7)] sm:shadow-[inset_1px_0_0_rgba(255,255,255,0.08),-32px_0_80px_-16px_rgba(0,0,0,0.9)] animate-[ui-sheet-up_400ms_var(--ease-enter)_both] sm:animate-[ui-sheet-right_400ms_var(--ease-enter)_both]"
      >
        <div className="relative h-[200px] sm:h-[260px] bg-ink-800">
          {img && <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-850 to-transparent to-70%" />
          <span className="sm:hidden absolute top-3 left-1/2 -translate-x-1/2 w-10 h-[5px] rounded-full bg-white/30" aria-hidden />
          <button ref={closeRef} onClick={onClose} aria-label="Close" className="ui-iconbtn ui-iconbtn-sm ui-iconbtn-glass absolute top-4 right-4">
            <X size={16} />
          </button>
        </div>

        <div className="relative px-5 sm:px-8 pb-8 -mt-[90px]">
          <div className="flex items-end gap-5 mb-6">
            <Poster item={item} className="w-[96px] sm:w-[118px] aspect-[2/3] h-auto rounded-xl shrink-0 shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_16px_32px_-8px_rgba(0,0,0,0.8)]" />
            <div className="min-w-0 pb-1">
              <p className="ui-label !text-txt-2">
                {originOf(item)} · {item.type === 'tv' ? 'Series' : 'Movie'}
              </p>
              <h2 id="ott-detail-title" className="mt-1.5 mb-2.5 font-display text-[22px] sm:text-[26px] font-bold leading-[1.15] tracking-[-0.015em] text-txt">
                {item.title}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <RatingTag item={item} big />
                {item.imdbVotes ? <span className="text-[13px] text-txt-3">{item.imdbVotes.toLocaleString('en-IN')} votes</span> : null}
                <TamilTag item={item} />
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 mb-5">
            <div className="rounded-xl bg-white/[0.04] px-3.5 py-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
              <dt className="ui-label">{item.type === 'tv' ? 'Latest episode' : item.estimated ? 'Streaming (est.)' : 'On OTT'}</dt>
              <dd className="mt-1 text-sm font-semibold text-txt tabular">
                {formatDate(item.ottDate, true)}
                <span className="font-normal text-txt-3"> · {days === 0 ? 'today' : `${days}d ago`}</span>
              </dd>
            </div>
            <div className="rounded-xl bg-white/[0.04] px-3.5 py-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
              <dt className="ui-label">{item.type === 'tv' ? 'Episode' : 'In theatres'}</dt>
              <dd className="mt-1 text-sm font-semibold text-txt tabular">
                {item.type === 'tv' ? item.seasonLabel ?? '–' : item.theatricalDate ? formatDate(item.theatricalDate, true) : 'Direct to OTT'}
              </dd>
            </div>
          </dl>

          <WatchActions item={item} />

          <h3 className="ui-label mt-6 mb-2.5">Streaming on</h3>
          <div className="flex flex-wrap gap-2">
            {item.platforms.map(p => (
              <a
                key={p}
                href={item.links?.[p]?.link ?? item.watchPage}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md transition-opacity hover:opacity-80"
                aria-label={`Open on ${platformById(p)?.name}`}
              >
                <PlatformChip id={p} />
              </a>
            ))}
          </div>

          <h3 className="ui-label mt-6 mb-2.5">Audio</h3>
          {item.audio.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {[...item.audio]
                .sort((a, b) => Number(b === 'tam') - Number(a === 'tam'))
                .map(code => (
                  <span key={code} className={`ui-tag ${code === 'tam' ? 'ui-tag-tamil' : ''}`}>
                    {languageName(code)}
                  </span>
                ))}
            </div>
          ) : (
            <p className="text-sm text-txt-2">
              {item.tamil === 'original'
                ? 'Tamil (original language)'
                : item.tamil === 'likely'
                  ? 'No audio track data for this platform. It was released with a Tamil title, so a Tamil dub is likely.'
                  : 'No audio track data yet.'}
            </p>
          )}

          {item.overview && (
            <>
              <h3 className="ui-label mt-6 mb-2.5">Overview</h3>
              <p className="text-[15px] leading-6 text-txt-2">{item.overview}</p>
            </>
          )}
          {item.estimated && (
            <p className="mt-4 text-xs text-txt-3">
              TMDB lists this as streaming in India but has no digital release date yet, so the cinema date is shown.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}

function StateBox({ tone = 'info', icon, title, text, children }: { tone?: 'info' | 'error'; icon: ReactNode; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="ui-panel rounded-[20px] px-7 py-12 sm:py-16 flex flex-col items-center text-center">
      <span className={`grid place-items-center w-[60px] h-[60px] rounded-full ${tone === 'error' ? 'bg-danger/12 text-[#FF8A8E]' : 'bg-iris-500/12 text-iris-300'}`}>{icon}</span>
      <h2 className="mt-3.5 mb-1.5 text-lg font-semibold text-txt">{title}</h2>
      <p className="text-sm text-txt-2 max-w-md">{text}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-3">{children}</div>}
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

  // Refresh: starts a rebuild of the list on GitHub and waits for it (about 30 seconds)
  const [refreshNote, setRefreshNote] = useState<string | null>(null);
  const shownAt = useRef<string | null>(null);
  shownAt.current = updatedAt;

  const load = useCallback(async (force: boolean, signal?: AbortSignal) => {
    setError(null);
    setRefreshNote(null);
    if (force) setRefreshing(true);
    try {
      if (force) {
        const before = shownAt.current;
        const { data, fresh } = await refreshOttReleases(before, signal, stage =>
          setRefreshNote(stage === 'starting' ? 'Asking for the latest releases…' : 'Building the latest list… about 30 seconds'),
        );
        setItems(data.items);
        setUpdatedAt(data.updatedAt);
        setRefreshNote(fresh ? null : 'Already up to date');
      } else {
        const data = await fetchOttReleases(signal, false);
        setItems(data.items);
        setUpdatedAt(data.updatedAt);
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Could not load releases');
      setRefreshNote(null);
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

  // Each title is in one date group; the hero's top 3 are also repeated, numbered, at the start of "This week"
  const groups = useMemo(() => {
    const inHero = new Set(hero.map(h => h.key));
    let lower = -1;
    return GROUPS.map(g => {
      const from = lower;
      const list = visible.filter(i => {
        if (inHero.has(i.key)) return false;
        const d = daysBetween(i.ottDate, today);
        return d > from && d <= g.max;
      });
      lower = g.max;
      // Date range shown on the right of the section header
      const oldest = list.reduce((m, i) => (i.ottDate < m ? i.ottDate : m), today);
      const start = g.max === Infinity ? oldest : shiftIso(today, g.max);
      const end = shiftIso(today, from + 1);
      return { ...g, list, range: `${formatDate(start)} – ${formatDate(end)}` };
    }).filter(g => g.list.length > 0 || (g.title === 'This week' && hero.length === 3));

  }, [visible, today, hero]);

  const audioOptions = AUDIO_OPTIONS.map(o => ({ ...o, count: o.id === 'all' ? items.length : items.filter(i => i.tamil !== null).length }));
  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : null;

  return (
    <div className="ui-page w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 pt-[72px] md:pt-24 pb-32 md:pb-20">
      {hero.length === 3 && (
        <div className="ui-enter">
          {/* Keyed by its titles: a new top 3 (e.g. after switching filters) starts at slide 1 */}
          <Hero key={hero.map(h => h.key).join()} items={hero} today={today} onOpen={setSelected} />
        </div>
      )}

      {/* Title row */}
      <header className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5 ui-enter ${hero.length === 3 ? 'mt-10 md:mt-14' : 'mt-4'}`} style={{ animationDelay: '60ms' }}>
        <div>
          <p className="ui-eyebrow">India · last 60 days</p>
          <h1 className="mt-2.5 mb-2 font-display text-[34px] leading-[38px] md:text-5xl md:leading-[52px] font-bold tracking-[-0.025em] text-txt">New on OTT</h1>
          <p className="text-[15px] leading-6 text-txt-2 max-w-xl">
            Tamil films, series and Tamil dubs on Netflix, Prime Video, JioHotstar, Sun NXT, ZEE5, Sony LIV and aha.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[13px] text-txt-3">
          <span aria-live="polite">
            {refreshing
              ? refreshNote ?? 'Getting the latest releases…'
              : [refreshNote, updatedLabel && `Updated ${updatedLabel}`].filter(Boolean).join(' · ') || null}
          </span>
          <button
            onClick={() => load(true)}
            disabled={refreshing || loading}
            aria-label={refreshing ? 'Refreshing' : 'Refresh'}
            title="Get the latest releases (takes about 30 seconds)"
            className="ui-iconbtn ui-iconbtn-sm"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>

      {/* Filter toolbar: scrolls away with the page (not sticky) */}
      <div className="py-2.5">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 sm:p-2.5 sm:rounded-[28px] sm:bg-ink-850/85 sm:backdrop-blur-xl sm:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)]">
          <Segmented label="Audio" value={audio} options={audioOptions} onChange={setAudio} className="ui-seg-full sm:inline-flex" />
          <div className="flex items-center gap-2.5 sm:contents">
            <Segmented label="Format" value={type} options={TYPE_OPTIONS} onChange={setType} className="ui-seg-compact shrink-0" />
            <label className="ui-input !bg-ink-800 flex-1 min-w-0 sm:flex-none sm:w-[280px] sm:ml-auto">
              <Search size={17} className="shrink-0" />
              <span className="sr-only">Find a title</span>
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => e.key === 'Escape' && setQuery('')}
                placeholder="Find a title"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="ui-clear">
                  <X size={14} />
                </button>
              )}
            </label>
          </div>
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-x-3 sm:gap-x-5 gap-y-7" aria-busy="true" aria-label="Loading releases">
          {Array.from({ length: 14 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : error ? (
        <div className="mt-8">
          <StateBox tone="error" icon={<AlertCircle size={26} />} title="Couldn't load new releases" text={error}>
            <button onClick={() => load(true)} className="ui-btn ui-btn-primary">
              <RefreshCw size={16} />
              Try again
            </button>
          </StateBox>
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-8">
          <StateBox
            icon={query ? <Search size={26} /> : <Calendar size={26} />}
            title={query ? `No ${audio === 'tamil' ? 'Tamil ' : ''}titles match "${query.trim()}"` : 'Nothing new here yet'}
            text={
              query && audio === 'tamil'
                ? 'It may not have a Tamil audio track. Try a shorter name, or search every language.'
                : 'No releases in the last 60 days match these filters.'
            }
          >
            {query && audio === 'tamil' && (
              <button onClick={() => setAudio('all')} className="ui-btn ui-btn-secondary">
                Search all languages
              </button>
            )}
            {(type !== 'all' || query) && (
              <button
                onClick={() => {
                  setType('all');
                  setQuery('');
                }}
                className="ui-btn ui-btn-ghost"
              >
                {query ? 'Clear search' : 'Clear filters'}
              </button>
            )}
          </StateBox>
        </div>
      ) : (
        <div>
          {groups.map((g, gi) => (
            <section key={g.title} aria-labelledby={`g-${gi}`}>
              <div className="flex items-baseline justify-between gap-4 mt-8 md:mt-9 mb-4 md:mb-[18px] pb-3 border-b border-white/[0.07]">
                <h2 id={`g-${gi}`} className="font-display text-[22px] md:text-[26px] leading-8 font-bold tracking-[-0.015em] text-txt">
                  {g.title}
                  <span className="ml-2.5 font-ui text-sm font-medium tracking-normal text-txt-3 tabular">
                    {g.list.length + (g.title === 'This week' ? hero.length : 0)}
                  </span>
                </h2>
                <p className="text-[13px] text-txt-3 tabular whitespace-nowrap">{g.range}</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-x-3 sm:gap-x-5 gap-y-7">
                {/* "This week" opens with the hero's top 3, marked 1-3 */}
                {(g.title === 'This week' ? [...hero, ...g.list] : g.list).map((i, n) => (
                  <ReleaseCard
                    key={i.key}
                    item={i}
                    today={today}
                    index={gi === 0 ? n : 99}
                    rank={g.title === 'This week' && n < hero.length ? n + 1 : undefined}
                    onOpen={() => setSelected(i)}
                  />
                ))}
              </div>
            </section>
          ))}

          <p className="mt-14 text-xs leading-5 text-txt-3 max-w-3xl">
            Release data from TMDB, ratings from IMDb, audio tracks from Streaming Availability. Dates marked "est." have no
            confirmed digital release date for India. "Tamil dub?" means the platform gives no audio data but the title was
            released with a Tamil name.
          </p>
        </div>
      )}

      {selected && <DetailSheet item={selected} today={today} onClose={() => setSelected(null)} />}
    </div>
  );
}
