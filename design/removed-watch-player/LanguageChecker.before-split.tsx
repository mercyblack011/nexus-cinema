import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Search, X, Check, ChevronRight, ChevronLeft, ExternalLink, Info, Film, Tv, AlertCircle, HelpCircle } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PLATFORMS, fetchOttReleases, type OttItem } from '../api/ott';

// "Audio check" page, styled to design/CineSearch-UI-Kit.pdf (Audio check, sections 08 and 14).

const TMDB_TOKEN = import.meta.env.VITE_TMDB_TOKEN;
const IMG = 'https://image.tmdb.org/t/p/';
// TODO: this key ships to the browser and spends the 1000/month quota. Move the lookup into ott-server.
const MOTN_KEY = 'YOUR_MOTN_KEY';

const LANG_NAMES: Record<string, string> = {
  ta: 'Tamil', hi: 'Hindi', te: 'Telugu', ml: 'Malayalam',
  kn: 'Kannada', en: 'English', fr: 'French', es: 'Spanish',
  de: 'German', ja: 'Japanese', ko: 'Korean', zh: 'Chinese',
  ar: 'Arabic', ru: 'Russian', pt: 'Portuguese', it: 'Italian',
  bn: 'Bengali', mr: 'Marathi', gu: 'Gujarati', pa: 'Punjabi',
  tam: 'Tamil', eng: 'English', jpn: 'Japanese', hin: 'Hindi',
  fra: 'French', deu: 'German', cat: 'Catalan', ita: 'Italian',
  spa: 'Spanish', ptg: 'Portuguese', por: 'Portuguese',
  tel: 'Telugu', mal: 'Malayalam', kan: 'Kannada', ukr: 'Ukrainian',
  pol: 'Polish', nld: 'Dutch', ron: 'Romanian', hun: 'Hungarian',
  ara: 'Arabic', tur: 'Turkish', ces: 'Czech', fil: 'Filipino',
  tha: 'Thai', ind: 'Indonesian', kor: 'Korean', glg: 'Galician',
  ben: 'Bengali', mar: 'Marathi', zho: 'Chinese', cmn: 'Mandarin',
};
const langName = (code?: string) => (code ? LANG_NAMES[code] ?? code.toUpperCase() : '');
const isTamil = (code?: string) => code === 'ta' || code === 'tam';

// Streaming Availability service ids and TMDB provider ids, mapped to our platform ids (colours, names)
const MOTN_SERVICE: Record<string, string> = { netflix: 'netflix', prime: 'prime', hotstar: 'jiohotstar', zee5: 'zee5', sonyliv: 'sonyliv', sunnxt: 'sunnxt', aha: 'aha' };
const TMDB_PROVIDER: Record<number, string> = { 8: 'netflix', 175: 'netflix', 119: 'prime', 2100: 'prime', 613: 'prime', 2336: 'jiohotstar', 309: 'sunnxt', 232: 'zee5', 237: 'sonyliv', 2792: 'sonyliv', 532: 'aha' };

interface SearchHit {
  id: number;
  media_type: 'movie' | 'tv';
  title?: string;
  name?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  original_language?: string;
}

interface PlatformRow {
  key: string;
  name: string;
  color: string;
  audios: string[] | null; // null: no audio data for this platform
  since: string | null;
  link: string | null;
}

interface Report {
  id: number;
  type: 'movie' | 'tv';
  title: string;
  posterPath: string | null;
  year: string;
  originalLanguage: string;
  genres: string[];
  ottDate: string | null;
  rows: PlatformRow[];
  tamilAbroad: boolean; // Tamil audio exists, but only outside India
  watchPage: string | null;
}

type Verdict = 'original' | 'yes' | 'no' | 'unknown' | 'none';

function verdictOf(r: Report): Verdict {
  if (isTamil(r.originalLanguage)) return 'original';
  if (r.rows.some(x => x.audios?.some(isTamil))) return 'yes';
  if (r.rows.length === 0) return 'none';
  if (r.rows.some(x => x.audios && x.audios.length > 0)) return 'no';
  return 'unknown';
}

const yearOf = (h: { release_date?: string; first_air_date?: string }) => (h.release_date || h.first_air_date || '').slice(0, 4);

function formatDay(iso: string | null) {
  if (!iso) return '–';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '–' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

async function tmdb(path: string, signal?: AbortSignal) {
  const r = await fetch(`https://api.themoviedb.org/3/${path}`, { headers: { Authorization: `Bearer ${TMDB_TOKEN}` }, signal });
  if (!r.ok) throw new Error(`TMDB error ${r.status}`);
  return r.json();
}

async function buildReport(hit: SearchHit, signal: AbortSignal): Promise<Report> {
  const type = hit.media_type;
  const [detail, motn] = await Promise.all([
    tmdb(`${type}/${hit.id}?append_to_response=watch/providers,release_dates`, signal),
    fetch(`https://api.movieofthenight.com/v4/shows/${type}/${hit.id}`, { headers: { 'X-API-Key': MOTN_KEY }, signal })
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);

  // One row per Indian service from Streaming Availability (it lists subscription, rent and buy separately)
  const rows: PlatformRow[] = [];
  const seen = new Set<string>();
  for (const opt of motn?.streamingOptions?.in ?? []) {
    const sid: string = opt.service?.id ?? '';
    const pid = MOTN_SERVICE[sid] ?? sid;
    const audios: string[] = [...new Set<string>((opt.audios ?? []).map((a: { language: string }) => a.language))];
    const existing = rows.find(r => r.key === pid);
    if (existing) {
      existing.audios = [...new Set([...(existing.audios ?? []), ...audios])];
      continue;
    }
    seen.add(pid);
    const p = PLATFORMS.find(x => x.id === pid);
    rows.push({
      key: pid,
      name: p?.name ?? opt.service?.name ?? sid,
      color: p?.color ?? (opt.service?.themeColorCode || '#8C8C98'),
      audios,
      since: opt.availableSince ? new Date(opt.availableSince * 1000).toISOString() : null,
      link: opt.link ?? null,
    });
  }

  // Services TMDB lists for India that the audio source doesn't cover (e.g. Sun NXT, aha): audio unknown
  const inProviders = detail['watch/providers']?.results?.IN;
  for (const prov of inProviders?.flatrate ?? []) {
    const pid = TMDB_PROVIDER[prov.provider_id] ?? `tmdb-${prov.provider_id}`;
    if (seen.has(pid)) continue;
    seen.add(pid);
    const p = PLATFORMS.find(x => x.id === pid);
    rows.push({ key: pid, name: p?.name ?? prov.provider_name, color: p?.color ?? '#8C8C98', audios: null, since: null, link: inProviders?.link ?? null });
  }
  rows.sort((a, b) => Number(!!b.audios?.some(isTamil)) - Number(!!a.audios?.some(isTamil)) || Number(!!b.audios) - Number(!!a.audios));

  const tamilAbroad = Object.entries(motn?.streamingOptions ?? {}).some(
    ([country, opts]) => country !== 'in' && (opts as { audios?: { language: string }[] }[]).some(o => o.audios?.some(a => isTamil(a.language))),
  );

  let ottDate: string | null = null;
  if (type === 'movie') {
    const india = detail.release_dates?.results?.find((r: { iso_3166_1: string }) => r.iso_3166_1 === 'IN')?.release_dates ?? [];
    ottDate = india.find((d: { type: number }) => d.type === 4 || d.type === 6)?.release_date ?? null;
  }
  if (!ottDate) ottDate = rows.find(r => r.since)?.since ?? null;

  return {
    id: hit.id,
    type,
    title: detail.title || detail.name || hit.title || hit.name || '',
    posterPath: detail.poster_path ?? hit.poster_path ?? null,
    year: yearOf(detail),
    originalLanguage: detail.original_language ?? hit.original_language ?? '',
    genres: (detail.genres ?? []).map((g: { name: string }) => g.name).slice(0, 3),
    ottDate,
    rows,
    tamilAbroad,
    watchPage: inProviders?.link ?? null,
  };
}

// ---------- pieces ----------

function Thumb({ path, type, className }: { path: string | null | undefined; type: 'movie' | 'tv'; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!path || failed)
    return <div className={`grid place-items-center bg-gradient-to-br from-ink-700 to-ink-800 text-txt-4 ${className}`}>{type === 'tv' ? <Tv size={20} /> : <Film size={20} />}</div>;
  return <img src={`${IMG}w185${path}`} alt="" loading="lazy" onError={() => setFailed(true)} className={`object-cover bg-ink-800 ${className}`} />;
}

function PlatformChip({ name, color }: { name: string; color: string }) {
  return (
    <span className="ui-plat">
      <i style={{ backgroundColor: color }} />
      {name}
    </span>
  );
}

function AudioTags({ row }: { row: PlatformRow }) {
  if (row.audios === null) return <span className="ui-tag ui-tag-warn">Unknown</span>;
  if (row.audios.length === 0) return <span className="text-[13px] text-txt-3">No audio data</span>;
  return (
    <>
      {[...row.audios]
        .sort((a, b) => Number(isTamil(b)) - Number(isTamil(a)))
        .map(a => (
          <span key={a} className={`ui-tag ${isTamil(a) ? 'ui-tag-tamil' : ''}`}>
            {langName(a)}
          </span>
        ))}
    </>
  );
}

const VERDICT: Record<Verdict, { text: string; cls: string; icon: ReactNode }> = {
  original: { text: 'Made in Tamil', cls: 'bg-tamil text-[#04201C] shadow-none', icon: <Check size={16} strokeWidth={2.5} /> },
  yes: { text: 'Tamil audio available', cls: 'bg-tamil/12 text-tamil shadow-[inset_0_0_0_1px_rgba(45,212,191,0.35)]', icon: <Check size={16} strokeWidth={2.5} /> },
  no: { text: 'No Tamil audio', cls: 'bg-danger/12 text-[#FF8A8E] shadow-[inset_0_0_0_1px_rgba(242,85,90,0.3)]', icon: <X size={16} strokeWidth={2.5} /> },
  unknown: { text: 'Audio unknown', cls: 'bg-warning/10 text-warning shadow-[inset_0_0_0_1px_rgba(245,165,36,0.3)]', icon: <HelpCircle size={16} strokeWidth={2.5} /> },
  none: { text: 'Not streaming in India', cls: 'bg-white/[0.07] text-txt-2 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]', icon: <Info size={16} strokeWidth={2.5} /> },
};

function VerdictPill({ v, block = false }: { v: Verdict; block?: boolean }) {
  const s = VERDICT[v];
  return (
    <span className={`items-center justify-center gap-2 h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap ${block ? 'flex w-full' : 'inline-flex'} ${s.cls}`}>
      {s.icon}
      {s.text}
    </span>
  );
}

function ReportCard({ r }: { r: Report }) {
  const v = verdictOf(r);
  const meta = [r.type === 'tv' ? 'Series' : 'Movie', r.year, r.originalLanguage && `${langName(r.originalLanguage)} original`].filter(Boolean).join(' · ');
  return (
    <div className="ui-enter">
      <div className="ui-panel mt-7 rounded-[20px] sm:rounded-3xl p-4 sm:p-6">
        <div className="flex items-center gap-4 sm:gap-[18px] mb-4 sm:mb-5">
          <Thumb path={r.posterPath} type={r.type} className="w-12 sm:w-16 aspect-[2/3] rounded-lg shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[19px] leading-[26px] font-semibold tracking-[-0.01em] text-txt">{r.title}</h2>
            <p className="mt-0.5 text-[12.5px] leading-[18px] text-txt-3">{meta}</p>
          </div>
          <span className="hidden sm:block">
            <VerdictPill v={v} />
          </span>
        </div>
        <div className="sm:hidden mb-3.5">
          <VerdictPill v={v} block />
        </div>

        {r.rows.length === 0 ? (
          <p className="py-4 border-t border-white/[0.07] text-sm text-txt-2">
            No Indian streaming service lists this title yet.
            {r.tamilAbroad && ' It has a Tamil audio track on a service outside India.'}
          </p>
        ) : (
          <>
            {/* Desktop: table */}
            <table className="hidden sm:table w-full text-[13px] border-collapse">
              <thead>
                <tr className="text-left">
                  {['Platform', 'Audio', 'Since', ''].map(h => (
                    <th key={h} className="ui-label font-semibold pb-2.5 pr-3 border-b border-white/10">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.rows.map(row => (
                  <tr key={row.key} className="border-b border-white/[0.06] last:border-0">
                    <td className="py-2.5 pr-3 w-40 align-middle"><PlatformChip name={row.name} color={row.color} /></td>
                    <td className="py-2.5 pr-3 align-middle"><div className="flex flex-wrap gap-1.5"><AudioTags row={row} /></div></td>
                    <td className="py-2.5 pr-3 align-middle text-txt-2 tabular whitespace-nowrap">{formatDay(row.since)}</td>
                    <td className="py-2.5 align-middle text-right">
                      {row.link && (
                        <a href={row.link} target="_blank" rel="noopener noreferrer" className="ui-btn ui-btn-secondary ui-btn-sm" aria-label={`Open on ${row.name}`}>
                          <ExternalLink size={15} />
                          Open
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Mobile: one block per platform */}
            <div className="sm:hidden">
              {r.rows.map(row => (
                <div key={row.key} className="py-3 border-t border-white/[0.07] flex flex-col items-start gap-2">
                  <div className="w-full flex items-center justify-between gap-3">
                    <PlatformChip name={row.name} color={row.color} />
                    {row.link && (
                      <a href={row.link} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-txt-2 inline-flex items-center gap-1" aria-label={`Open on ${row.name}`}>
                        Open <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5"><AudioTags row={row} /></div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          ['On OTT in India', formatDay(r.ottDate)],
          ['Original language', langName(r.originalLanguage) || '–'],
          ['Genre', r.genres.join(', ') || '–'],
        ].map(([k, val]) => (
          <div key={k} className="rounded-xl bg-white/[0.04] px-3.5 py-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] last:col-span-2 sm:last:col-span-1">
            <dt className="ui-label">{k}</dt>
            <dd className="mt-1 text-sm font-semibold text-txt">{val}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-txt-3">
        <Info size={13} className="shrink-0 mt-[3px]" />
        Audio tracks from Streaming Availability, which doesn't cover Sun NXT or aha yet; those rows show "Unknown". Links open the official platform.
      </p>
    </div>
  );
}

// ---------- page ----------

const LanguageChecker = () => {
  // ?q= in the URL (e.g. /languages?q=Cosmic+Samson) prefills the search
  const [params] = useSearchParams();
  const urlQuery = params.get('q') ?? '';
  const [query, setQuery] = useState(urlQuery);
  const [seenUrlQuery, setSeenUrlQuery] = useState(urlQuery);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [checking, setChecking] = useState<SearchHit | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<OttItem[]>([]);
  const checkCtrl = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // A new ?q= while the page is open (e.g. another Download click) replaces the search
  if (urlQuery !== seenUrlQuery) {
    setSeenUrlQuery(urlQuery);
    setQuery(urlQuery);
    setReport(null);
    setCheckError(null);
  }

  // Start state: recent Tamil dubs from New on OTT (cached), so the page never opens empty
  useEffect(() => {
    const ctrl = new AbortController();
    fetchOttReleases(ctrl.signal)
      .then(d => setSuggestions(d.items.filter(i => i.tamil === 'dub').slice(0, 5)))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  // Search TMDB 250 ms after typing stops; a newer query cancels the older request
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      setSearching(false);
      setSearchError(null);
      return;
    }
    const ctrl = new AbortController();
    setSearching(true);
    const t = window.setTimeout(async () => {
      try {
        const data = await tmdb(`search/multi?query=${encodeURIComponent(q)}&include_adult=false&language=en-US&page=1`, ctrl.signal);
        setHits((data.results ?? []).filter((r: SearchHit) => r.media_type === 'movie' || r.media_type === 'tv'));
        setSearchError(null);
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setSearchError('Search failed. Check your connection and try again.');
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => {
      ctrl.abort();
      window.clearTimeout(t);
    };
  }, [query]);

  const check = async (hit: SearchHit) => {
    checkCtrl.current?.abort();
    const ctrl = new AbortController();
    checkCtrl.current = ctrl;
    setChecking(hit);
    setReport(null);
    setCheckError(null);
    try {
      setReport(await buildReport(hit, ctrl.signal));
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setCheckError("Couldn't load this title's audio details. Try again.");
    } finally {
      if (checkCtrl.current === ctrl) setChecking(null);
    }
  };

  const backToResults = () => {
    checkCtrl.current?.abort();
    setReport(null);
    setChecking(null);
    setCheckError(null);
    inputRef.current?.focus();
  };

  const showingReport = report || checking || checkError;
  const q = query.trim();

  return (
    <div className="ui-page w-full max-w-[1040px] mx-auto px-4 sm:px-8 pt-[88px] md:pt-28 pb-32 md:pb-20">
      <div className="ui-enter">
        <p className="ui-eyebrow">Audio check</p>
        <h1 className="mt-2.5 mb-2 font-display text-[34px] leading-[38px] md:text-5xl md:leading-[52px] font-bold tracking-[-0.025em] text-txt">Is it in Tamil?</h1>
        <p className="text-[15px] leading-6 text-txt-2">Check which audio languages a film or series has on each Indian platform.</p>

        <label className="ui-input ui-input-xl mt-6">
          <Search size={18} className="shrink-0" />
          <span className="sr-only">Film or series name</span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              if (showingReport) backToResults();
            }}
            onKeyDown={e => e.key === 'Escape' && setQuery('')}
            placeholder="Search any film or series"
            autoComplete="off"
          />
          {query && (
            <button type="button" onClick={() => { setQuery(''); backToResults(); }} aria-label="Clear search" className="ui-clear">
              <X size={14} />
            </button>
          )}
        </label>
      </div>

      {showingReport ? (
        <div>
          <button onClick={backToResults} className="ui-btn ui-btn-ghost ui-btn-sm mt-5 -ml-3">
            <ChevronLeft size={16} />
            Back to results
          </button>
          {checking && (
            <div className="ui-panel mt-3 rounded-3xl p-6" aria-busy="true" aria-label={`Checking ${checking.title || checking.name}`}>
              <div className="flex items-center gap-[18px]">
                <div className="w-16 aspect-[2/3] rounded-lg ui-skel" />
                <div className="flex-1">
                  <div className="h-4 w-1/2 rounded-md ui-skel" />
                  <div className="mt-2.5 h-3 w-1/3 rounded-md ui-skel" />
                </div>
              </div>
              {[0, 1, 2].map(i => <div key={i} className="mt-4 h-9 rounded-lg ui-skel" />)}
            </div>
          )}
          {checkError && (
            <div className="ui-panel mt-3 rounded-[20px] px-7 py-12 flex flex-col items-center text-center">
              <span className="grid place-items-center w-[60px] h-[60px] rounded-full bg-danger/12 text-[#FF8A8E]"><AlertCircle size={26} /></span>
              <p className="mt-3.5 text-sm text-txt-2">{checkError}</p>
            </div>
          )}
          {report && <ReportCard r={report} />}
        </div>
      ) : q.length < 2 ? (
        suggestions.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 ui-enter" style={{ animationDelay: '60ms' }}>
            <span className="text-[13px] text-txt-3 mr-1">Try a new Tamil dub</span>
            {suggestions.map(s => (
              <button
                key={s.key}
                onClick={() => setQuery(s.title)}
                className="ui-tag hover:bg-white/[0.12] hover:text-txt transition-colors"
              >
                {s.title}
              </button>
            ))}
          </div>
        )
      ) : searchError ? (
        <p className="mt-8 text-sm text-[#FF8A8E]">{searchError}</p>
      ) : searching && hits.length === 0 ? (
        <div className="mt-7 flex flex-col gap-2.5" aria-busy="true" aria-label="Searching">
          {[0, 1, 2].map(i => <div key={i} className="h-[132px] rounded-2xl ui-skel" />)}
        </div>
      ) : hits.length === 0 ? (
        <div className="ui-panel mt-7 rounded-[20px] px-7 py-12 flex flex-col items-center text-center">
          <span className="grid place-items-center w-[60px] h-[60px] rounded-full bg-iris-500/12 text-iris-300"><Search size={26} /></span>
          <h2 className="mt-3.5 mb-1.5 text-lg font-semibold text-txt">No film or series matches "{q}"</h2>
          <p className="text-sm text-txt-2">Try a shorter name or the original title.</p>
        </div>
      ) : (
        <div className={`transition-opacity duration-150 ${searching ? 'opacity-60' : ''}`}>
          <p className="mt-7 mb-3.5 text-sm text-txt-2">
            <b className="text-txt font-semibold">{hits.length} results</b> for "{q}"
          </p>
          <ul className="flex flex-col gap-2.5">
            {hits.map(h => {
              const title = h.title || h.name || '';
              const meta = [h.media_type === 'tv' ? 'Series' : 'Movie', yearOf(h), langName(h.original_language)].filter(Boolean);
              return (
                <li key={`${h.media_type}-${h.id}`}>
                  <button
                    onClick={() => check(h)}
                    className="group w-full grid grid-cols-[52px_1fr_18px] sm:grid-cols-[72px_1fr_auto] gap-3 sm:gap-5 items-center p-2.5 sm:p-3 rounded-[14px] sm:rounded-2xl text-left ui-panel transition-colors duration-150 hover:bg-ink-800 focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_var(--color-ink-900),0_0_0_4px_var(--color-iris-400)]"
                    aria-label={`${title}, ${meta.join(', ')}. Check audio`}
                  >
                    <Thumb path={h.poster_path} type={h.media_type} className="w-[52px] sm:w-[72px] aspect-[2/3] rounded-lg" />
                    <span className="min-w-0">
                      <span className="block text-sm sm:text-base font-semibold text-txt line-clamp-2">{title}</span>
                      <span className="mt-1 block text-[12.5px] leading-[18px] text-txt-3">
                        {meta.map((m, i) => (
                          <span key={i}>{i > 0 && <span className="mx-1.5 text-txt-4">·</span>}{m}</span>
                        ))}
                      </span>
                      {isTamil(h.original_language) && <span className="ui-tag ui-tag-tamil-solid mt-2">Tamil</span>}
                    </span>
                    <ChevronRight size={18} className="sm:hidden text-txt-3" />
                    <span className="hidden sm:inline-flex ui-btn ui-btn-secondary ui-btn-sm group-hover:bg-white/[0.13]">
                      Check audio
                      <ChevronRight size={16} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

export default LanguageChecker;
