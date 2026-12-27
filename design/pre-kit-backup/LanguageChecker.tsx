import React, { useState } from 'react';
import { Search, Globe, Calendar, CheckCircle2, XCircle, Play, ChevronRight, Loader2 } from 'lucide-react';

const TMDB_TOKEN = import.meta.env.VITE_TMDB_TOKEN;
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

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
  tha: 'Thai', ind: 'Indonesian', kor: 'Korean', glg: 'Galician'
};

const LanguageResultCard = ({ res, onClick }: { res: any, onClick: () => void }) => {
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
      {/* Mouse-Tracking Spotlight */}
      <div
        className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-300 group-hover:opacity-100 z-10"
        style={{
          background: `radial-gradient(600px circle at ${mousePos.x}px ${mousePos.y}px, rgba(94, 106, 210, 0.1), transparent 40%)`,
          borderRadius: '16px'
        }}
      />

      {/* Thumbnail Visual - Standardized to aspect-[2/3] with OTT-style Overlays */}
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

        {/* OTT-Style Badge System */}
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

        {/* Audit Progress Tag (Bottom Overlay) 
        <div className="absolute bottom-3 left-3 z-20">
          <span className="px-2 py-1 rounded-md bg-accent/20 backdrop-blur-xl border border-accent/30 text-[8px] font-black text-accent-light uppercase tracking-widest shadow-xl">
            DB_CROSSCHECK_READY
          </span>
        </div>*/}

        {/* Linear Depth Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent transition-opacity group-hover:opacity-40" />
      </div>

      {/* ETCHED LINE */}
      <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-white/[0.08] to-transparent shrink-0"></div>

      {/* Content Area - OTT Themed with Standardized Padding */}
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
            {/* Glossy Button Shine */}
            <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/btn:animate-[shine_0.5s_ease-in-out]" />
            <Search size={14} strokeWidth={2.5} />
            <span className="relative z-10">Audit Language</span>
          </button>
        </div>
      </div>

      {/* Metallic Hairline top light */}
      <div className={`absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0 transition-opacity duration-500 ${isHovered ? 'opacity-100' : ''}`} style={{ borderRadius: '16px 16px 0 0' }} />
    </div>
  );
};

const LanguageChecker: React.FC = () => {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedMedia, setSelectedMedia] = useState<any>(null);
  const [translations, setTranslations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [_error, setError] = useState<string | null>(null);

  const handleSearch = async (val: string) => {
    setQuery(val);
    if (val.length < 2) {
      setSearchResults([]);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(
        `https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(val)}&include_adult=false&language=en-US&page=1`,
        { headers: { Authorization: `Bearer ${TMDB_TOKEN}` } }
      );
      const data = await response.json();

      // Correction 3: Filter out person results
      const filtered = (data.results || []).filter(
        (r: any) => r.media_type === 'movie' || r.media_type === 'tv'
      );
      setSearchResults(filtered);
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const [trueAudioLangs, setTrueAudioLangs] = useState<string[]>([]);
  const MOTN_KEY = 'YOUR_MOTN_KEY';

  const fetchSelectionDetails = async (media: any) => {
    setIsDetailLoading(true);
    setSelectedMedia(null);
    setTranslations([]);
    setTrueAudioLangs([]);
    setError(null);
    setSearchResults([]); // Close search results

    try {
      const endpoint = media.media_type || (media.title ? 'movie' : 'tv');

      // Correction 1: Parallel Detail Fetches (Promise.all)
      const [transRes, detailRes, streamingRes] = await Promise.all([
        // Call 1: Translations (Legacy kept for historical structural reference)
        fetch(`https://api.themoviedb.org/3/${endpoint}/${media.id}/translations`, {
          headers: { Authorization: `Bearer ${TMDB_TOKEN}` }
        }).then(r => r.json()),

        // Call 2: details + providers + release_dates (only for movie)
        fetch(`https://api.themoviedb.org/3/${endpoint}/${media.id}?append_to_response=watch/providers,release_dates,spoken_languages`, {
          headers: { Authorization: `Bearer ${TMDB_TOKEN}` }
        }).then(r => r.json()),

        // Call 3: Movie of the Night (Streaming Availability) Audio track resolution
        fetch(`https://api.movieofthenight.com/v4/shows/${endpoint}/${media.id}`, {
          headers: { 'X-API-Key': MOTN_KEY }
        }).then(r => r.json()).catch(() => null)
      ]);

      setTranslations(transRes.translations || []);

      // Attempt to extract pure audio dub tracks from MOTN response
      let validAudioTracks: string[] = [];
      if (streamingRes && streamingRes.streamingOptions) {
        Object.values(streamingRes.streamingOptions).forEach((platformArray: any) => {
          platformArray.forEach((platform: any) => {
            if (platform.audios) {
              platform.audios.forEach((audio: any) => {
                if (audio.language && !validAudioTracks.includes(audio.language)) {
                  validAudioTracks.push(audio.language);
                }
              });
            }
          });
        });
      }

      // Graceful Fallback: Fall back to TMDB spoken_languages if MOTN failed / empty
      if (validAudioTracks.length === 0 && detailRes.spoken_languages) {
        validAudioTracks = detailRes.spoken_languages.map((l: any) => l.iso_639_1);
      }
      setTrueAudioLangs(validAudioTracks);

      // Correction 2: TV Specific Logic (No release_dates)
      let ottReleaseDate = null;
      if (endpoint === 'movie') {
        const releaseDates = detailRes.release_dates?.results || [];
        const indiaDates = releaseDates.find((r: any) => r.iso_3166_1 === 'IN')?.release_dates || [];

        // Correction 4: Check Type 4 (Digital) and Type 6 (VOD)
        const ottInfo = indiaDates.find((d: any) => d.type === 4 || d.type === 6);
        ottReleaseDate = ottInfo ? ottInfo.release_date : detailRes.release_date;
      } else {
        ottReleaseDate = detailRes.first_air_date;
      }

      setSelectedMedia({
        ...detailRes,
        ottReleaseDate,
        mediaType: endpoint
      });
    } catch (err) {
      console.error('Detail fetch error:', err);
      setError('Failed to fetch details. Please try again.');
    } finally {
      setIsDetailLoading(false);
    }
  };

  const isTamil = (code?: string) => code === 'ta' || code === 'tam';
  const hasTamil = trueAudioLangs.some(isTamil) || isTamil(selectedMedia?.original_language);

  const getLangName = (code: string) => {
    // Correction 6: LANG_NAMES mapping with uppercase fallback
    return LANG_NAMES[code] || code.toUpperCase();
  };

  const isReleasedOnOTT = (dateStr: string) => {
    if (!dateStr) return false;
    const releaseDate = new Date(dateStr);
    const today = new Date();
    return releaseDate <= today;
  };

  return (
    <div className="min-h-screen pt-32 pb-20 px-6 md:px-12 w-full mx-auto flex flex-col items-center">
      {/* Background System Integration */}
      <div className="fixed inset-0 z-[-1] pointer-events-none overflow-hidden">
        <div className="absolute top-[180px] left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-accent/20 blur-[130px] rounded-full opacity-40" />
        <div className="absolute inset-0 bg-grid opacity-[0.012]" />
      </div>

      {/* Hero Header - Collapse when viewing details */}
      {!selectedMedia && (
        <header className="mb-12 text-center animate-fade-up">
          <h1 className="text-4xl md:text-6xl font-bold mb-4 tracking-tight text-gradient">
            Language Intelligence
          </h1>
          <p className="text-foreground-muted text-lg max-w-2xl mx-auto">
            Audit audio tracks and digital availability with surgical precision.
          </p>
        </header>
      )}

      {/* Search Module - Exact Copy of SearchPage UI */}
      {!selectedMedia && (
        <div className="w-full max-w-3xl mb-12 animate-fade-up delay-75">
          <div className="relative w-full group">
            {/* Outer Glow Wrapper */}
            <div className="relative flex items-center bg-white/[0.01] backdrop-blur-xl border border-white/10 rounded-xl shadow-card transition-all duration-300 focus-within:border-accent/50 focus-within:shadow-accent-glow">

              {/* Search Icon */}
              <div className="pl-5 text-foreground-muted group-focus-within:text-accent transition-colors shrink-0">
                <Search size={18} strokeWidth={2.5} />
              </div>

              {/* Main Input */}
              <input
                type="text"
                className="w-full bg-transparent text-foreground text-base font-normal block pl-3 pr-2 py-4 outline-none placeholder:text-foreground-subtle min-w-0"
                placeholder="Audit any Movie or Web Series..."
                value={query}
                onChange={(e) => handleSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && query.length >= 2 && handleSearch(query)}
              />

              <div className="shrink-0 h-6 w-px bg-white/10 mx-2"></div>

              {/* Decorative Source Selector (To match UI exactly) */}
              <div className="relative shrink-0 hidden sm:flex items-center pr-4">
                <div className="flex items-center gap-2 px-2 text-foreground-muted text-sm font-medium opacity-50">
                  <span>Global DB</span>
                  <ChevronRight size={14} className="opacity-50" />
                </div>
              </div>

              {/* Primary Search Button */}
              <div className="p-2 shrink-0">
                <button
                  onClick={() => handleSearch(query)}
                  className="group relative overflow-hidden px-6 py-2.5 rounded-[10px] bg-[#5E6AD2] text-[#EDEDEF] text-sm font-medium flex items-center gap-2 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_0_1px_rgba(94,106,210,0.5),0_4px_12px_rgba(94,106,210,0.3)] hover:bg-[#6872D9] hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_0_1px_rgba(94,106,210,0.5),0_8px_20px_rgba(94,106,210,0.4)] active:scale-[0.98] focus:outline-none"
                >
                  <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:animate-[shine_0.5s_ease-in-out]"></div>
                  <Search size={16} strokeWidth={2.5} />
                  <span className="relative z-10">Search</span>
                </button>
              </div>
            </div>

            {/* Reference Sub-label */}
            <div className="mt-3 flex gap-4 text-[10px] font-mono tracking-widest text-foreground-subtle opacity-0 group-focus-within:opacity-100 transition-opacity translate-x-1">
              <span>FIND THE MOVIE OR SERIES LANGUAGE</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="w-full">

        {/* State A: Initial Landing */}
        {!selectedMedia && !isDetailLoading && searchResults.length === 0 && !query && (
          <div className="flex flex-col items-center justify-center py-32 opacity-20 animate-fade-in">
            <Globe size={100} className="mb-8 stroke-[1px] text-accent" />
            <p className="text-2xl font-light tracking-[0.1em] text-center">INITIATE_AUDIT_SEQUENCE</p>
          </div>
        )}

        {/* State B: Search Result Grid (Unified flagship design) */}
        {!selectedMedia && !isDetailLoading && searchResults.length > 0 && (
          <div className="animate-fade-up w-full">
            <div className="flex items-center gap-4 mb-10">
              <span className="text-[10px] font-mono tracking-[0.3em] text-foreground-subtle uppercase">Surgical Matches</span>
              <div className="h-[1px] flex-grow bg-white/[0.06]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
              {searchResults.map((res) => (
                <div key={res.id} className="flex justify-center">
                  <div className="w-full max-w-[280px]">
                    <LanguageResultCard
                      res={res}
                      onClick={() => fetchSelectionDetails(res)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* State C: Loading Analysis */}
        {isDetailLoading && (
          <div className="flex flex-col items-center justify-center py-40 animate-fade-in">
            <Loader2 size={64} className="text-accent animate-spin mb-8 stroke-[1px]" />
            <p className="text-sm font-mono tracking-[0.3em] text-foreground-subtle uppercase animate-pulse">Running_Audio_Audit...</p>
          </div>
        )}

        {/* State D: The Surgical Audit Dashboard (Vertical-Center Style) */}
        {selectedMedia && !isDetailLoading && (
          <div className="animate-fade-up w-full mx-auto flex flex-col items-center">

            {/* 1. Back Bar & Analysis Pulse (Centered) */}
            <div className="w-full flex justify-between items-center mb-16 pb-6 border-b border-white/[0.04]">
              <button
                onClick={() => setSelectedMedia(null)}
                className="flex items-center gap-3 text-foreground-muted hover:text-white transition-all group"
              >
                <div className="w-8 h-8 rounded-full bg-white/[0.03] border border-white/10 flex items-center justify-center group-hover:bg-accent/20 group-hover:border-accent/40 transition-colors">
                  <ChevronRight size={14} className="rotate-180" />
                </div>
                <span className="text-[10px] font-mono tracking-[0.3em] text-foreground-subtle uppercase">Return to Matches</span>
              </button>
              {/*<div className="flex items-center gap-3 bg-white/[0.02] border border-white/[0.05] px-4 py-2 rounded-full backdrop-blur-xl">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.85)] animate-pulse" />
                <span className="text-[10px] font-mono font-bold tracking-[0.2em] text-foreground-muted uppercase">Surgical_Audit_Active</span>
              </div>*/}
            </div>

            {/* 2. Hero Section (Two-Column Layout) */}
            <div className="flex flex-col md:flex-row items-start gap-12 lg:gap-20 mb-20 w-full">

              {/* Left Column: Poster Card */}
              <div className="relative w-[180px] h-[260px] rounded-[24px] overflow-hidden shadow-[0_30px_70px_rgba(0,0,0,0.8)] border border-white/10 shrink-0 bg-[#0C0C0E]">
                {/* Real Movie Poster */}
                {selectedMedia.poster_path ? (
                  <img
                    src={`https://image.tmdb.org/t/p/w500${selectedMedia.poster_path}`}
                    alt={selectedMedia.title || selectedMedia.name}
                    className="absolute inset-0 w-full h-full object-cover z-0"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 via-transparent to-amber-900/10 z-0 flex items-center justify-center text-white/20 text-xs">NO POSTER</div>
                )}

                {/* Verified Badge (Overlay Top) */}
                {(isReleasedOnOTT(selectedMedia.ottReleaseDate) && translations.length > 0) && (
                  <div className="absolute top-4 inset-x-0 mx-auto w-fit z-20 px-3 py-1 rounded-md bg-emerald-500 text-[8px] font-black tracking-[0.2em] text-[#000] shadow-2xl">
                    AVAILABLE
                  </div>
                )}
              </div>

              {/* Right Column: Identity Unit & 2x2 Grid */}
              <div className="flex flex-col items-start text-left w-full">
                <h2 className="text-4xl lg:text-5xl font-black tracking-tighter mb-4 text-white drop-shadow-2xl">
                  {selectedMedia.title || selectedMedia.name}
                </h2>

                <div className="flex items-center gap-6 mb-8 text-[11px] font-mono tracking-[0.3em] text-foreground-subtle uppercase">
                  <span>{selectedMedia.mediaType === 'movie' ? 'Cinematic Target' : 'Series Released'}</span>
                  <div className="w-1.5 h-1.5 rounded-full bg-white/10" />
                  <span>{(selectedMedia.release_date || selectedMedia.first_air_date || "TBA").split("-")[0]}</span>
                </div>

                {/* Genre Chip Unit */}
                <div className="flex flex-wrap gap-3 mb-10">
                  {(selectedMedia.genres || []).slice(0, 4).map((g: any) => (
                    <span key={g.id} className="px-5 py-2 rounded-xl bg-white/[0.02] border border-white/[0.08] text-[10px] font-black tracking-widest text-foreground-subtle uppercase hover:bg-white/[0.05] transition-colors">
                      {g.name}
                    </span>
                  ))}
                </div>

                {/* 2x2 Core Matrix Grid */}
                <div className="grid grid-cols-2 gap-x-12 lg:gap-x-20 gap-y-10 w-full lg:max-w-3xl border-t border-white/[0.04] pt-10">
                  <div className="flex flex-col items-start space-y-3">
                    <div className="text-[10px] font-mono tracking-[0.3em] text-foreground-subtle uppercase font-bold">OTT Status</div>
                    <div className={`text-xl font-black tracking-tight ${isReleasedOnOTT(selectedMedia.ottReleaseDate) ? 'text-[#5E6AD2]' : 'text-amber-500'}`}>
                      {isReleasedOnOTT(selectedMedia.ottReleaseDate) ? 'AVAILABLE NOW' : 'PENDING DEPLOY'}
                    </div>
                  </div>
                  <div className="flex flex-col items-end text-right space-y-3 justify-self-end">
                    <div className="text-[10px] font-mono tracking-[0.3em] text-foreground-subtle uppercase font-bold">RELEASE DATE</div>
                    <div className="text-xl font-black tracking-tight text-white/90">
                      {selectedMedia.ottReleaseDate ? new Date(selectedMedia.ottReleaseDate).toLocaleDateString('en-GB').replace(/\//g, ' / ') : 'TBA_ID'}
                    </div>
                  </div>
                  <div className="flex flex-col items-start space-y-3">
                    <div className="text-[10px] font-mono tracking-[0.3em] text-foreground-subtle uppercase font-bold">primary language</div>
                    <div className="text-xl font-black tracking-tight text-white uppercase">{getLangName(selectedMedia.original_language)}</div>
                  </div>
                  <div className="flex flex-col items-end text-right space-y-3 justify-self-end">
                    <div className="text-[10px] font-mono tracking-[0.3em] text-foreground-subtle uppercase font-bold">Tamil or tamil dub</div>
                    <div className={`text-xl font-black tracking-tight flex items-center gap-3 ${hasTamil ? 'text-[#5E6AD2]' : 'text-red-500/80'}`}>
                      {hasTamil ? <CheckCircle2 size={24} strokeWidth={3} /> : <XCircle size={24} strokeWidth={3} />}
                      {hasTamil ? 'Available' : 'Not Available'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Panels Section (Distribution & Audit Alert) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 w-full mb-10">

              {/* Left Column: Distribution Intelligence */}
              <div className="flex flex-col gap-6">
                <div className="text-[10px] font-mono font-black tracking-[0.3em] text-foreground-subtle uppercase mb-2">Distribution Intelligence</div>
                <div className="space-y-4">
                  {[
                    { label: 'OTT Launch', value: isReleasedOnOTT(selectedMedia.ottReleaseDate) ? (selectedMedia['watch/providers']?.results?.IN?.flatrate?.[0]?.provider_name?.toUpperCase() || 'AVAILABLE NOW') : 'DELAYED / PENDING', icon: Play, color: isReleasedOnOTT(selectedMedia.ottReleaseDate) ? 'text-[#5E6AD2]' : 'text-amber-500' },
                    { label: 'Key Milestone', value: selectedMedia.ottReleaseDate ? new Date(selectedMedia.ottReleaseDate).toLocaleDateString('en-GB').replace(/\//g, ' / ') : 'TBA_IDENTIFIED', icon: Calendar, color: 'text-amber-400' },
                    { label: 'Distribution Region', value: 'GLOBAL OTT', icon: Globe, color: 'text-foreground/70' }
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-center gap-5 p-6 rounded-3xl bg-white/[0.01] border border-white/[0.04] hover:bg-white/[0.03] transition-all group/row">
                      <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-center text-accent group-hover/row:border-accent/40 shadow-inner group-hover/row:text-white transition-all">
                        <item.icon size={20} strokeWidth={2} />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] font-mono tracking-[0.3em] text-foreground-subtle uppercase mb-1 font-bold">{item.label}</span>
                        <span className={`text-sm font-black tracking-tight ${item.color}`}>{item.value}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Alert Block & Language Matrix */}
              <div className="flex flex-col gap-10">



                <div className="flex flex-col gap-6">
                  <div className="text-[10px] font-mono font-black tracking-[0.3em] text-foreground-subtle uppercase mb-2">Supported Language</div>
                  <div className="flex flex-wrap gap-2">
                    {trueAudioLangs.length > 0 ? trueAudioLangs.map((langCode: string, i) => {
                      const activeTamil = langCode === 'ta' || langCode === 'tam';
                      return (
                        <div
                          key={langCode + i}
                          className={`flex items-center gap-4 px-6 py-3 rounded-2xl border transition-all ${activeTamil
                            ? 'bg-[#5E6AD2]/10 border-[#5E6AD2]/40'
                            : 'bg-white/[0.02] border-white/[0.08] hover:bg-white/[0.05]'
                            }`}
                        >
                          <span className={`text-xs font-mono font-black ${activeTamil ? 'text-[#5E6AD2]' : 'text-foreground-muted'}`}>
                            {langCode.toUpperCase()}
                          </span>
                          <span className="text-sm font-bold text-foreground-muted/80">{getLangName(langCode)}</span>
                        </div>
                      )
                    }) : (
                      <div className="text-[10px] font-mono tracking-widest text-foreground-muted p-4 border border-white/5 rounded-2xl uppercase">
                        Audio track isolation pending...
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 5. Footer Analytics Disclaimer 
            <div className="mt-24 p-10 rounded-[40px] bg-white/[0.01] border border-white/[0.04] flex flex-col items-center gap-8 text-center">
              <Info size={32} className="text-white/10" />
              <p className="text-[11px] leading-relaxed font-mono uppercase tracking-[0.3em] text-foreground-muted/30 max-w-3xl">
                Linguistic matrix consolidation represents studio-localized technical metadata. Platform availability may vary by regional distribution agreement.
              </p>

              <div className="w-full flex items-center justify-between border-t border-white/[0.04] pt-10 mt-10">
                <div className="flex items-center gap-2 opacity-50">
                  <span className="text-sm font-black tracking-tighter uppercase font-mono">CineSearch Alpha Audit</span>
                </div>
                <p className="text-[10px] text-foreground-subtle font-mono tracking-[0.5em] opacity-10 uppercase">
                  © {new Date().getFullYear()} — SYSTEM_INTEGRITY_VERIFIED
                </p>
              </div>
            </div> */}
          </div>
        )}

        {/* State E: Zero-Matches Feedback */}
        {!selectedMedia && !isDetailLoading && query.length >= 2 && searchResults.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center py-32 opacity-20 animate-fade-in text-center">
            <XCircle size={80} className="mb-8 text-red-500 stroke-[1px]" />
            <div className="text-2xl font-light tracking-tight">NULL_MATCHES_FOUND</div>
            <p className="mt-2 text-sm">Target sequence "{query}" returned no surgical data matches.</p>
          </div>
        )}

      </div>
    </div>
  );
};

export default LanguageChecker;
