// OTT releases API for India, with Tamil audio detection.
//
//   GET /api/ott/releases  ->  { updatedAt, items: OttItem[] }
//   GET /api/ott/health    ->  build + quota status
//
// Sources
//   TMDB (free)                finds candidates: recent titles with an Indian streaming provider
//                              or an Indian digital (type 4) release date.
//   Streaming Availability     (api.movieofthenight.com) gives the real audio tracks per platform.
//                              Its key has a monthly quota, so each title is looked up once and the
//                              answer is kept in data/audio-cache.json; only new titles cost a call.
//
// Run:  node server.mjs          (Node 22+; reads ./.env: TMDB_TOKEN, MOTN_KEY, PORT)
//       node server.mjs --once   build data/releases.json one time and exit (used by the GitHub Action)

import http from 'node:http';
import { readFile, writeFile, mkdir, stat, rename } from 'node:fs/promises';
import { existsSync, createReadStream, createWriteStream } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
if (existsSync(join(here, '.env'))) process.loadEnvFile(join(here, '.env'));

const TMDB_TOKEN = process.env.TMDB_TOKEN;
const MOTN_KEY = process.env.MOTN_KEY;
const PORT = Number(process.env.PORT || 3100);
const DATA = join(here, 'data');

const WINDOW_DAYS = 60; // releases shown
const MOVIE_LOOKBACK = 180; // cinema -> OTT is usually 4-8 weeks, sometimes more
const REBUILD_MS = 3 * 60 * 60 * 1000;
const MOTN_RESERVE = 150; // leave this much monthly quota for the Language Check page

// Languages whose films are commonly dubbed into Tamil
const LANGUAGES = ['ta', 'te', 'ml', 'hi', 'kn', 'en', 'ko', 'ja'];
const TV_EXCLUDED_GENRES = '10763|10764|10766|10767'; // news, reality, soap, talk

// Platform ids used by the app, with TMDB provider ids, Streaming Availability service ids,
// and words that appear in TMDB release-date notes ("Netflix", "Prime Video", ...)
export const PLATFORMS = [
  { id: 'netflix', tmdb: [8, 175], motn: 'netflix', note: /netflix/i },
  { id: 'prime', tmdb: [119, 2100, 613], motn: 'prime', note: /prime|amazon/i },
  { id: 'jiohotstar', tmdb: [2336], motn: 'hotstar', note: /hotstar|jio/i },
  { id: 'sunnxt', tmdb: [309], motn: null, note: /sun\s*nxt/i },
  { id: 'zee5', tmdb: [232], motn: 'zee5', note: /zee/i },
  { id: 'sonyliv', tmdb: [237, 2792], motn: 'sonyliv', note: /sony/i },
  { id: 'aha', tmdb: [532], motn: null, note: /\baha\b/i },
];
const ALL_TMDB_PROVIDERS = PLATFORMS.flatMap(p => p.tmdb).join('|');

// ---------- dates, in India time whatever the server's timezone ----------

export function istToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now); // YYYY-MM-DD
}
export function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
const istDateOf = unixSeconds => istToday(new Date(unixSeconds * 1000));

// ---------- pure helpers (exported for tests) ----------

export function platformsFromProviders(list) {
  const out = [];
  for (const p of list ?? []) {
    const plat = PLATFORMS.find(x => x.tmdb.includes(p.provider_id));
    if (plat && !out.includes(plat.id)) out.push(plat.id);
  }
  return out;
}

/** India digital release: { date, platforms } from TMDB release_dates, or null. */
export function indiaDigital(releaseDates) {
  const india = releaseDates?.results?.find(r => r.iso_3166_1 === 'IN');
  const digital = (india?.release_dates ?? []).filter(r => r.type === 4 && r.release_date);
  if (digital.length === 0) return null;
  digital.sort((a, b) => a.release_date.localeCompare(b.release_date));
  const platforms = [];
  for (const r of digital) {
    const plat = PLATFORMS.find(p => p.note.test(r.note || ''));
    if (plat && !platforms.includes(plat.id)) platforms.push(plat.id);
  }
  return { date: digital[0].release_date.slice(0, 10), platforms };
}

/** Audio languages (ISO 639-2, e.g. "tam") and platforms per Streaming Availability. */
export function parseMotn(show) {
  const options = show?.streamingOptions?.in ?? [];
  const audio = new Set();
  const platforms = [];
  const links = {}; // platform id -> { link: title page, videoLink: play page } on the official service
  let since = null;
  for (const o of options) {
    if (o.type !== 'subscription' && o.type !== 'free' && o.type !== 'addon') continue;
    for (const a of o.audios ?? []) if (a.language) audio.add(a.language);
    const plat = PLATFORMS.find(p => p.motn && p.motn === o.service?.id);
    if (plat && !platforms.includes(plat.id)) platforms.push(plat.id);
    if (plat && o.link && !links[plat.id]) links[plat.id] = { link: o.link, ...(o.videoLink ? { videoLink: o.videoLink } : {}) };
    if (o.availableSince && (!since || o.availableSince < since)) since = o.availableSince;
  }
  return { found: true, audio: [...audio].sort(), platforms, links, since: since ? istDateOf(since) : null };
}

/** How we know (or guess) a title is in Tamil. */
export function tamilStatus({ language, audio, motnFound, altTitles }) {
  if (language === 'ta') return 'original';
  if (audio?.includes('tam')) return 'dub';
  // No audio data at all (e.g. Sun NXT / aha only): a Tamil release title is a decent hint
  if (!motnFound && altTitles?.some(t => t.type === 'Tamil' || t.iso_3166_1 === 'IN' && /[\u0B80-\u0BFF]/.test(t.title))) return 'likely';
  return null;
}

/** Build the app's item from a TMDB detail response, or null if it's not an OTT release. */
export function baseItem(d, type, today) {
  const providerPlatforms = platformsFromProviders(d?.['watch/providers']?.results?.IN?.flatrate);
  let ottDate = null;
  let estimated = false;
  let seasonLabel = null;
  let platforms = providerPlatforms;
  const theatricalDate = type === 'movie' ? d.release_date || null : null;

  if (type === 'movie') {
    const digital = indiaDigital(d.release_dates);
    if (digital) {
      ottDate = digital.date;
      platforms = [...new Set([...providerPlatforms, ...digital.platforms])];
    } else if (providerPlatforms.length && theatricalDate) {
      ottDate = theatricalDate;
      estimated = true;
    }
  } else if (providerPlatforms.length) {
    const last = d.last_episode_to_air;
    ottDate = last?.air_date || d.last_air_date || d.first_air_date || null;
    if (last?.season_number && last?.episode_number) seasonLabel = `S${last.season_number} E${last.episode_number}`;
  }
  if (!ottDate || ottDate > today) return null;

  return {
    key: `${type}-${d.id}`,
    id: d.id,
    type,
    title: d.title || d.name || 'Untitled',
    posterPath: d.poster_path ?? null,
    backdropPath: d.backdrop_path ?? null,
    overview: d.overview || '',
    language: d.original_language || '',
    rating: (d.vote_count ?? 0) >= 10 ? d.vote_average ?? 0 : 0,
    ottDate,
    theatricalDate,
    estimated,
    platforms,
    seasonLabel,
    audio: [],
    tamil: null,
    links: {},
    // TMDB's "where to watch" page for India links out to every service carrying the title
    watchPage: d?.['watch/providers']?.results?.IN?.link || `https://www.themoviedb.org/${type}/${d.id}/watch?locale=IN`,
    imdbId: d.imdb_id || d.external_ids?.imdb_id || null,
    imdbRating: null,
    imdbVotes: null,
    _alt: (d.alternative_titles?.titles ?? d.alternative_titles?.results ?? []),
  };
}

// ---------- network ----------

const sleep = ms => new Promise(r => setTimeout(r, ms));

// TMDB from here is slow and sometimes drops requests: retry network errors, 429 and 5xx (up to 4 tries)
async function tmdb(path) {
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await sleep(800 * 2 ** (attempt - 1)); // 0.8 s, 1.6 s, 3.2 s
    try {
      const res = await fetch(`https://api.themoviedb.org/3${path}`, {
        headers: { Authorization: `Bearer ${TMDB_TOKEN}` },
        signal: AbortSignal.timeout(20000),
      });
      if (res.ok) return res.json();
      lastErr = new Error(`TMDB ${res.status} ${path.split('?')[0]}`);
      if (res.status !== 429 && res.status < 500) throw lastErr; // 4xx other than 429: retrying won't help
    } catch (e) {
      if (e === lastErr) throw e;
      lastErr = e;
    }
  }
  throw lastErr;
}

const quota = { used: null, granted: null, reset: null };

async function motnShow(type, id) {
  const res = await fetch(`https://api.movieofthenight.com/v4/shows/${type}/${id}?country=in`, { headers: { 'X-API-Key': MOTN_KEY } });
  quota.used = Number(res.headers.get('x-quota-used') ?? quota.used);
  quota.granted = Number(res.headers.get('x-quota-granted') ?? quota.granted);
  quota.reset = res.headers.get('x-quota-reset') ?? quota.reset;
  if (res.status === 404) return { found: false, audio: [], platforms: [], since: null };
  if (!res.ok) throw new Error(`MOTN ${res.status}`);
  return parseMotn(await res.json());
}

const motnBudgetLeft = () => quota.used == null || quota.granted == null || quota.used < quota.granted - MOTN_RESERVE;

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); }
  }));
  return out;
}

// ---------- IMDb ratings ----------
// IMDb's official ratings file (datasets.imdbws.com, personal/non-commercial use), refreshed daily.
// ~9 MB, slow on some connections, so it downloads in the background and builds never wait for it.

const IMDB_URL = 'https://datasets.imdbws.com/title.ratings.tsv.gz';
const imdbFile = join(DATA, 'title.ratings.tsv.gz');
export const IMDB_MIN_VOTES = 20; // below this a rating says little

let imdbDownloading = null;
async function refreshImdbFile() {
  try {
    const s = await stat(imdbFile);
    if (Date.now() - s.mtimeMs < 24 * 60 * 60 * 1000) return false;
  } catch { /* missing */ }
  if (!imdbDownloading) {
    imdbDownloading = (async () => {
      await mkdir(DATA, { recursive: true });
      const res = await fetch(IMDB_URL);
      if (!res.ok) throw new Error(`IMDb dataset ${res.status}`);
      const tmp = `${imdbFile}.part`;
      await pipeline(Readable.fromWeb(res.body), createWriteStream(tmp));
      await rename(tmp, imdbFile);
      console.log('[ott] IMDb ratings file updated');
      return true;
    })().finally(() => { imdbDownloading = null; });
  }
  return imdbDownloading;
}

/** Ratings for the given IMDb ids: Map(id -> { rating, votes }). Empty if the file isn't there yet. */
export async function readImdbRatings(ids, file = imdbFile) {
  const out = new Map();
  if (ids.size === 0 || !existsSync(file)) return out;
  const lines = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of lines) {
    const tab = line.indexOf('\t');
    const id = line.slice(0, tab);
    if (!ids.has(id)) continue;
    const [, rating, votes] = line.split('\t');
    out.set(id, { rating: Number(rating), votes: Number(votes) });
    if (out.size === ids.size) break;
  }
  return out;
}

// ---------- audio cache ----------

let audioCache = {};
const cacheFile = join(DATA, 'audio-cache.json');

function isStale(entry, item, today) {
  if (!entry) return true;
  if (entry.found && !entry.links) return true; // cached before platform links were stored: fetch once more
  const ageDays = (Date.now() - entry.checkedAt) / 86_400_000;
  const fresh = item.ottDate >= addDays(today, -14);
  // New releases often get dubs a few days late: recheck sooner while they're new
  return ageDays > (fresh ? 3 : 21);
}

// ---------- build ----------

let current = { updatedAt: null, items: [] };
let building = null;
let lastRefreshAt = 0; // last refresh asked for from the page (POST /api/ott/refresh)
const REFRESH_COOLDOWN_MS = 60 * 1000;
const status = { lastBuildMs: null, lastError: null, motnCalls: 0, motnSkipped: 0 };

async function build() {
  const started = Date.now();
  const today = istToday();
  const movieFrom = addDays(today, -MOVIE_LOOKBACK);
  const windowFrom = addDays(today, -WINDOW_DAYS);
  const common = `watch_region=IN&with_watch_monetization_types=flatrate&with_watch_providers=${ALL_TMDB_PROVIDERS}`;

  const queries = [];
  for (const lang of LANGUAGES) {
    const l = `with_original_language=${lang}`;
    const big = ['ta', 'te', 'ml', 'hi', 'en'].includes(lang);
    for (let page = 1; page <= (big ? 3 : 1); page++) {
      // On a platform we track, released in cinemas in the last 6 months
      queries.push(['movie', `/discover/movie?${common}&${l}&sort_by=primary_release_date.desc&primary_release_date.gte=${movieFrom}&primary_release_date.lte=${today}&page=${page}`]);
    }
    for (let page = 1; page <= (big ? 2 : 1); page++) {
      // Digital release in India in the window, even if TMDB has no provider listed yet
      queries.push(['movie', `/discover/movie?${l}&region=IN&with_release_type=4&release_date.gte=${windowFrom}&release_date.lte=${today}&sort_by=popularity.desc&page=${page}`]);
      queries.push(['tv', `/discover/tv?${common}&${l}&without_genres=${TV_EXCLUDED_GENRES}&sort_by=popularity.desc&air_date.gte=${windowFrom}&air_date.lte=${today}&page=${page}`]);
    }
  }

  const candidates = new Map();
  const results = await Promise.allSettled(queries.map(([type, q]) => tmdb(q).then(r => r.results.map(x => ({ type, id: x.id })))));
  for (const r of results) if (r.status === 'fulfilled') for (const c of r.value) candidates.set(`${c.type}-${c.id}`, c);
  const searchFailed = results.filter(r => r.status === 'rejected').length;
  if (candidates.size === 0) throw new Error(results.find(r => r.status === 'rejected')?.reason?.message || 'TMDB returned nothing');

  let detailFailed = 0;
  const details = await mapLimit([...candidates.values()], 8, async c => {
    try {
      // Movies carry imdb_id directly; series need external_ids
      const append = c.type === 'movie' ? 'watch/providers,release_dates,alternative_titles' : 'watch/providers,alternative_titles,external_ids';
      return baseItem(await tmdb(`/${c.type}/${c.id}?append_to_response=${append}`), c.type, today);
    } catch { detailFailed++; return null; }
  });
  const items = details.filter(x => x && x.ottDate >= windowFrom);

  // Audio tracks: cached per title, newest releases looked up first
  items.sort((a, b) => b.ottDate.localeCompare(a.ottDate));
  let calls = 0, skipped = 0;
  await mapLimit(items, 4, async item => {
    const key = item.key;
    let entry = audioCache[key];
    if (isStale(entry, item, today)) {
      if (MOTN_KEY && motnBudgetLeft()) {
        try {
          entry = { ...(await motnShow(item.type, item.id)), checkedAt: Date.now() };
          audioCache[key] = entry;
          calls++;
        } catch (e) { status.lastError = `audio lookup: ${e.message}`; }
      } else skipped++;
    }
    if (entry?.found) {
      item.audio = entry.audio;
      item.links = entry.links ?? {};
      // Platforms with a direct link first, so the Watch button goes to the right service
      item.platforms = [...new Set([...entry.platforms.filter(p => item.links[p]), ...item.platforms, ...entry.platforms])];
      if (item.type === 'movie' && item.estimated && entry.since && entry.since <= today) {
        item.ottDate = entry.since; // real "available since" beats the cinema-date guess
        item.estimated = false;
      }
    }
    item.tamil = tamilStatus({ language: item.language, audio: item.audio, motnFound: !!entry?.found, altTitles: item._alt });
  });

  const imdb = await readImdbRatings(new Set(items.map(i => i.imdbId).filter(Boolean)));
  for (const i of items) {
    const r = i.imdbId && imdb.get(i.imdbId);
    if (r && r.votes >= IMDB_MIN_VOTES) { i.imdbRating = r.rating; i.imdbVotes = r.votes; }
  }

  for (const i of items) delete i._alt;
  const finalItems = items
    .filter(i => i.platforms.length > 0 && i.ottDate >= windowFrom)
    .sort((a, b) => (a.ottDate === b.ottDate ? Number(a.estimated) - Number(b.estimated) : b.ottDate.localeCompare(a.ottDate)));

  // A refresh that lost many TMDB requests gives a short, wrong list: keep the last good one instead
  const incomplete = searchFailed > queries.length * 0.05 || detailFailed > candidates.size * 0.05;
  const lost = searchFailed || detailFailed ? ` (${searchFailed}/${queries.length} searches and ${detailFailed}/${candidates.size} titles failed)` : '';
  if (incomplete && current.items?.length > finalItems.length) {
    status.lastError = `incomplete refresh${lost}; kept previous list`;
    await mkdir(DATA, { recursive: true });
    await writeFile(cacheFile, JSON.stringify(audioCache));
    console.warn(`[ott] refresh incomplete${lost}: got ${finalItems.length}, keeping previous ${current.items.length}`);
    return;
  }

  current = { updatedAt: new Date().toISOString(), items: finalItems };
  Object.assign(status, { lastBuildMs: Date.now() - started, motnCalls: calls, motnSkipped: skipped, lastError: status.lastError });
  await mkdir(DATA, { recursive: true });
  await writeFile(cacheFile, JSON.stringify(audioCache));
  await writeFile(join(DATA, 'releases.json'), JSON.stringify(current));
  console.log(`[ott] ${finalItems.length} releases${lost} (${finalItems.filter(i => i.tamil).length} in Tamil), ${calls} audio lookups, ${skipped} skipped, ${status.lastBuildMs} ms, quota ${quota.used}/${quota.granted}`);
}

function rebuild() {
  if (!building) {
    building = build().catch(e => { status.lastError = e.message; console.error('[ott] build failed:', e.message); }).finally(() => { building = null; });
  }
  return building;
}

// ---------- http ----------

function send(res, code, body, extra = {}) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    ...extra,
  });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (url.pathname === '/api/ott/releases') {
    if (!current.updatedAt) await rebuild();
    if (!current.updatedAt) return send(res, 503, { error: status.lastError || 'Releases not ready yet' });
    return send(res, 200, current, { 'Cache-Control': 'public, max-age=600' });
  }
  // Refresh button: rebuild from TMDB now and answer with the new list.
  // Audio tracks stay cached (each new lookup spends the 1000/month quota); stale ones are rechecked as usual.
  // Within a minute of the last refresh, it answers with the current list instead of rebuilding again.
  if (url.pathname === '/api/ott/refresh' && req.method === 'POST') {
    let message = 'Rebuilt from TMDB';
    if (building) {
      await building;
      message = 'Joined a refresh already running';
    } else if (Date.now() - lastRefreshAt < REFRESH_COOLDOWN_MS && current.updatedAt) {
      message = 'Refreshed less than a minute ago';
    } else {
      lastRefreshAt = Date.now();
      const before = current.updatedAt;
      status.lastError = null;
      await rebuild();
      if (current.updatedAt === before) message = status.lastError || 'Refresh failed, showing the last good list';
    }
    if (!current.updatedAt) return send(res, 503, { error: status.lastError || 'Releases not ready yet' });
    return send(res, 200, { ...current, refresh: message }, { 'Cache-Control': 'no-store' });
  }
  if (url.pathname === '/api/ott/health') {
    return send(res, 200, { updatedAt: current.updatedAt, items: current.items.length, building: !!building, ...status, quota });
  }
  send(res, 404, { error: 'Not found' });
});

export async function start() {
  if (!TMDB_TOKEN) { console.error('TMDB_TOKEN missing (ott-server/.env)'); process.exit(1); }
  if (!MOTN_KEY) console.warn('MOTN_KEY missing: Tamil dubs will not be detected, only Tamil originals');
  try { audioCache = JSON.parse(await readFile(cacheFile, 'utf8')); } catch { audioCache = {}; }
  try { current = JSON.parse(await readFile(join(DATA, 'releases.json'), 'utf8')); } catch { /* first run */ }
  server.listen(PORT, () => console.log(`[ott] listening on http://localhost:${PORT}`));
  rebuild();
  // When a fresh IMDb file lands, rebuild so ratings show (cheap: audio tracks are cached)
  const imdbCycle = () => refreshImdbFile()
    .then(updated => { if (updated) return (building ?? Promise.resolve()).then(rebuild); })
    .catch(e => console.warn('[ott] IMDb ratings download failed:', e.message));
  imdbCycle();
  setInterval(() => { rebuild(); imdbCycle(); }, REBUILD_MS);
}

/**
 * One build, then exit: for scheduled jobs (GitHub Actions) that upload data/releases.json as a static file.
 * Reuses data/ from the previous run (audio cache, last good list, IMDb file) when it is restored there.
 */
export async function runOnce() {
  if (!TMDB_TOKEN) { console.error('TMDB_TOKEN missing'); process.exit(1); }
  if (!MOTN_KEY) console.warn('MOTN_KEY missing: Tamil dubs will not be detected, only Tamil originals');
  try { audioCache = JSON.parse(await readFile(cacheFile, 'utf8')); } catch { audioCache = {}; }
  try { current = JSON.parse(await readFile(join(DATA, 'releases.json'), 'utf8')); } catch { /* first run */ }
  await refreshImdbFile().catch(e => console.warn('[ott] IMDb ratings download failed:', e.message));
  try {
    await build();
  } catch (e) {
    console.error('[ott] build failed:', e.message);
    process.exit(1);
  }
  if (!current.updatedAt) { console.error('[ott] no releases list to publish'); process.exit(1); }
  console.log(`[ott] releases.json ready: ${current.items.length} titles, updated ${current.updatedAt}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--once')) runOnce();
  else start();
}
