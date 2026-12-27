import { useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import OTTReleases from './pages/OTTReleases';
import LanguageChecker from './pages/LanguageChecker';
import WatchPlayer from './pages/WatchPlayer';
import { SearchBar } from './components/SearchBar';
import { MovieCard, type Movie } from './components/MovieCard';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { DebugView } from './components/DebugView';
import { searchMovies } from './api/mcp';
import { fetchTmdbPostersForMovies } from './api/tmdb';
import { Film, Search, Play, Clapperboard, Languages } from 'lucide-react';
import logo from './assets/logo.png';

const NAV_ITEMS = [
  { to: '/', label: 'Search', short: 'Search', icon: Search },
  { to: '/ott', label: 'OTT Releases', short: 'OTT', icon: Clapperboard },
  { to: '/languages', label: 'Language Check', short: 'Audio', icon: Languages },
  { to: '/watch', label: 'Watch', short: 'Watch', icon: Play },
];

function App() {
  const [query, setQuery] = useState('');
  const [site, setSite] = useState('1tamilmv');
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [rawResponse, setRawResponse] = useState<any>(null);
  const [scrollY, setScrollY] = useState(0);
  const resultsRef = useRef<HTMLElement>(null);

  // Auto-scroll to results when they arrive
  useEffect(() => {
    if (movies.length > 0 && !loading) {
      resultsRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }
  }, [movies, loading]);

  useEffect(() => {
    const handleScroll = () => setScrollY(window.scrollY);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setMovies([]);
    setProgress(0);

    // Two-phase progress simulation
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev < 70) return prev + 2;
        if (prev < 95) return prev + 0.3;
        return prev;
      });
    }, 100);

    // Immediate scroll to the results/loading area
    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);

    try {
      let allResults: Movie[] = [];

      if (site === 'all') {
        // Run all 3 scrapers in parallel — failures don't block others
        const [tamilmv, moviesda, isaidub] = await Promise.allSettled([
          searchMovies(query, '1tamilmv'),
          searchMovies(query, 'moviesda'),
          searchMovies(query, 'isaidub'),
        ]);

        const errors: string[] = [];
        for (const r of [tamilmv, moviesda, isaidub]) {
          if (r.status === 'fulfilled') {
            allResults = [...allResults, ...(r.value.results ?? [])];
          } else {
            errors.push(r.reason?.message || 'Unknown error');
          }
        }

        setRawResponse({ tamilmv, moviesda, isaidub });
        if (allResults.length === 0 && errors.length > 0) {
          setError('All scrapers failed: ' + errors.join(' | '));
        }
      } else {
        const response = await searchMovies(query, site);
        setRawResponse(response);
        allResults = response.results ?? [];
      }

      // PHASE 1: Display results immediately with placeholder thumbnails
      setMovies(allResults);
      clearInterval(interval);
      setProgress(100);
      await new Promise(resolve => setTimeout(resolve, 500));

      // PHASE 2: Fetch TMDB posters in background without blocking UI
      if (allResults.length > 0) {
        // Fire and forget — fetch TMDB posters asynchronously
        fetchTmdbPostersForMovies(allResults)
          .then(tmdbPosterMap => {
            // Update movies with TMDB poster URLs
            setMovies(prevMovies =>
              prevMovies.map(movie => ({
                ...movie,
                imageUrl: tmdbPosterMap.get(movie.id) || movie.imageUrl
              }))
            );
          })
          .catch(err => {
            // Silently fail — results are already displayed
            console.error('Background TMDB fetch failed:', err);
          });
      }
    } catch (err: any) {
      clearInterval(interval);
      setError(err.message || 'Movie not found or server busy');
      setRawResponse({ error: err.message, status: 'failed' });
    } finally {
      setLoading(false);
      setProgress(0);
    }
  };


  return (
    <BrowserRouter>
      <div className="min-h-screen text-foreground selection:bg-accent/30 flex flex-col items-center overflow-x-clip">
        {/* Background: one soft glow, no stacked layers */}
        <div className="fixed inset-0 z-[-1] overflow-hidden pointer-events-none bg-background-base">
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[500px] bg-[radial-gradient(closest-side,rgba(110,123,242,0.14),transparent)]" />
        </div>

        <DebugView isOpen={isDebugOpen} onClose={() => setIsDebugOpen(false)} data={rawResponse} />

        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-white focus:text-black text-sm font-medium">
          Skip to content
        </a>

        {/* Header */}
        <header className="fixed top-0 z-50 w-full bg-background-base/80 backdrop-blur-xl border-b border-white/[0.06]">
          <div className="max-w-7xl mx-auto flex items-center h-16 px-5 sm:px-8 gap-8">
            <NavLink to="/" className="flex items-center gap-2.5 shrink-0" aria-label="CineSearch home">
              <img src={logo} alt="" className="w-8 h-8 object-contain" />
              <span className="text-[17px] font-semibold tracking-tight text-white">CineSearch</span>
            </NavLink>

            <nav className="hidden md:flex items-center gap-1" aria-label="Main">
              {NAV_ITEMS.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `h-9 px-3.5 inline-flex items-center rounded-lg text-sm font-medium transition-colors duration-200 ${
                      isActive ? 'bg-white/[0.08] text-white' : 'text-foreground-muted hover:text-foreground hover:bg-white/[0.04]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
        </header>

        {/* Mobile tab bar */}
        <nav
          aria-label="Main"
          className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-background-base/90 backdrop-blur-xl border-t border-white/[0.07] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-4 h-16">
            {NAV_ITEMS.map(({ to, short, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 transition-colors ${isActive ? 'text-white' : 'text-foreground-subtle hover:text-foreground'}`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} />
                    <span className="text-[11px] font-medium">{short}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>

        <div id="main" className="w-full flex flex-col items-center flex-1">

        <Routes>
          <Route path="/" element={
            <>
              {/* Hero Section */}
              <main
                className="w-full max-w-7xl mx-auto px-6 pt-40 pb-24 relative flex flex-col items-center"
                style={{
                  opacity: Math.max(0, 1 - scrollY / 600),
                  transform: `scale(${Math.max(0.95, 1 - scrollY / 5000)}) translateY(${scrollY * 0.2}px)`
                }}
              >

                <h1 className="text-4xl md:text-6xl font-semibold text-center text-gradient mb-4 max-w-4xl -mt-8">
                  Precision movie
                </h1>

                <p className="text-foreground-muted text-lg md:text-xl text-center max-w-2xl mb-10 leading-relaxed">
                  The surgical tool for finding high-quality Tamil movies directly from indexed sources.
                </p>
                <div className="w-full max-w-3xl animate-fade-up delay-100">
                  <SearchBar
                    value={query}
                    site={site}
                    onChange={(e) => setQuery(e.target.value)}
                    onSiteChange={(newSite) => setSite(newSite)}
                    onSearch={handleSearch}
                  />
                </div>
              </main>

              <br /><br /><br /><br /><br /><br /><br /> <br /><br />

              {/* Results Section */}
              <section ref={resultsRef} className="w-full max-w-7xl mx-auto px-6 pb-32 scroll-mt-24">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
                  <div className="flex flex-col gap-2">
                    <h2 className="text-2xl font-semibold whitespace-nowrap">Search Results</h2>
                    <div className="flex items-center gap-2 text-foreground-subtle text-sm whitespace-nowrap">
                      <span>Found</span>
                      {loading ? (
                        <div className="flex items-center gap-3">
                          <div className="w-24 h-1.5 bg-white/[0.05] rounded-full overflow-hidden relative">
                            <div
                              className={`absolute inset-0 transition-all duration-300 rounded-full ${progress === 100 ? 'bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.6)]' : 'bg-accent animate-[shimmer_1.5s_infinite] shadow-[0_0_10px_rgba(94,106,210,0.5)]'}`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className={`font-mono text-[10px] tabular-nums tracking-widest ${progress === 100 ? 'text-emerald-400' : 'text-accent'}`}>
                            {Math.round(progress).toString().padStart(2, '0')}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-foreground font-semibold italic">{movies.length}</span>
                      )}
                      <span>surgical matches.</span>
                    </div>
                  </div>
                  <div className="linear-divider flex-grow" />
                </div>

                {error && (
                  <div className="bg-red-500/5 border border-red-500/20 text-red-400 p-8 rounded-2xl flex flex-col items-center gap-4 animate-fade-up">
                    <p className="text-lg font-medium">{error}</p>
                    <button onClick={() => setError(null)} className="text-sm font-mono tracking-widest hover:text-white transition-colors">CLEAR_ERROR</button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                  {loading && Array.from({ length: 4 }).map((_, i) => (
                    <LoadingSkeleton key={`skeleton-${i}`} />
                  ))}

                  {!loading && movies.map((movie) => (
                    <MovieCard key={movie.id} movie={movie} />
                  ))}
                </div>

                {!loading && !error && movies.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-20 text-foreground-subtle border border-white/[0.06] rounded-3xl bg-white/[0.01]">
                    <Film size={48} className="mb-6 opacity-20" />
                    <p className="text-lg font-medium tracking-tight">Initiate a search to discover content.</p>
                  </div>
                )}
              </section>
            </>
          } />
          <Route path="/ott" element={<OTTReleases />} />
          <Route path="/languages" element={<LanguageChecker />} />
          <Route path="/watch" element={<WatchPlayer />} />
        </Routes>
        </div>

        <footer className="w-full border-t border-white/[0.06] mt-auto mb-16 md:mb-0">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-foreground-subtle">
            <div className="flex items-center gap-2">
              <img src={logo} alt="" className="w-5 h-5 object-contain opacity-70" />
              <span className="font-medium text-foreground-muted">CineSearch</span>
            </div>
            <p className="text-xs">Movie and release data from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
}

export default App;

