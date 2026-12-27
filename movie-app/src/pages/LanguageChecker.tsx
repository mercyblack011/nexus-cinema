import { useEffect, useRef, useState } from 'react';
import { Search, X, ChevronRight, ChevronLeft, AlertCircle } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { fetchOttReleases, type OttItem } from '../api/ott';
import { tmdb, buildReport, yearOf, langName, isTamil, type SearchHit, type Report } from '../api/audio';
import { Thumb, ReportCard } from '../components/AudioReport';

// "Audio check" page, styled to design/CineSearch-UI-Kit.pdf (Audio check, sections 08 and 14).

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
