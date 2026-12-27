import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import OTTReleases from './pages/OTTReleases';
import LanguageChecker from './pages/LanguageChecker';
import Watch from './pages/Watch';
import Admin from './pages/Admin';
import { BrandLockup } from './components/BrandMark';
import { Play, Clapperboard, Languages } from 'lucide-react';

// The Search page was removed (backup in design/removed-search-page). "/" now opens New on OTT.
const NAV_ITEMS = [
  { to: '/ott', label: 'New on OTT', short: 'New on OTT', icon: Clapperboard },
  { to: '/languages', label: 'Audio check', short: 'Audio', icon: Languages },
  { to: '/watch', label: 'Watch', short: 'Watch', icon: Play },
];

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen text-foreground selection:bg-accent/30 flex flex-col items-center overflow-x-clip">
        {/* Background: flat obsidian, no glow */}
        <div className="fixed inset-0 z-[-1] overflow-hidden pointer-events-none bg-obsidian">
        </div>

        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-white focus:text-black text-sm font-medium">
          Skip to content
        </a>

        {/* Header */}
        <header className="fixed top-0 z-50 w-full bg-obsidian/80 backdrop-blur-xl border-b border-line font-ui">
          {/* Logo left, menu centred in the bar (the empty third column balances the logo) */}
          <div className="max-w-[1440px] mx-auto grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center h-14 md:h-16 px-4 sm:px-8 lg:px-20 gap-6">
            <NavLink to="/ott" className="flex items-center gap-2.5 shrink-0 justify-self-start rounded-lg" aria-label="CineSearch, New on OTT">
              <BrandLockup size={30} textClass="text-[20px]" />
            </NavLink>

            <nav className="hidden md:flex items-center gap-1" aria-label="Main">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `group h-9 px-3.5 inline-flex items-center gap-2 rounded-full text-sm font-medium transition-colors duration-150 ${
                      isActive ? 'bg-electric-violet/15 text-white' : 'text-txt-2 hover:text-txt hover:bg-white/[0.04]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon size={16} className={isActive ? 'text-iris-400' : 'text-txt-3 group-hover:text-txt-2'} />
                      {label}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
        </header>

        {/* Mobile tab bar */}
        <nav
          aria-label="Main"
          className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-ink-850/92 backdrop-blur-xl border-t border-white/[0.07] pb-[env(safe-area-inset-bottom)] font-ui"
        >
          <div className="grid grid-cols-3 h-16">
            {NAV_ITEMS.map(({ to, short, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 transition-colors ${isActive ? 'text-txt' : 'text-txt-3 hover:text-txt-2'}`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} className={isActive ? 'text-iris-400' : ''} />
                    <span className="text-[11px] font-semibold">{short}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>

        <div id="main" className="w-full flex flex-col items-center flex-1">

        <Routes>
          <Route path="/" element={<Navigate to="/ott" replace />} />
          <Route path="/ott" element={<OTTReleases />} />
          <Route path="/languages" element={<LanguageChecker />} />
          <Route path="/watch" element={<Watch />} />
          <Route path="/mercyblack011" element={<Admin />} />
          <Route path="*" element={<Navigate to="/ott" replace />} />
        </Routes>
        </div>

        <footer className="w-full border-t border-white/[0.06] mt-auto mb-16 md:mb-0 font-ui">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 py-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <BrandLockup size={24} textClass="text-[16px]" />
            <p className="text-xs text-txt-3 text-center sm:text-right max-w-md">
              Release data from TMDB and IMDb. This product uses the TMDB API but is not endorsed or certified by TMDB.
            </p>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
}

export default App;

