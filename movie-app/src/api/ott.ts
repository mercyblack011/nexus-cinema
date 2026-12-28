// Client for ott-server (/api/ott/releases). The server does the TMDB + audio-track work
// and caches it, so API keys and the Streaming Availability quota stay server-side.

export const IMAGE_BASE = 'https://image.tmdb.org/t/p/';
const API_BASE = (import.meta.env.VITE_OTT_API as string | undefined) ?? '';
// Production (InfinityFree): the list is a static file the GitHub Action uploads every 3 hours,
// e.g. VITE_OTT_STATIC_URL=/data/releases.json. Empty in development, where ott-server answers /api/ott.
const STATIC_URL = (import.meta.env.VITE_OTT_STATIC_URL as string | undefined) || '';

export interface Platform {
  id: string;
  name: string;
  color: string;
}

export const PLATFORMS: Platform[] = [
  { id: 'netflix', name: 'Netflix', color: '#E50914' },
  { id: 'prime', name: 'Prime Video', color: '#00A8E1' },
  { id: 'jiohotstar', name: 'JioHotstar', color: '#1F6FEB' },
  { id: 'sunnxt', name: 'Sun NXT', color: '#F59E0B' },
  { id: 'zee5', name: 'ZEE5', color: '#8B5CF6' },
  { id: 'sonyliv', name: 'Sony LIV', color: '#E11D48' },
  { id: 'aha', name: 'aha', color: '#F97316' },
];

/** Film industries, by the title's original language. */
export const ORIGINS: { id: string; name: string; languages: string[] }[] = [
  { id: 'kollywood', name: 'Kollywood', languages: ['ta'] },
  { id: 'tollywood', name: 'Tollywood', languages: ['te'] },
  { id: 'mollywood', name: 'Mollywood', languages: ['ml'] },
  { id: 'bollywood', name: 'Bollywood', languages: ['hi'] },
  { id: 'sandalwood', name: 'Sandalwood', languages: ['kn'] },
  { id: 'hollywood', name: 'Hollywood', languages: ['en'] },
  { id: 'korean', name: 'Korean', languages: ['ko'] },
  { id: 'anime', name: 'Japanese & Anime', languages: ['ja'] },
];

export function originOf(language: string): string {
  return ORIGINS.find(o => o.languages.includes(language))?.id ?? 'other';
}

// ISO 639-2 (audio tracks) and 639-1 (original language) names
const LANGUAGE_NAMES: Record<string, string> = {
  tam: 'Tamil', tel: 'Telugu', mal: 'Malayalam', hin: 'Hindi', kan: 'Kannada', ben: 'Bengali', mar: 'Marathi',
  eng: 'English', jpn: 'Japanese', kor: 'Korean', spa: 'Spanish', fra: 'French', deu: 'German', ita: 'Italian',
  por: 'Portuguese', tha: 'Thai', ind: 'Indonesian', tur: 'Turkish', pol: 'Polish', rus: 'Russian', ara: 'Arabic',
  zho: 'Chinese', cmn: 'Mandarin', ces: 'Czech', hun: 'Hungarian', fil: 'Filipino', ron: 'Romanian', swe: 'Swedish',
  ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', hi: 'Hindi', kn: 'Kannada', en: 'English', ja: 'Japanese', ko: 'Korean',
};
export const languageName = (code: string) => LANGUAGE_NAMES[code] ?? code.toUpperCase();

export type ContentType = 'movie' | 'tv';
/** original: made in Tamil. dub: Tamil audio track confirmed. likely: no audio data, but released with a Tamil title. */
export type TamilStatus = 'original' | 'dub' | 'likely' | null;

export interface OttItem {
  key: string;
  id: number;
  type: ContentType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string;
  language: string;
  rating: number;
  ottDate: string;
  theatricalDate: string | null;
  estimated: boolean;
  platforms: string[];
  seasonLabel: string | null;
  audio: string[];
  tamil: TamilStatus;
  /** Official links per platform id: title page, and play page where the service has one */
  links: Record<string, { link: string; videoLink?: string }>;
  /** TMDB "where to watch in India" page, used when there's no direct link */
  watchPage: string;
  /** From IMDb's daily ratings file; absent when the title has too few votes or no IMDb entry */
  imdbId?: string | null;
  imdbRating?: number | null;
  imdbVotes?: number | null;
}

// ---------- dates (India time) ----------

export function localIso(d: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const [a, b] = [fromIso, toIso].map(s => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  });
  return Math.round((b - a) / 86_400_000);
}

// ---------- fetch ----------

const CACHE_KEY = 'ott-releases-v5';
const CACHE_MS = 10 * 60 * 1000;

/** Removes every saved copy of the releases list in this browser (current and older cache versions). */
export function clearOttCache() {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k?.startsWith('ott-releases')) sessionStorage.removeItem(k);
    }
  } catch { /* storage unavailable */ }
}

/**
 * force (the refresh button): clear the browser's saved copies and get the newest list.
 * With ott-server (development) the server rebuilds from TMDB first (20 to 40 seconds);
 * with the static file (production) it reloads the file the GitHub Action last uploaded.
 */
export async function fetchOttReleases(signal?: AbortSignal, force = false): Promise<{ updatedAt: string; items: OttItem[]; refresh?: string }> {
  if (force) clearOttCache();
  else {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.at < CACHE_MS) return cached.data;
    } catch { /* ignore */ }
  }
  let res: Response;
  try {
    if (STATIC_URL) {
      // The file is replaced every 3 hours; the 10-minute stamp (or now, on refresh) skips stale caches
      const stamp = force ? Date.now() : Math.floor(Date.now() / 600_000);
      res = await fetch(`${STATIC_URL}?v=${stamp}`, { signal, cache: force ? 'no-store' : 'default' });
    } else {
      res = force
        ? await fetch(`${API_BASE}/api/ott/refresh`, { method: 'POST', signal, cache: 'no-store' })
        : await fetch(`${API_BASE}/api/ott/releases`, { signal });
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new Error(STATIC_URL ? 'Could not load the releases list. Check your connection and try again.' : 'The releases server is not reachable. Start it with "npm start" in the ott-server folder.');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || (STATIC_URL && res.status === 404 ? 'The releases list has not been uploaded yet.' : `Server error ${res.status}`));
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: body }));
  } catch { /* storage full */ }
  return body;
}

export type RefreshStage = 'starting' | 'building';

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
  });

/**
 * Refresh button in production: asks the site to rebuild the list on GitHub (about 2 minutes),
 * then checks every 15 seconds until a list newer than `shownUpdatedAt` is online.
 * `fresh` is false when nothing newer arrived (rebuild not available, or the list was already current).
 * In development (no static file) this is the same as fetchOttReleases(signal, true).
 */
export async function refreshOttReleases(
  shownUpdatedAt: string | null,
  signal?: AbortSignal,
  onStage?: (stage: RefreshStage) => void,
): Promise<{ data: Awaited<ReturnType<typeof fetchOttReleases>>; fresh: boolean }> {
  if (!STATIC_URL) return { data: await fetchOttReleases(signal, true), fresh: true };

  onStage?.('starting');
  let rebuilding = false;
  try {
    const r = await fetch('/api/ott/refresh', { method: 'POST', signal, cache: 'no-store' });
    const body = await r.json().catch(() => ({}));
    rebuilding = r.ok && (body.status === 'started' || body.status === 'recent');
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
  }

  const shown = shownUpdatedAt ? Date.parse(shownUpdatedAt) : 0;
  let data = await fetchOttReleases(signal, true);
  if (Date.parse(data.updatedAt) > shown || !rebuilding) return { data, fresh: Date.parse(data.updatedAt) > shown };

  // Wait for the rebuild: GitHub takes about 2 minutes; give up after 5
  onStage?.('building');
  const until = Date.now() + 5 * 60 * 1000;
  while (Date.now() < until) {
    await sleep(15_000, signal);
    data = await fetchOttReleases(signal, true);
    if (Date.parse(data.updatedAt) > shown) return { data, fresh: true };
  }
  return { data, fresh: false };
}
