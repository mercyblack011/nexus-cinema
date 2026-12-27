import { PLATFORMS } from './ott';

// Shared by Audio check and Watch: TMDB lookups plus per-platform audio tracks for India.

export const IMG = 'https://image.tmdb.org/t/p/';

// Production (InfinityFree): VITE_API_PROXY=/api, and TMDB / Streaming Availability are called through
// api/tmdb.php and api/audio.php, which hold the keys on the server. No key is built into the site.
// Local development without PHP: leave VITE_API_PROXY empty and set VITE_TMDB_TOKEN and VITE_MOTN_KEY in .env.
const API_PROXY = (import.meta.env.VITE_API_PROXY as string | undefined)?.replace(/\/$/, '') || '';
const TMDB_TOKEN = API_PROXY ? '' : (import.meta.env.VITE_TMDB_TOKEN as string | undefined) ?? '';
const MOTN_KEY = API_PROXY ? '' : (import.meta.env.VITE_MOTN_KEY as string | undefined) ?? '';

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
export const langName = (code?: string) => (code ? LANG_NAMES[code] ?? code.toUpperCase() : '');
export const isTamil = (code?: string) => code === 'ta' || code === 'tam';

// Streaming Availability service ids and TMDB provider ids, mapped to our platform ids (colours, names)
const MOTN_SERVICE: Record<string, string> = { netflix: 'netflix', prime: 'prime', hotstar: 'jiohotstar', zee5: 'zee5', sonyliv: 'sonyliv', sunnxt: 'sunnxt', aha: 'aha' };
const TMDB_PROVIDER: Record<number, string> = { 8: 'netflix', 175: 'netflix', 119: 'prime', 2100: 'prime', 613: 'prime', 2336: 'jiohotstar', 309: 'sunnxt', 232: 'zee5', 237: 'sonyliv', 2792: 'sonyliv', 532: 'aha' };

export interface SearchHit {
  id: number;
  media_type: 'movie' | 'tv';
  title?: string;
  name?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  original_language?: string;
}

export interface PlatformRow {
  key: string;
  name: string;
  color: string;
  audios: string[] | null; // null: no audio data for this platform
  since: string | null;
  link: string | null;
}

export interface Report {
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

export type Verdict = 'original' | 'yes' | 'no' | 'unknown' | 'none';

export function verdictOf(r: Report): Verdict {
  if (isTamil(r.originalLanguage)) return 'original';
  if (r.rows.some(x => x.audios?.some(isTamil))) return 'yes';
  if (r.rows.length === 0) return 'none';
  if (r.rows.some(x => x.audios && x.audios.length > 0)) return 'no';
  return 'unknown';
}

export const yearOf = (h: { release_date?: string; first_air_date?: string }) => (h.release_date || h.first_air_date || '').slice(0, 4);

export function formatDay(iso: string | null) {
  if (!iso) return '–';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '–' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** path like "movie/123?append_to_response=videos" (the query string already encoded) */
export async function tmdb(path: string, signal?: AbortSignal) {
  let r: Response;
  if (API_PROXY) {
    const [p, qs] = path.split(/\?(.*)/s);
    r = await fetch(`${API_PROXY}/tmdb.php?path=${encodeURIComponent(p)}${qs ? `&${qs}` : ''}`, { signal });
  } else {
    r = await fetch(`https://api.themoviedb.org/3/${path}`, { headers: { Authorization: `Bearer ${TMDB_TOKEN}` }, signal });
  }
  if (!r.ok) throw new Error(`TMDB error ${r.status}`);
  return r.json();
}

export async function buildReport(hit: SearchHit, signal: AbortSignal): Promise<Report> {
  const type = hit.media_type;
  const [detail, motn] = await Promise.all([
    tmdb(`${type}/${hit.id}?append_to_response=watch/providers,release_dates`, signal),
    (API_PROXY
      ? fetch(`${API_PROXY}/audio.php?type=${type}&id=${hit.id}`, { signal })
      : MOTN_KEY
        ? fetch(`https://api.movieofthenight.com/v4/shows/${type}/${hit.id}`, { headers: { 'X-API-Key': MOTN_KEY }, signal })
        : Promise.resolve(new Response(null, { status: 503 })))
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
