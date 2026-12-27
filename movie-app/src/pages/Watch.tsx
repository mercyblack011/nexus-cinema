import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, X, Play, ChevronLeft, AlertCircle, ExternalLink, Film, Star } from 'lucide-react';
import { fetchOttReleases, type OttItem } from '../api/ott';
import { IMG, tmdb, yearOf, langName, isTamil, type SearchHit } from '../api/audio';
import { Thumb } from '../components/AudioReport';

// Watch page: full title player, seasons/episodes, story and cast, trailers.
// /watch                                    -> search + picks from New on OTT
// /watch?type=movie&id=12345                -> one film
// /watch?type=tv&id=123&season=1&episode=2  -> one episode

type MediaType = 'movie' | 'tv';

// Player address. Change these two lines to switch the streaming source.
// Tokens: {tmdb_id}, {imdb_id} (tt…), {type}, {season}, {episode}
const PLAYER_MOVIE_URL = 'https://bingeapi.st/embed/movie/{tmdb_id}';
const PLAYER_TV_URL = 'https://bingeapi.st/embed/tv/{tmdb_id}/{season}/{episode}';

const playerEmbedUrl = (type: MediaType, id: number, imdbId: string | null, season = 1, episode = 1) => {
  const tpl = type === 'tv' ? PLAYER_TV_URL : PLAYER_MOVIE_URL;
  const url = tpl
    .replace(/\{tmdb_id\}/g, String(id))
    .replace(/\{imdb_id\}/g, imdbId ?? '')
    .replace(/\{season\}/g, String(season))
    .replace(/\{episode\}/g, String(episode))
    .replace(/\{type\}/g, type);
  // sub_lang turns Tamil subtitles on by default; color matches the accent
  return `${url}?sub_lang=tam&color=7C3AED`;
};

interface Video {
  key: string;
  name: string;
  type: string;
  official: boolean;
  lang: string;
  /** Set for player sources; YouTube videos leave it empty */
  embed?: string;
}

interface Detail {
  title: string;
  overview: string;
  backdropPath: string | null;
  posterPath: string | null;
  year: string;
  runtime: string;
  genres: string[];
  originalLanguage: string;
  rating: number;
  cast: { id: number; name: string; character: string; profilePath: string | null }[];
  videos: Video[];
  imdbId: string | null;
  /** Series only: seasons without "Specials" (season 0), oldest first */
  seasons: Season[];
}

interface Season {
  number: number;
  name: string;
  episodeCount: number;
  airDate: string | null;
}

interface Episode {
  number: number;
  name: string;
  stillPath: string | null;
  airDate: string | null;
}

/** What the player is showing: the series itself (null) or one season / episode */
interface Scope {
  key: string;
  label: string;
  season: number;
  /** null for a season-level scope: the player starts at episode 1 */
  episode: number | null;
  videos: Video[];
}

const VIDEO_LANGS = 'include_video_language=ta,en,hi,te,ml,null';

const VIDEO_TYPE_ORDER = ['Trailer', 'Teaser', 'Clip', 'Featurette', 'Behind the Scenes'];

// The title's own language first, then Tamil: TMDB sometimes files another film's English trailer under Indian titles.
function rankVideos(raw: { key: string; name: string; type: string; site: string; official: boolean; iso_639_1: string }[], original: string): Video[] {
  const langRank = (l: string) => (l === original ? 0 : isTamil(l) ? 1 : 2);
  return raw
    .filter(v => v.site === 'YouTube')
    .map(v => ({ key: v.key, name: v.name, type: v.type, official: v.official, lang: v.iso_639_1 }))
    .sort((a, b) => {
      const ta = VIDEO_TYPE_ORDER.indexOf(a.type), tb = VIDEO_TYPE_ORDER.indexOf(b.type);
      return langRank(a.lang) - langRank(b.lang) || (ta < 0 ? 99 : ta) - (tb < 0 ? 99 : tb) || Number(b.official) - Number(a.official);
    })
    .slice(0, 8);
}

async function loadDetail(type: MediaType, id: number, signal: AbortSignal): Promise<Detail> {
  const d = await tmdb(`${type}/${id}?append_to_response=videos,credits,external_ids&${VIDEO_LANGS}&language=en-US`, signal);
  const mins: number | undefined = type === 'movie' ? d.runtime : d.episode_run_time?.[0];
  const runtime =
    type === 'tv' && d.number_of_seasons
      ? `${d.number_of_seasons} season${d.number_of_seasons > 1 ? 's' : ''}`
      : mins
        ? `${Math.floor(mins / 60) ? `${Math.floor(mins / 60)}h ` : ''}${mins % 60}m`
        : '';
  return {
    title: d.title || d.name || '',
    overview: d.overview || '',
    backdropPath: d.backdrop_path ?? null,
    posterPath: d.poster_path ?? null,
    year: yearOf(d),
    runtime,
    genres: (d.genres ?? []).map((g: { name: string }) => g.name).slice(0, 3),
    originalLanguage: d.original_language ?? '',
    rating: d.vote_average ?? 0,
    cast: (d.credits?.cast ?? []).slice(0, 10).map((c: { id: number; name: string; character: string; profile_path: string | null }) => ({
      id: c.id, name: c.name, character: c.character, profilePath: c.profile_path,
    })),
    videos: rankVideos(d.videos?.results ?? [], d.original_language ?? ''),
    imdbId: d.external_ids?.imdb_id ?? d.imdb_id ?? null,
    seasons: type === 'tv'
      ? (d.seasons ?? [])
          .filter((x: { season_number: number }) => x.season_number > 0)
          .map((x: { season_number: number; name: string; episode_count: number; air_date: string | null }) => ({
            number: x.season_number, name: x.name, episodeCount: x.episode_count, airDate: x.air_date,
          }))
          .sort((a: Season, b: Season) => a.number - b.number)
      : [],
  };
}

// YouTube answers with a 120x90 grey placeholder when a video was removed or made private
const isDeadThumb = (img: HTMLImageElement) => img.naturalWidth > 0 && img.naturalWidth <= 120;

const watchHref = (type: MediaType, id: number) => `/watch?type=${type}&id=${id}`;

// ---------- player (loads the video only after a click) ----------

// Remounted per video (key). autoPlay is true only when the visitor picked it from the list.
function TrailerPlayer({ video, title, poster, autoPlay, onDead }: { video: Video; title: string; poster: string | null; autoPlay: boolean; onDead: (key: string) => void }) {
  const [playing, setPlaying] = useState(autoPlay);
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[20px] bg-ink-850 shadow-[0_0_0_1px_var(--color-line)]">
      {playing ? (
        <iframe
          key={video.key}
          src={video.embed ?? `https://www.youtube-nocookie.com/embed/${video.key}?autoplay=1&rel=0&modestbranding=1`}
          title={`${title}: ${video.name}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button onClick={() => setPlaying(true)} className="group absolute inset-0 w-full" aria-label={`Play ${video.name}`}>
          {video.embed ? (
            poster ? <img src={poster} alt="" className="h-full w-full object-cover opacity-80 transition-opacity duration-200 group-hover:opacity-100" /> : <span className="absolute inset-0 bg-ink-850" />
          ) : (
            <img src={`https://i.ytimg.com/vi/${video.key}/hqdefault.jpg`} alt="" onLoad={e => isDeadThumb(e.currentTarget) && onDead(video.key)} className="h-full w-full object-cover opacity-80 transition-opacity duration-200 group-hover:opacity-100" />
          )}
          <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 grid place-items-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-electric-violet text-white transition-transform duration-200 group-hover:scale-105">
            <Play size={28} className="fill-current translate-x-0.5" />
          </span>
          <span className="absolute left-4 right-4 bottom-4 text-left">
            <span className="ui-label text-white/70">{video.type}{video.lang ? ` · ${langName(video.lang)}` : ''}</span>
            <span className="mt-1 block text-sm sm:text-base font-semibold text-white line-clamp-1">{video.name}</span>
          </span>
        </button>
      )}
    </div>
  );
}

// ---------- seasons & episodes (series only) ----------

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}

const shortDay = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

// "Season 3", "S3", "S03" in a video title (not "Season 30")
const namesSeason = (name: string, n: number) => new RegExp(`\\b(season\\s*0?${n}|s0?${n})\\b`, 'i').test(name);

/**
 * Season tabs and an episode list. Each season and each episode has its own TMDB video list
 * (teasers, trailers, promos on YouTube); picking one sends those videos to the player.
 */
function SeasonBrowser({ tvId, seasons, seriesVideos, originalLanguage, activeKey, initialSeason, onSelect }: {
  tvId: number;
  seasons: Season[];
  /** The series' own videos: used for a season that has none of its own when their title names it */
  seriesVideos: Video[];
  originalLanguage: string;
  activeKey: string | null;
  /** Season to open on, from the URL */
  initialSeason: number | null;
  onSelect: (scope: Scope) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  // URL season, else the newest season that has started airing
  const [season, setSeason] = useState(() =>
    initialSeason ?? [...seasons].reverse().find(x => x.airDate && x.airDate <= today)?.number ?? seasons[seasons.length - 1]?.number ?? 1,
  );
  const [episodes, setEpisodes] = useState<Episode[] | null>(null);
  const [seasonVideos, setSeasonVideos] = useState<Video[]>([]);
  const [episodeVideos, setEpisodeVideos] = useState<Record<number, Video[]>>({});
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const d = await tmdb(`tv/${tvId}/season/${season}?append_to_response=videos&${VIDEO_LANGS}&language=en-US`, ctrl.signal);
        const eps: Episode[] = (d.episodes ?? []).map((e: { episode_number: number; name: string; still_path: string | null; air_date: string | null }) => ({
          number: e.episode_number, name: e.name, stillPath: e.still_path, airDate: e.air_date,
        }));
        setEpisodes(eps);
        const own = rankVideos(d.videos?.results ?? [], originalLanguage);
        setSeasonVideos(own.length ? own : seriesVideos.filter(v => namesSeason(v.name, season)));
        // Each episode's own videos, 4 requests at a time; badges fill in as they arrive
        await mapLimit(eps, 4, async ep => {
          try {
            const v = await tmdb(`tv/${tvId}/season/${season}/episode/${ep.number}/videos?${VIDEO_LANGS}`, ctrl.signal);
            const list = rankVideos(v.results ?? [], originalLanguage);
            setEpisodeVideos(m => ({ ...m, [ep.number]: list }));
          } catch (e) {
            if ((e as Error).name !== 'AbortError') setEpisodeVideos(m => ({ ...m, [ep.number]: [] }));
          }
        });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setFailed(true);
      }
    })();
    return () => ctrl.abort();
  }, [tvId, season, originalLanguage, seriesVideos]);

  // Switching season clears the old list before the new one loads
  const pickSeason = (n: number) => {
    if (n === season) return;
    setEpisodes(null);
    setSeasonVideos([]);
    setEpisodeVideos({});
    setFailed(false);
    setSeason(n);
  };

  const seasonName = seasons.find(x => x.number === season)?.name || `Season ${season}`;

  return (
    <section className="mt-8" aria-labelledby="seasons-h">
      <h2 id="seasons-h" className="font-ui text-lg font-bold tracking-[-0.01em] text-txt">Seasons & episodes</h2>
      <p className="mt-1 text-[13px] text-txt-3">Pick a season or an episode to play it. Episode trailers appear below where they exist.</p>

      {seasons.length > 1 && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0" role="group" aria-label="Season">
          {seasons.map(x => (
            <button
              key={x.number}
              onClick={() => pickSeason(x.number)}
              aria-pressed={x.number === season}
              className={`shrink-0 h-9 px-4 rounded-full text-sm font-semibold transition-colors ${
                x.number === season ? 'bg-electric-violet text-white' : 'bg-white/[0.06] text-txt-2 hover:bg-white/[0.1] hover:text-txt'
              }`}
            >
              {x.name || `Season ${x.number}`}
            </button>
          ))}
        </div>
      )}

      {failed ? (
        <p className="mt-4 text-sm text-txt-2">Couldn't load this season. Try again later.</p>
      ) : !episodes ? (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" aria-busy="true" aria-label="Loading episodes">
          {[0, 1, 2].map(i => <div key={i} className="h-[92px] rounded-xl ui-skel" />)}
        </div>
      ) : (
        <>
          <button
            onClick={() => onSelect({ key: `s${season}`, label: `${seasonName} · Episode 1`, season, episode: 1, videos: seasonVideos })}
            aria-pressed={activeKey === `s${season}`}
            className={`mt-4 w-full sm:w-auto inline-flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
              activeKey === `s${season}` ? 'bg-electric-violet/15 shadow-[inset_0_0_0_1px_var(--color-soft-lavender)]' : 'ui-panel hover:bg-ink-800'
            }`}
          >
            <span className="grid place-items-center w-9 h-9 rounded-full bg-electric-violet text-white shrink-0"><Play size={15} className="fill-current translate-x-px" /></span>
            <span>
              <span className="block text-sm font-semibold text-txt">Play {seasonName} from episode 1</span>
              <span className="block text-[12px] text-txt-3">{seasonVideos.length ? `${seasonVideos.length} season video${seasonVideos.length > 1 ? 's' : ''}` : 'Full season'}</span>
            </span>
          </button>

          {episodes.length === 0 ? (
            <p className="mt-4 text-sm text-txt-2">No episodes listed for this season yet.</p>
          ) : (
            <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {episodes.map(ep => {
                const list = episodeVideos[ep.number];
                const key = `s${season}e${ep.number}`;
                const active = activeKey === key;
                const has = !!list && list.length > 0;
                return (
                  <li key={ep.number}>
                    <button
                      onClick={() => onSelect({ key, label: `${seasonName} · Episode ${ep.number}`, season, episode: ep.number, videos: list ?? [] })}
                      aria-pressed={active}
                      className={`group w-full grid grid-cols-[120px_1fr] gap-3 items-center rounded-xl p-2 text-left transition-colors ${
                        active ? 'bg-electric-violet/15 shadow-[inset_0_0_0_1px_var(--color-soft-lavender)]' : 'ui-panel hover:bg-ink-800'
                      }`}
                    >
                      <span className="relative block aspect-video overflow-hidden rounded-lg bg-ink-800">
                        {ep.stillPath && <img src={`${IMG}w300${ep.stillPath}`} alt="" loading="lazy" className="h-full w-full object-cover" />}
                        <span className="absolute inset-0 grid place-items-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
                          <Play size={20} className="fill-white text-white" />
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="block ui-label">Episode {ep.number}</span>
                        <span className="mt-0.5 block text-[13.5px] font-semibold text-txt line-clamp-1">{ep.name}</span>
                        <span className="mt-1 flex items-center gap-2 text-[12px] text-txt-3">
                          {ep.airDate && <span>{shortDay(ep.airDate)}</span>}
                          {list === undefined ? (
                            <span className="w-14 h-3 rounded ui-skel" />
                          ) : has ? (
                            <span className="text-iris-300 font-semibold">{list.length} video{list.length > 1 ? 's' : ''}</span>
                          ) : (
                            <span>No extra video</span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

// ---------- one title ----------

function TitleView({ type, id }: { type: MediaType; id: number }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [videoKey, setVideoKey] = useState<string | null>(null);
  const [dead, setDead] = useState<string[]>([]);
  const [picked, setPicked] = useState(false);
  const [scope, setScope] = useState<Scope | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);

  const seasonParam = Number(params.get('season')) || null;
  const episodeParam = Number(params.get('episode')) || null;

  const markDead = (key: string) => setDead(d => (d.includes(key) ? d : [...d, key]));

  const showScope = (next: Scope | null) => {
    setScope(next);
    setVideoKey(next?.videos[0]?.key ?? null);
    setPicked(!!next);
    const p = new URLSearchParams(params);
    if (next) {
      p.set('season', String(next.season));
      if (next.episode) p.set('episode', String(next.episode));
      else p.delete('episode');
    } else {
      p.delete('season');
      p.delete('episode');
    }
    setParams(p, { replace: true });
    playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  useEffect(() => {
    const ctrl = new AbortController();
    loadDetail(type, id, ctrl.signal)
      .then(setDetail)
      .catch(e => { if ((e as Error).name !== 'AbortError') setError("Couldn't load this title. Check your connection and try again."); });
    return () => ctrl.abort();
  }, [type, id]);

  // Deep link: a season/episode in the URL opens straight onto it
  useEffect(() => {
    if (!detail || type !== 'tv' || !seasonParam) return;
    const key = `s${seasonParam}${episodeParam ? `e${episodeParam}` : ''}`;
    setScope(prev => {
      if (prev?.key === key) return prev;
      const s = detail.seasons.find(x => x.number === seasonParam);
      if (!s) return prev;
      return {
        key,
        label: episodeParam ? `${s.name} · Episode ${episodeParam}` : `${s.name} · Episode 1`,
        season: seasonParam,
        episode: episodeParam ?? 1,
        videos: [],
      };
    });
  }, [detail, type, seasonParam, episodeParam]);

  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/watch'));

  if (error)
    return (
      <div className="ui-panel mt-6 rounded-[20px] px-7 py-12 flex flex-col items-center text-center">
        <span className="grid place-items-center w-[60px] h-[60px] rounded-full bg-danger/12 text-[#FF8A8E]"><AlertCircle size={26} /></span>
        <p className="mt-3.5 text-sm text-txt-2">{error}</p>
        <Link to="/watch" className="ui-btn ui-btn-secondary mt-5">Search another title</Link>
      </div>
    );

  if (!detail)
    return (
      <div aria-busy="true" aria-label="Loading title">
        <div className="mt-6 h-8 w-2/3 max-w-md rounded-lg ui-skel" />
        <div className="mt-3 h-4 w-1/3 max-w-xs rounded-md ui-skel" />
        <div className="mt-6 aspect-video rounded-[20px] ui-skel" />
      </div>
    );

  // Player first — always pointing at the current scope — then the YouTube videos for it
  const playerVideo: Video = {
    key: `site-player-${scope?.key ?? 'root'}`,
    name: scope ? `${detail.title} — ${scope.label}` : detail.title,
    type: 'Full',
    official: true,
    lang: '',
    embed: playerEmbedUrl(type, id, detail.imdbId, scope?.season ?? seasonParam ?? 1, scope?.episode ?? episodeParam ?? 1),
  };
  const backdrop = detail.backdropPath ? `${IMG}w1280${detail.backdropPath}` : null;
  const scopeVideos = scope?.videos.filter(v => !dead.includes(v.key)) ?? [];
  const videos = [playerVideo, ...(scopeVideos.length ? scopeVideos : detail.videos.filter(v => !dead.includes(v.key)))];
  const video = videos.find(v => v.key === videoKey) ?? videos[0];
  const meta = [type === 'tv' ? 'Series' : 'Movie', detail.year, detail.runtime, detail.originalLanguage && `${langName(detail.originalLanguage)} original`].filter(Boolean);

  return (
    <>
      {/* Backdrop behind the title block (dark fade for legibility, no glow) */}
      {detail.backdropPath && (
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-screen top-0 h-[520px] -z-10 overflow-hidden" aria-hidden="true">
          <img src={`${IMG}w1280${detail.backdropPath}`} alt="" className="h-full w-full object-cover opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-b from-obsidian/40 via-obsidian/80 to-obsidian" />
        </div>
      )}

      <div className="ui-enter">
        <button onClick={back} className="ui-btn ui-btn-ghost ui-btn-sm -ml-3">
          <ChevronLeft size={16} />
          Back
        </button>

        <div className="mt-4 flex gap-4 sm:gap-6 items-end">
          <Thumb path={detail.posterPath} type={type} className="hidden sm:block w-[120px] aspect-[2/3] rounded-xl shrink-0 shadow-[0_0_0_1px_var(--color-line)]" />
          <div className="min-w-0">
            <p className="ui-eyebrow">Watch</p>
            <h1 className="mt-2 font-display text-[30px] leading-[34px] md:text-[44px] md:leading-[48px] font-bold tracking-[-0.025em] text-txt">{detail.title}</h1>
            <p className="mt-2 text-[13.5px] text-txt-2">
              {meta.map((m, i) => (
                <span key={i}>{i > 0 && <span className="mx-1.5 text-txt-4">·</span>}{m}</span>
              ))}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {detail.rating > 0 && (
                <span className="ui-imdb" title="TMDB user score"><Star size={12} className="fill-current text-imdb" />{detail.rating.toFixed(1)}</span>
              )}
              {isTamil(detail.originalLanguage) && <span className="ui-tag ui-tag-tamil-solid">Tamil</span>}
              {detail.genres.map(g => <span key={g} className="ui-tag">{g}</span>)}
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-col">
          {/* Player */}
          <div className="min-w-0 scroll-mt-24" ref={playerRef}>
            {scope && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-txt-2">Playing <b className="text-txt font-semibold">{scope.label}</b></p>
                <button onClick={() => showScope(null)} className="ui-btn ui-btn-ghost ui-btn-sm">Back to {type === 'tv' ? 'series' : 'film'}</button>
              </div>
            )}
            {video ? (
              <>
                <TrailerPlayer key={video.key} video={video} title={detail.title} poster={backdrop} autoPlay={picked} onDead={markDead} />
                <a
                  href={video.embed ?? `https://www.youtube.com/watch?v=${video.key}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] text-txt-3 hover:text-txt"
                >
                  <ExternalLink size={13} />
                  Not playing? Open directly
                </a>
                {videos.length > 1 && (
                  <div className="mt-4">
                    <h2 className="ui-label mb-2.5">{scope ? `${scope.label} videos` : 'More videos'}</h2>
                    <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 snap-x">
                      {videos.map(v => {
                        const active = v.key === video.key;
                        return (
                          <button
                            key={v.key}
                            onClick={() => { setVideoKey(v.key); setPicked(true); }}
                            aria-pressed={active}
                            className={`snap-start shrink-0 w-[180px] text-left rounded-xl p-1.5 transition-colors ${active ? 'bg-electric-violet/15 shadow-[inset_0_0_0_1px_var(--color-soft-lavender)]' : 'hover:bg-white/[0.05]'}`}
                          >
                            <img
                              src={v.embed ? (detail.backdropPath ? `${IMG}w300${detail.backdropPath}` : undefined) : `https://i.ytimg.com/vi/${v.key}/mqdefault.jpg`}
                              alt=""
                              loading="lazy"
                              onLoad={e => !v.embed && isDeadThumb(e.currentTarget) && markDead(v.key)}
                              className="aspect-video w-full rounded-lg object-cover bg-ink-800"
                            />
                            <span className="mt-1.5 block px-0.5 text-[12.5px] font-semibold text-txt line-clamp-1">{v.name}</span>
                            <span className="block px-0.5 text-[11.5px] text-txt-3">{v.type}{v.lang ? ` · ${langName(v.lang)}` : ''}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-[20px] ui-panel flex flex-col items-center justify-center text-center px-6 py-14">
                <span className="grid place-items-center w-[60px] h-[60px] rounded-full bg-iris-500/12 text-iris-300"><Film size={26} /></span>
                <p className="mt-3.5 text-sm text-txt-2">Nothing to play for this title yet.</p>
                <a
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${detail.title} ${detail.year} trailer`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ui-btn ui-btn-secondary ui-btn-sm mt-4"
                >
                  <ExternalLink size={15} />
                  Search on YouTube
                </a>
              </div>
            )}
          </div>

          {type === 'tv' && detail.seasons.length > 0 && (
            <SeasonBrowser
              tvId={id}
              seasons={detail.seasons}
              seriesVideos={detail.videos}
              originalLanguage={detail.originalLanguage}
              activeKey={scope?.key ?? null}
              initialSeason={seasonParam}
              onSelect={showScope}
            />
          )}

          {/* Story and cast */}
          <div className="min-w-0">
            {detail.overview && (
              <section className="mt-7">
                <h2 className="font-ui text-lg font-bold tracking-[-0.01em] text-txt">Story</h2>
                <p className="mt-2 text-[15px] leading-6 text-txt-2 max-w-[68ch]">{detail.overview}</p>
              </section>
            )}

            {detail.cast.length > 0 && (
              <section className="mt-7">
                <h2 className="font-ui text-lg font-bold tracking-[-0.01em] text-txt">Cast</h2>
                <ul className="mt-3 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
                  {detail.cast.map(c => (
                    <li key={c.id} className="flex items-center gap-2.5 min-w-0">
                      {c.profilePath ? (
                        <img src={`${IMG}w92${c.profilePath}`} alt="" loading="lazy" className="w-10 h-10 rounded-full object-cover bg-ink-800 shrink-0" />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-ink-800 shrink-0" />
                      )}
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold text-txt truncate">{c.name}</span>
                        <span className="block text-[12px] text-txt-3 truncate">{c.character}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ---------- search + picks ----------

function PosterCard({ to, title, sub, posterPath, type }: { to: string; title: string; sub: string; posterPath: string | null | undefined; type: MediaType }) {
  return (
    <Link to={to} className="group block rounded-xl focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_var(--color-ink-900),0_0_0_4px_var(--color-iris-400)]">
      <div className="relative overflow-hidden rounded-xl shadow-[0_0_0_1px_var(--color-line)]">
        <Thumb path={posterPath} type={type} className="w-full aspect-[2/3] transition-transform duration-300 group-hover:scale-[1.03]" />
        <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="grid place-items-center w-12 h-12 rounded-full bg-electric-violet text-white"><Play size={20} className="fill-current translate-x-0.5" /></span>
        </span>
      </div>
      <span className="mt-2 block text-sm font-semibold text-txt line-clamp-1">{title}</span>
      <span className="block text-[12.5px] text-txt-3">{sub}</span>
    </Link>
  );
}

function SearchView() {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [picks, setPicks] = useState<OttItem[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchOttReleases(ctrl.signal)
      .then(d => setPicks([...d.items].sort((a, b) => (b.imdbRating ?? b.rating) - (a.imdbRating ?? a.rating)).slice(0, 12)))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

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

  const q = query.trim();
  const grid = 'mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-6';

  return (
    <div className="ui-enter">
      <p className="ui-eyebrow">Watch</p>
      <h1 className="mt-2.5 mb-2 font-display text-[34px] leading-[38px] md:text-5xl md:leading-[52px] font-bold tracking-[-0.025em] text-txt">Watch</h1>
      <p className="text-[15px] leading-6 text-txt-2">Watch films and series, with trailers, story and cast.</p>

      <label className="ui-input ui-input-xl mt-6 max-w-[720px]">
        <Search size={18} className="shrink-0" />
        <span className="sr-only">Film or series name</span>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => e.key === 'Escape' && setQuery('')}
          placeholder="Search any film or series"
          autoComplete="off"
        />
        {query && (
          <button type="button" onClick={() => { setQuery(''); inputRef.current?.focus(); }} aria-label="Clear search" className="ui-clear">
            <X size={14} />
          </button>
        )}
      </label>

      {q.length < 2 ? (
        picks.length > 0 && (
          <section className="mt-10">
            <h2 className="font-ui text-[22px] md:text-2xl leading-8 font-bold tracking-[-0.01em] text-txt">New on OTT, top rated</h2>
            <div className={grid}>
              {picks.map(p => (
                <PosterCard
                  key={p.key}
                  to={watchHref(p.type, p.id)}
                  title={p.title}
                  sub={[p.type === 'tv' ? 'Series' : 'Movie', p.ottDate.slice(0, 4), langName(p.language)].filter(Boolean).join(' · ')}
                  posterPath={p.posterPath}
                  type={p.type}
                />
              ))}
            </div>
          </section>
        )
      ) : searchError ? (
        <p className="mt-8 text-sm text-[#FF8A8E]">{searchError}</p>
      ) : searching && hits.length === 0 ? (
        <div className={grid} aria-busy="true" aria-label="Searching">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="aspect-[2/3] rounded-xl ui-skel" />)}
        </div>
      ) : hits.length === 0 ? (
        <div className="ui-panel mt-7 rounded-[20px] px-7 py-12 flex flex-col items-center text-center">
          <span className="grid place-items-center w-[60px] h-[60px] rounded-full bg-iris-500/12 text-iris-300"><Search size={26} /></span>
          <h2 className="mt-3.5 mb-1.5 text-lg font-semibold text-txt">No film or series matches "{q}"</h2>
          <p className="text-sm text-txt-2">Try a shorter name or the original title.</p>
        </div>
      ) : (
        <section className={`mt-8 transition-opacity duration-150 ${searching ? 'opacity-60' : ''}`}>
          <p className="text-sm text-txt-2"><b className="text-txt font-semibold">{hits.length} results</b> for "{q}"</p>
          <div className={grid}>
            {hits.map(h => (
              <PosterCard
                key={`${h.media_type}-${h.id}`}
                to={watchHref(h.media_type, h.id)}
                title={h.title || h.name || ''}
                sub={[h.media_type === 'tv' ? 'Series' : 'Movie', yearOf(h), langName(h.original_language)].filter(Boolean).join(' · ')}
                posterPath={h.poster_path}
                type={h.media_type}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// ---------- page ----------

const Watch = () => {
  const [params] = useSearchParams();
  const type = params.get('type');
  const id = Number(params.get('id'));
  const valid = (type === 'movie' || type === 'tv') && Number.isInteger(id) && id > 0;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [type, id]);

  return (
    <div className="ui-page relative isolate w-full max-w-[1100px] mx-auto px-4 sm:px-8 pt-[88px] md:pt-28 pb-32 md:pb-20">
      {valid ? <TitleView key={`${type}-${id}`} type={type as MediaType} id={id} /> : <SearchView />}
    </div>
  );
};

export default Watch;