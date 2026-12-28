// Cloudflare Pages Function: replaces api/tmdb.php and api/audio.php (same URLs, so the site needs no change).
//   GET /api/tmdb.php?path=search/multi&query=leo&page=1
//   GET /api/audio.php?type=movie&id=12345
// Keys come from the Pages project's environment variables TMDB_TOKEN and MOTN_KEY.
// Answers are kept in Cloudflare's cache so repeat lookups cost no API calls.

const json = (status, body, maxAge = 0) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': maxAge > 0 ? `public, max-age=${maxAge}` : 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });

// Fetch from upstream, with Cloudflare's cache in front (keyed by the upstream URL, never by the key)
async function cachedGet(ctx, url, headers, ttl) {
  const cache = caches.default;
  const cacheKey = new Request(url);
  const hit = await cache.match(cacheKey);
  if (hit) return { status: hit.status, body: await hit.text() };

  let r;
  try {
    r = await fetch(url, { headers: { Accept: 'application/json', ...headers } });
  } catch {
    return { status: 0, body: '' };
  }
  const body = await r.text();
  if (r.status === 200 || r.status === 404) {
    const keep = r.status === 404 ? Math.min(ttl, 3 * 86400) : ttl;
    ctx.waitUntil(cache.put(cacheKey, new Response(body, {
      status: r.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${keep}` },
    })));
  }
  return { status: r.status, body };
}

const TMDB_PATH = /^(search\/multi|(movie|tv)\/\d{1,9}(\/videos)?|tv\/\d{1,9}\/season\/\d{1,3}(\/episode\/\d{1,4})?(\/videos)?)$/;
const TMDB_PARAMS = ['query', 'page', 'language', 'include_adult', 'append_to_response', 'include_video_language'];

async function tmdb(ctx, q) {
  const path = (q.get('path') || '').replace(/^\/+|\/+$/g, '');
  if (!TMDB_PATH.test(path)) return json(400, { error: 'Path not allowed' });

  const params = new URLSearchParams();
  for (const k of TMDB_PARAMS.sort()) {
    const v = q.get(k);
    if (v !== null && v.length <= 200) params.set(k, v);
  }
  if (params.has('page') && !/^\d+$/.test(params.get('page'))) return json(400, { error: 'Bad page' });
  if (params.has('append_to_response') && !/^[a-z_/,]+$/.test(params.get('append_to_response'))) {
    return json(400, { error: 'Bad append_to_response' });
  }

  const token = ctx.env.TMDB_TOKEN;
  if (!token) return json(500, { error: 'TMDB_TOKEN is not set in Cloudflare' });

  const qs = params.toString();
  const url = `https://api.themoviedb.org/3/${path}${qs ? `?${qs}` : ''}`;
  const ttl = path.startsWith('search/') ? 3600 : 6 * 3600; // searches 1 hour, title data 6 hours
  const { status, body } = await cachedGet(ctx, url, { Authorization: `Bearer ${token}` }, ttl);
  if (status === 0) return json(502, { error: 'TMDB not reachable' });
  return json(status, body, status === 200 ? 600 : 0);
}

async function audio(ctx, q) {
  const type = q.get('type') || '';
  const id = q.get('id') || '';
  if (!['movie', 'tv'].includes(type) || !/^\d{1,9}$/.test(id)) return json(400, { error: 'Bad type or id' });

  const key = ctx.env.MOTN_KEY;
  if (!key) return json(503, { error: 'MOTN_KEY is not set in Cloudflare' });

  const url = `https://api.movieofthenight.com/v4/shows/${type}/${id}`;
  const { status, body } = await cachedGet(ctx, url, { 'X-API-Key': key }, 7 * 86400); // 7 days
  if (status === 0) return json(502, { error: 'Audio service not reachable' });
  return json(status, body, status === 200 ? 3600 : 0);
}

// Links set on the admin page (/mercyblack011), kept in the CINE_LINKS KV store.
//   GET  /api/links  -> { playerMovie, playerTv, download } (public: the site needs them)
//   POST /api/links  -> saves them (no password, by the owner's choice)
const LINK_FIELDS = ['playerMovie', 'playerTv', 'download'];

async function getLinks(ctx) {
  const saved = ctx.env.CINE_LINKS ? await ctx.env.CINE_LINKS.get('links', 'json') : null;
  return json(200, saved || {}, 0);
}

async function saveLinks(ctx) {
  if (!ctx.env.CINE_LINKS) return json(500, { error: 'CINE_LINKS storage is not connected' });

  let body;
  try { body = await ctx.request.json(); } catch { return json(400, { error: 'Bad JSON' }); }
  const links = {};
  for (const k of LINK_FIELDS) {
    const v = typeof body[k] === 'string' ? body[k].trim() : '';
    if (v && !/^https:\/\/[^\s"'<>]{4,500}$/.test(v)) return json(400, { error: `${k} must be an https:// link` });
    if (v) links[k] = v;
  }
  await ctx.env.CINE_LINKS.put('links', JSON.stringify(links));
  return json(200, links);
}

// New on OTT list. The GitHub "Deploy" workflow builds it and sends it here (POST /api/ott/upload),
// where it is kept in D1 (OTT_DB). D1 is read straight from its database, so a new list is visible
// to everyone the moment it arrives; no redeploy needed. /data/releases.json is the fallback.
//   GET  /api/ott/list    -> the newest list (D1 or the deployed file)
//   POST /api/ott/upload  -> Authorization: Bearer OTT_UPLOAD_KEY, body = releases.json
//   POST /api/ott/refresh -> { status: 'started' | 'recent', startedAt }  (at most once per 5 minutes)
// Refresh needs GITHUB_TOKEN: a fine-grained token with Actions read/write on the repo.
const GITHUB_REPO = 'mercyblack011/nexus-cinema';
const REFRESH_EVERY_MS = 5 * 60 * 1000;
const updatedOf = text => (/"updatedAt"\s*:\s*"([^"]+)"/.exec(text) || [])[1] || '';

async function ottList(ctx, url) {
  let stored = null;
  try {
    stored = ctx.env.OTT_DB && await ctx.env.OTT_DB.prepare('SELECT updated_at, body FROM ott_list WHERE id = 1').first();
  } catch { /* table missing: use the file */ }
  let file = '';
  try {
    const r = await ctx.env.ASSETS.fetch(new URL('/data/releases.json', url));
    if (r.ok) file = await r.text();
  } catch { /* no file */ }
  const fileAt = file ? updatedOf(file) : '';
  if (stored && (!fileAt || Date.parse(stored.updated_at) >= Date.parse(fileAt))) return json(200, stored.body);
  if (file) return json(200, file);
  return json(404, { error: 'The releases list has not been uploaded yet.' });
}

async function ottUpload(ctx) {
  const key = ctx.env.OTT_UPLOAD_KEY;
  if (!key || ctx.request.headers.get('Authorization') !== `Bearer ${key}`) return json(401, { error: 'Not allowed' });
  const text = await ctx.request.text();
  let data;
  try { data = JSON.parse(text); } catch { return json(400, { error: 'Not JSON' }); }
  if (!data || !Array.isArray(data.items) || !data.updatedAt || Number.isNaN(Date.parse(data.updatedAt))) {
    return json(400, { error: 'Not a releases list' });
  }
  await ctx.env.OTT_DB.prepare(
    `INSERT INTO ott_list (id, updated_at, body) VALUES (1, ?1, ?2)
     ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at, body = excluded.body
     WHERE excluded.updated_at > ott_list.updated_at`,
  ).bind(data.updatedAt, text).run();
  return json(200, { ok: true, updatedAt: data.updatedAt, items: data.items.length });
}

async function refreshOtt(ctx) {
  const token = ctx.env.GITHUB_TOKEN;
  if (!token) return json(503, { error: 'Refresh is not set up (GITHUB_TOKEN missing in Cloudflare)' });
  const db = ctx.env.OTT_DB;
  await db.prepare('CREATE TABLE IF NOT EXISTS ott_refresh (id INTEGER PRIMARY KEY CHECK (id = 1), at INTEGER NOT NULL)').run();

  // Claim the slot in one statement, so two clicks at the same moment start only one build
  const now = Date.now();
  const claimed = await db.prepare(
    `INSERT INTO ott_refresh (id, at) VALUES (1, ?1)
     ON CONFLICT(id) DO UPDATE SET at = excluded.at WHERE ?1 - ott_refresh.at >= ?2`,
  ).bind(now, REFRESH_EVERY_MS).run();
  if (!claimed.meta.changes) {
    const row = await db.prepare('SELECT at FROM ott_refresh WHERE id = 1').first();
    return json(200, { status: 'recent', startedAt: new Date(row.at).toISOString() });
  }

  const r = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/deploy.yml/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'cinesearch-refresh',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({ ref: 'main', inputs: { list_only: 'true' } }),
  });
  if (r.status !== 204) {
    await db.prepare('DELETE FROM ott_refresh WHERE id = 1').run(); // let the next click try again
    return json(502, { error: `GitHub did not start the rebuild (${r.status})` });
  }
  return json(200, { status: 'started', startedAt: new Date(now).toISOString() });
}

// Handles every /api/* request, so the PHP files are never served as text
export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  const name = url.pathname.replace(/^\/api\//, '');
  if (name === 'ott/refresh' && ctx.request.method === 'POST') return refreshOtt(ctx);
  if (name === 'ott/upload' && ctx.request.method === 'POST') return ottUpload(ctx);
  if (name === 'ott/list' && ctx.request.method === 'GET') return ottList(ctx, url);
  if (name === 'links') {
    if (ctx.request.method === 'GET') return getLinks(ctx);
    if (ctx.request.method === 'POST') return saveLinks(ctx);
  }
  if (ctx.request.method !== 'GET') return json(405, { error: 'Only GET' });
  if (name === 'tmdb.php') return tmdb(ctx, url.searchParams);
  if (name === 'audio.php') return audio(ctx, url.searchParams);
  return json(404, { error: 'Not found' });
}
