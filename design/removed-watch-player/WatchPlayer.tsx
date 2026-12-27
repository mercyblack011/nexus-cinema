import React, { useState, useRef } from 'react';
import { Search, Loader2, Play, ArrowLeft, AlertTriangle, ShieldAlert, Zap, MonitorPlay, Maximize, Minimize } from 'lucide-react';

const TMDB_TOKEN = import.meta.env.VITE_TMDB_TOKEN;
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

const WatchResultCard = ({ res, onClick }: { res: any, onClick: () => void }) => {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
      className="group relative flex flex-col glass-card premium-border p-0 hover:shadow-card-hover transition-all duration-300 hover:-translate-y-1 shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_2px_20px_rgba(0,0,0,0.4)] cursor-pointer overflow-hidden border border-white/[0.06]"
      style={{ borderRadius: '16px' }}
    >
      <div
        className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-300 group-hover:opacity-100 z-10"
        style={{
          background: `radial-gradient(600px circle at ${mousePos.x}px ${mousePos.y}px, rgba(94, 106, 210, 0.1), transparent 40%)`,
          borderRadius: '16px'
        }}
      />

      <div className="relative aspect-[2/3] w-full bg-white/[0.01] flex items-center justify-center overflow-hidden">
        {res.poster_path ? (
          <img
            src={`${IMAGE_BASE_URL}${res.poster_path}`}
            alt=""
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
        ) : (
          <div className="text-4xl font-semibold bg-gradient-to-b from-white to-white/70 bg-clip-text text-transparent select-none tracking-tighter">
            {(res.title || res.name).substring(0, 2).toUpperCase()}
          </div>
        )}

        <div className="absolute top-3 left-3 z-20 flex flex-col gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-black text-white uppercase tracking-tighter shadow-2xl">
            {res.media_type}
          </span>
        </div>

        <div className="absolute top-3 right-3 z-20">
          {res.media_type === 'tv' && (
            <span className="px-2 py-1 rounded-lg bg-white/10 backdrop-blur-md border border-white/20 text-[10px] font-black text-white uppercase tracking-tighter shadow-xl">
              SERIES
            </span>
          )}
        </div>

        <div className="absolute bottom-3 left-3 z-20">
          <span className="px-2 py-1 rounded-md bg-accent/20 backdrop-blur-xl border border-accent/30 text-[8px] font-black text-accent-light uppercase tracking-widest shadow-xl flex items-center gap-1">
            <Play size={10} /> PLAY_READY
          </span>
        </div>

        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent transition-opacity group-hover:opacity-40" />
      </div>

      <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-white/[0.08] to-transparent shrink-0"></div>

      <div className="p-6 flex flex-col flex-grow relative z-10 bg-transparent backdrop-blur-sm">
        <h3 className="text-base font-bold leading-tight mb-2 line-clamp-1 bg-gradient-to-b from-white to-white/90 bg-clip-text text-transparent">
          {res.title || res.name}
        </h3>

        <div className="flex items-center gap-2 mb-5">
          <span className="text-[#8A8F98] text-[10px] font-mono tracking-widest uppercase">Release Year</span>
          <span className="w-1.5 h-[1px] bg-white/10" />
          <span className="text-[10px] font-bold text-accent">{(res.release_date || res.first_air_date || 'TBA').split('-')[0]}</span>
        </div>

        <div className="mt-auto">
          <button
            onClick={onClick}
            className="w-full h-9 bg-[#5E6AD2] hover:bg-[#6872D9] text-[#EDEDEF] text-xs font-semibold rounded-[10px] flex items-center justify-center gap-2 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_0_1px_rgba(94,106,210,0.5),0_4px_12px_rgba(94,106,210,0.3)] hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_0_1px_rgba(94,106,210,0.5),0_8px_20px_rgba(94,106,210,0.4)] relative overflow-hidden active:scale-[0.98]"
          >
            <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/btn:animate-[shine_0.5s_ease-in-out]" />
            <Play size={14} strokeWidth={2.5} />
            <span className="relative z-10">Stream Media</span>
          </button>
        </div>
      </div>

      <div className={`absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0 transition-opacity duration-500 ${isHovered ? 'opacity-100' : ''}`} style={{ borderRadius: '16px 16px 0 0' }} />
    </div>
  );
};

const WatchPlayer: React.FC = () => {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [_isSearching, setIsSearching] = useState(false);

  const [selectedMedia, setSelectedMedia] = useState<any>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);

  // Media State
  const [imdbId, setImdbId] = useState<string | null>(null);
  const [totalSeasons, setTotalSeasons] = useState<number>(0);
  const [totalEpisodes, setTotalEpisodes] = useState<number>(0);

  // Player State
  const [activeServer, setActiveServer] = useState<number>(1);
  const [season, setSeason] = useState<number>(1);
  const [episode, setEpisode] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);

  const handleSearch = async (val: string) => {
    setQuery(val);
    if (val.length < 2) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const response = await fetch(
        `https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(val)}&include_adult=false&language=en-US&page=1`,
        { headers: { Authorization: `Bearer ${TMDB_TOKEN}` } }
      );
      const data = await response.json();
      const filtered = (data.results || []).filter(
        (r: any) => r.media_type === 'movie' || r.media_type === 'tv'
      );
      setSearchResults(filtered);
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const loadMedia = async (media: any) => {
    const type = media.media_type || (media.title ? 'movie' : 'tv');

    // Set immediately to render the player page instantly without waiting
    setSelectedMedia({
      ...media,
      mediaType: type
    });
    setSearchResults([]);
    setIsDetailLoading(true);
    setImdbId(null);
    setActiveServer(1);
    setSeason(1);
    setEpisode(1);
    setTotalSeasons(0);
    setTotalEpisodes(0);

    try {
      // Fetch details + external_ids
      const response = await fetch(
        `https://api.themoviedb.org/3/${type}/${media.id}?append_to_response=external_ids`,
        { headers: { Authorization: `Bearer ${TMDB_TOKEN}` } }
      );
      const data = await response.json();

      const fetchedImdbId = data.external_ids?.imdb_id;
      if (fetchedImdbId) {
        setImdbId(fetchedImdbId);
        setActiveServer(1); // Default to PlayIMDb
      } else {
        // Fallback to Server 2 if no IMDb ID
        setActiveServer(2);
      }

      if (type === 'tv') {
        const seasons = data.number_of_seasons || 1;
        setTotalSeasons(seasons);
        await fetchSeasonEpisodes(media.id, 1);
      }

      setSelectedMedia({
        ...data,
        mediaType: type
      });
    } catch (err) {
      console.error('Failed to load media details:', err);
      setActiveServer(2); // Fallback to Server 2 on error
    } finally {
      setIsDetailLoading(false);
    }
  };

  const fetchSeasonEpisodes = async (tmdbId: number, targetSeason: number) => {
    try {
      const res = await fetch(
        `https://api.themoviedb.org/3/tv/${tmdbId}/season/${targetSeason}`,
        { headers: { Authorization: `Bearer ${TMDB_TOKEN}` } }
      );
      const data = await res.json();
      setTotalEpisodes(data.episodes?.length || 1);
    } catch (err) {
      console.error('Failed to fetch season episodes:', err);
      setTotalEpisodes(1);
    }
  };

  const handleSeasonChange = async (s: number) => {
    setSeason(s);
    setEpisode(1);
    setIsSwitching(true);
    await fetchSeasonEpisodes(selectedMedia.id, s);
    setTimeout(() => setIsSwitching(false), 400);
  };

  const handleEpisodeChange = (e: number) => {
    setEpisode(e);
    setIsSwitching(true);
    setTimeout(() => setIsSwitching(false), 400);
  };

  const handleServerChange = (serverIndex: number) => {
    if (serverIndex === 1 && !imdbId) return; // Cannot select server 1 without IMDb ID
    setActiveServer(serverIndex);
    setIsSwitching(true);
    setTimeout(() => setIsSwitching(false), 400);
  };

  const handleIframeLoad = () => {
    setIsSwitching(false);
  };

  const getStreamUrl = () => {
    if (!selectedMedia) return '';
    const isTv = selectedMedia.mediaType === 'tv';
    const tmdbId = selectedMedia.id;

    if (activeServer === 1) {
      return `https://playimdb.com/title/${imdbId || ''}`;
    } else if (activeServer === 2) {
      return isTv
        ? `https://vidlink.pro/tv/${tmdbId}/${season}/${episode}?autoplay=true`
        : `https://vidlink.pro/movie/${tmdbId}?autoplay=true`;
    } else if (activeServer === 3) {
      if (!tmdbId) {
        console.error('tmdbId is undefined for SERVER_03');
        return '';
      }
      console.log('tmdbId value:', selectedMedia?.id);
      const url = isTv
        ? `https://multiembed.mov/?video_id=${tmdbId}&tmdb=1&s=${season}&e=${episode}`
        : `https://multiembed.mov/?video_id=${tmdbId}&tmdb=1`;
      console.log('Full SERVER_03 URL:', url);
      return url;
    }
    return '';
  };

  const toggleFullscreen = async () => {
    if (!playerContainerRef.current) return;

    try {
      if (!isFullscreen) {
        // Request fullscreen
        if (playerContainerRef.current.requestFullscreen) {
          await playerContainerRef.current.requestFullscreen();
        } else if ((playerContainerRef.current as any).webkitRequestFullscreen) {
          await (playerContainerRef.current as any).webkitRequestFullscreen();
        } else if ((playerContainerRef.current as any).mozRequestFullScreen) {
          await (playerContainerRef.current as any).mozRequestFullScreen();
        } else if ((playerContainerRef.current as any).msRequestFullscreen) {
          await (playerContainerRef.current as any).msRequestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        // Exit fullscreen
        if (document.fullscreenElement || (document as any).webkitFullscreenElement || (document as any).mozFullScreenElement || (document as any).msFullscreenElement) {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if ((document as any).webkitExitFullscreen) {
            await (document as any).webkitExitFullscreen();
          } else if ((document as any).mozCancelFullScreen) {
            await (document as any).mozCancelFullScreen();
          } else if ((document as any).msExitFullscreen) {
            await (document as any).msExitFullscreen();
          }
        }
        setIsFullscreen(false);
      }
    } catch (err) {
      console.error('Fullscreen error:', err);
    }
  };

  // Listen for fullscreen changes
  React.useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(document.fullscreenElement || (document as any).webkitFullscreenElement || (document as any).mozFullScreenElement || (document as any).msFullscreenElement);
      setIsFullscreen(isCurrentlyFullscreen);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('msfullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('msfullscreenchange', handleFullscreenChange);
    };
  }, []);

  return (
    <div className="min-h-screen pt-32 pb-20 px-6 md:px-12 w-full mx-auto flex flex-col items-center">
      {/* Background System */}
      <div className="fixed inset-0 z-[-1] pointer-events-none overflow-hidden">
        <div className="absolute top-[180px] left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-accent/20 blur-[130px] rounded-full opacity-40" />
        <div className="absolute inset-0 bg-grid opacity-[0.012]" />
      </div>

      {/* Hero Header */}
      {!selectedMedia && (
        <header className="mb-12 text-center animate-fade-up">
          <h1 className="text-4xl md:text-6xl font-bold mb-4 tracking-tight text-gradient">
            CineSearch Player
          </h1>
          <p className="text-foreground-muted text-lg max-w-2xl mx-auto">
            Pick a title. Hit play. Three servers. Zero limits. Stream anything instantly through our worldwide embedded network.
          </p>
        </header>
      )}

      {/* Search Module */}
      {!selectedMedia && (
        <div className="w-full max-w-3xl mb-12 animate-fade-up delay-75">
          <div className="relative w-full group">
            <div className="relative flex items-center bg-white/[0.01] backdrop-blur-xl border border-white/10 rounded-xl shadow-card transition-all duration-300 focus-within:border-accent/50 focus-within:shadow-accent-glow">
              <div className="pl-5 text-foreground-muted group-focus-within:text-accent transition-colors shrink-0">
                <Search size={18} strokeWidth={2.5} />
              </div>
              <input
                type="text"
                className="w-full bg-transparent text-foreground text-base font-normal block pl-3 pr-2 py-4 outline-none placeholder:text-foreground-subtle min-w-0"
                placeholder="Search to watch any Movie or Web Series..."
                value={query}
                onChange={(e) => handleSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && query.length >= 2 && handleSearch(query)}
              />
              <div className="shrink-0 h-6 w-px bg-white/10 mx-2"></div>
              <div className="p-2 shrink-0">
                <button
                  onClick={() => query.trim().length >= 2 && handleSearch(query)}
                  className="group relative overflow-hidden px-6 py-2.5 rounded-[10px] bg-[#5E6AD2] text-[#EDEDEF] text-sm font-medium flex items-center gap-2 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_0_1px_rgba(94,106,210,0.5),0_4px_12px_rgba(94,106,210,0.3)] hover:bg-[#6872D9] active:scale-[0.98] focus:outline-none"
                >
                  <Search size={16} strokeWidth={2.5} />
                  <span className="relative z-10">Search</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="w-full">

        {/* State A: Initial Landing */}
        {!selectedMedia && !isDetailLoading && searchResults.length === 0 && !query && (
          <div className="flex flex-col items-center justify-center py-32 opacity-20 animate-fade-in">
            <Play size={100} className="mb-8 stroke-[1px] text-accent ml-4" />
            <p className="text-2xl font-light tracking-[0.1em] text-center">WATCH MOVIES AND TV SHOWS ONLINE</p>
          </div>
        )}

        {/* State B: Search Result Grid */}
        {!selectedMedia && !isDetailLoading && searchResults.length > 0 && (
          <div className="animate-fade-up w-full">
            <div className="flex items-center gap-4 mb-10">
              <span className="text-[10px] font-mono tracking-[0.3em] text-foreground-subtle uppercase">Streaming Matches</span>
              <div className="h-[1px] flex-grow bg-white/[0.06]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
              {searchResults.map((res) => (
                <div key={res.id} className="flex justify-center">
                  <div className="w-full max-w-[280px]">
                    <WatchResultCard res={res} onClick={() => loadMedia(res)} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* State D: Player Dashboard */}
        {selectedMedia && (
          <div className="animate-fade-up w-full max-w-6xl mx-auto flex flex-col items-center">

            {/* Top Bar */}
            <div className="w-full flex justify-between items-center mb-6">
              <button
                onClick={() => setSelectedMedia(null)}
                className="flex items-center gap-3 text-foreground-muted hover:text-white transition-all group"
              >
                <div className="w-8 h-8 rounded-full bg-white/[0.03] border border-white/10 flex items-center justify-center group-hover:bg-accent/20 group-hover:border-accent/40 transition-colors">
                  <ArrowLeft size={14} />
                </div>
                <span className="text-[10px] font-mono tracking-[0.3em] text-foreground-subtle uppercase">Return to Search</span>
              </button>
            </div>

            {/* Iframe Player Section */}
            <div ref={playerContainerRef} className="aspect-video w-full relative bg-black rounded-[24px] overflow-hidden border border-white/10 shadow-2xl mb-8 group">
              {/* Fullscreen Button */}
              <button
                onClick={toggleFullscreen}
                className="absolute top-4 right-4 z-20 w-10 h-10 rounded-lg bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-black/80 hover:border-white/40 transition-all duration-200 group-hover:opacity-100 opacity-0 hover:opacity-100"
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              >
                {isFullscreen ? (
                  <Minimize size={18} strokeWidth={2.5} />
                ) : (
                  <Maximize size={18} strokeWidth={2.5} />
                )}
              </button>

              {isSwitching && (
                <div className="absolute inset-0 z-30 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center">
                  <Loader2 size={48} className="text-[#5E6AD2] animate-spin mb-4" />
                  <span className="text-xs font-mono tracking-widest text-[#5E6AD2]">SWITCHING_SERVER...</span>
                </div>
              )}
              {(() => {
                const tmdbId = selectedMedia.id;
                return (
                  <iframe
                    key={`${activeServer}-${tmdbId}-${season}-${episode}`}
                    ref={iframeRef}
                    src={getStreamUrl()}
                    width="100%"
                    height="100%"
                    style={{ border: 'none' }}
                    allowFullScreen={true}
                    allow="autoplay; fullscreen; encrypted-media; picture-in-picture; web-share"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 z-10"
                    onLoad={handleIframeLoad}
                  ></iframe>
                );
              })()}
            </div>

            {/* Server Controls & Info Text */}
            <div className="w-full flex flex-col items-center mb-10 border-b border-white/[0.04] pb-10">

              <div className="flex flex-wrap gap-3 w-full justify-center mb-6">
                {/* Server 1 */}
                <button
                  onClick={() => handleServerChange(1)}
                  disabled={!imdbId && !isDetailLoading}
                  className={`relative flex items-center gap-2 px-6 py-2.5 rounded-xl border transition-all duration-300 text-sm font-semibold ${activeServer === 1
                    ? 'bg-accent border-accent text-white shadow-accent-glow'
                    : (!imdbId && !isDetailLoading)
                      ? 'bg-white/[0.01] border-white/[0.02] text-white/20 cursor-not-allowed'
                      : 'bg-white/[0.03] border-white/[0.06] text-foreground-muted hover:bg-white/[0.08]'
                    }`}
                >
                  <Play size={16} />
                  <span>SERVER_01 · PLAYIMDB</span>
                </button>

                {/* Server 2 */}
                <button
                  onClick={() => handleServerChange(2)}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-xl border transition-all duration-300 text-sm font-semibold ${activeServer === 2
                    ? 'bg-accent border-accent text-white shadow-accent-glow'
                    : 'bg-white/[0.03] border-white/[0.06] text-foreground-muted hover:bg-white/[0.08]'
                    }`}
                >
                  <MonitorPlay size={16} />
                  <span>SERVER_02 · VIDLINK</span>
                </button>

                {/* Server 3 */}
                <button
                  onClick={() => handleServerChange(3)}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-xl border transition-all duration-300 text-sm font-semibold ${activeServer === 3
                    ? 'bg-accent border-accent text-white shadow-accent-glow'
                    : 'bg-white/[0.03] border-white/[0.06] text-foreground-muted hover:bg-white/[0.08]'
                    }`}
                >
                  <Zap size={16} />
                  <span>SERVER_03 · SUPEREMBED</span>
                </button>
              </div>

              {/* Hints */}
              <div className="flex flex-col items-center gap-3">
                <div className="flex items-center gap-2 text-[11px] font-mono tracking-[0.2em] text-amber-500/80 uppercase">
                  <AlertTriangle size={12} />
                  <span>IF STREAM SERVER FAILS → SWITCH TO NEXT SERVER</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono tracking-[0.2em] text-foreground-subtle uppercase">
                  <ShieldAlert size={12} />
                  <span>SUBTITLES & AUDIO → USE PLAYER BUILT-IN CONTROLS</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono tracking-[0.2em] text-blue-400/80 uppercase">
                  <Maximize size={12} />
                  <span>FULLSCREEN → USE OUR BUTTON (TOP RIGHT) FOR BEST RESULTS</span>
                </div>
              </div>
            </div>

            {/* TV Show Specific Controls */}
            {selectedMedia.mediaType === 'tv' && (
              <div className="w-full flex flex-col gap-6 mb-12 bg-white/[0.01] p-6 rounded-3xl border border-white/[0.04]">
                <div className="flex items-center gap-4">
                  <span className="text-[10px] font-mono font-bold tracking-[0.3em] text-foreground-subtle uppercase shrink-0">Select Season</span>
                  <div className="flex-grow flex gap-2 overflow-x-auto custom-scrollbar pb-2">
                    {Array.from({ length: totalSeasons }).map((_, i) => {
                      const s = i + 1;
                      return (
                        <button
                          key={`s${s}`}
                          onClick={() => handleSeasonChange(s)}
                          className={`shrink-0 px-4 py-2 rounded-xl border transition-all text-xs font-bold font-mono ${season === s
                            ? 'bg-[#5E6AD2] border-[#5E6AD2] text-white shadow-[0_0_15px_rgba(94,106,210,0.4)]'
                            : 'bg-white/[0.02] border-white/10 text-foreground-muted hover:bg-white/[0.05] hover:border-white/20 hover:text-white'
                            }`}
                        >
                          S{s}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-[10px] font-mono font-bold tracking-[0.3em] text-foreground-subtle uppercase shrink-0">Select Episode</span>
                  <div className="flex-grow flex gap-2 overflow-x-auto custom-scrollbar pb-2">
                    {Array.from({ length: totalEpisodes }).map((_, i) => {
                      const e = i + 1;
                      return (
                        <button
                          key={`e${e}`}
                          onClick={() => handleEpisodeChange(e)}
                          className={`shrink-0 px-4 py-2 rounded-xl border transition-all text-xs font-bold font-mono ${episode === e
                            ? 'bg-[#5E6AD2] border-[#5E6AD2] text-white shadow-[0_0_15px_rgba(94,106,210,0.4)]'
                            : 'bg-white/[0.02] border-white/10 text-foreground-muted hover:bg-white/[0.05] hover:border-white/20 hover:text-white'
                            }`}
                        >
                          E{e}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Metadata Footer */}
            <div className="w-full flex flex-col md:flex-row gap-8 items-start bg-white/[0.02] border border-white/[0.05] p-8 rounded-[32px]">
              {selectedMedia.poster_path && (
                <img
                  src={`${IMAGE_BASE_URL}${selectedMedia.poster_path}`}
                  alt={selectedMedia.title || selectedMedia.name}
                  className="w-32 rounded-2xl shadow-2xl border border-white/10 shrink-0"
                />
              )}
              <div className="flex flex-col gap-4">
                <h2 className="text-3xl font-black tracking-tighter text-white">
                  {selectedMedia.title || selectedMedia.name}
                </h2>
                <div className="flex items-center gap-4 text-[10px] font-mono tracking-[0.3em] text-foreground-subtle uppercase">
                  <span>{(selectedMedia.release_date || selectedMedia.first_air_date || 'TBA').split('-')[0]}</span>
                  <div className="w-1.5 h-1.5 rounded-full bg-white/10" />
                  <span>{selectedMedia.mediaType === 'movie' ? 'MOVIE' : 'TV SERIES'}</span>
                </div>

                <div className="flex flex-wrap gap-2 mb-2">
                  {(selectedMedia.genres || []).map((g: any) => (
                    <span key={g.id} className="px-3 py-1 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[9px] font-black tracking-widest text-foreground-subtle uppercase">
                      {g.name}
                    </span>
                  ))}
                </div>

                <p className="text-sm text-foreground-muted leading-relaxed max-w-4xl">
                  {selectedMedia.overview}
                </p>
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
};

export default WatchPlayer;
