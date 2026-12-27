// Builds the CineSearch UI kit: design/ui-kit.html, then design/CineSearch-UI-Kit.pdf
// Needs ott-server running on :3100 (real titles and posters) and Edge installed.
//   node design/build-kit.mjs
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(here, '../mcp-server/node_modules/playwright'));

const api = await (await fetch('http://localhost:3100/api/ott/releases')).json();
const IMG = 'https://image.tmdb.org/t/p/';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const age = d => Math.round((Date.parse(today) - Date.parse(d)) / 864e5);
const tamil = api.items.filter(i => i.tamil).sort((a, b) => b.ottDate.localeCompare(a.ottDate));
const score = i => (i.imdbRating && i.imdbVotes >= 100 ? i.imdbRating : -1);
const hero = tamil.filter(i => i.type === 'movie' && i.backdropPath && age(i.ottDate) <= 30)
  .sort((a, b) => score(b) - score(a)).slice(0, 3);
const heroKeys = new Set(hero.map(h => h.key));
const rest = tamil.filter(i => !heroKeys.has(i.key) && i.posterPath);
const thisWeek = rest.filter(i => age(i.ottDate) <= 6);
const lastWeek = rest.filter(i => age(i.ottDate) > 6 && age(i.ottDate) <= 13);
const find = q => api.items.find(i => i.title.toLowerCase().includes(q.toLowerCase()));
const aakasamlo = find('Aakasamlo') ?? hero[2];

// ---------- tokens ----------
const PLATFORM = {
  netflix: ['Netflix', '#E50914'], prime: ['Prime Video', '#00A8E1'], jiohotstar: ['JioHotstar', '#1F6FEB'],
  sunnxt: ['Sun NXT', '#F59E0B'], zee5: ['ZEE5', '#8B5CF6'], sonyliv: ['Sony LIV', '#E11D48'], aha: ['aha', '#F97316'],
};
const C = {
  ink950: '#07070A', ink900: '#0C0C10', ink850: '#121217', ink800: '#18181F', ink700: '#212129', ink600: '#2C2C36',
  text: '#F5F5F7', text2: '#B4B4BE', text3: '#8C8C98', text4: '#5C5C68',
  iris300: '#B9BCFF', iris400: '#9599FF', iris500: '#7479F6', iris600: '#5A5EDB', iris700: '#4448B8',
  tamil: '#2DD4BF', imdb: '#F5C518', success: '#3DD68C', warning: '#F5A524', danger: '#F2555A',
};
function lum(hex) {
  const c = hex.slice(1).match(/../g).map(h => parseInt(h, 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return ((x + 0.05) / (y + 0.05)).toFixed(1); };

// ---------- icons (lucide, 24 grid) ----------
const P = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/>',
  audio: '<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>',
  film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
  tv: '<rect width="20" height="15" x="2" y="7" rx="2"/><polyline points="17 2 12 7 7 2"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  clapper: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  lang: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  wifi: '<path d="M12 20h.01"/><path d="M8.5 16.43a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 20 0"/><path d="M5 12.86a10 10 0 0 1 14 0"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
};
const ic = (n, s = 18, sw = 2) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

// ---------- product components (the proposed design) ----------
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const dayLabel = d => { const a = age(d); if (a === 0) return 'Today'; if (a === 1) return 'Yesterday'; if (a < 7) return new Date(d).toLocaleDateString('en-IN', { weekday: 'long' }); return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
const platChip = id => { const p = PLATFORM[id]; return p ? `<span class="c-plat"><i style="background:${p[1]}"></i>${p[0]}</span>` : ''; };
const imdb = (i, big) => (i.imdbRating ? `<span class="c-imdb${big ? ' big' : ''}"><b>IMDb</b>${i.imdbRating.toFixed(1)}</span>` : '');
const metaLine = (i, showTamil = true) => [
  showTamil && i.tamil === 'dub' ? '<span class="t-dub">Tamil dub</span>' : '',
  i.seasonLabel ? esc(i.seasonLabel) : '',
  dayLabel(i.ottDate),
].filter(Boolean).join('<span class="dot">·</span>');
const card = (i, extra = '') => `
  <article class="c-card ${extra}">
    <div class="c-poster"><img src="${IMG}w342${i.posterPath}" alt="">
      <div class="c-poster-top">${platChip(i.platforms[0])}</div>
      <div class="c-poster-bot">${imdb(i)}</div>
    </div>
    <h4 class="c-card-title">${esc(i.title)}</h4>
    <p class="c-card-meta">${metaLine(i)}</p>
  </article>`;
const logo = (s = 28) => `<span class="c-logo"><span class="c-mark" style="width:${s}px;height:${s}px">${ic('play', s * 0.46)}</span><span class="c-word">CineSearch</span></span>`;
const header = active => `
  <header class="c-header">
    ${logo()}
    <nav class="c-nav">
      ${[['New on OTT', 'clapper'], ['Discover', 'compass'], ['Audio check', 'lang']].map(([n, i]) => `<a class="${n === active ? 'on' : ''}">${ic(i, 16)}${n}</a>`).join('')}
    </nav>
    <div class="c-header-right"><button class="c-iconbtn sm" aria-label="Search">${ic('search', 16)}</button></div>
  </header>`;
const heroBlock = (compact) => {
  const h = hero[0];
  return `
  <section class="c-hero ${compact ? 'compact' : ''}">
    <img class="c-hero-bg" src="${IMG}w1280${h.backdropPath}" alt="">
    <div class="c-hero-shade"></div>
    <div class="c-hero-inner">
      <div class="c-hero-copy">
        <p class="c-eyebrow"><span class="bar"></span>Kollywood · ${PLATFORM[h.platforms[0]]?.[0] ?? ''}</p>
        <h2 class="c-hero-title">${esc(h.title)}</h2>
        <div class="c-hero-meta">${imdb(h, true)}<span class="muted">${(h.imdbVotes / 1000).toFixed(1)}K votes</span><span class="sep"></span><span>${ic('calendar', 14)} On OTT ${new Date(h.ottDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span></div>
        <p class="c-hero-text">${esc(h.overview).slice(0, 170)}…</p>
        <div class="c-row">${btn('Watch on ' + (PLATFORM[h.platforms[0]]?.[0] ?? ''), 'primary lg', 'play')}${btn('Details', 'secondary lg')}</div>
      </div>
      <div class="c-hero-side">
        <div class="c-hero-cards">${hero.map((x, n) => `
          <div class="c-hcard ${n === 0 ? 'on' : ''}"><img src="${IMG}w342${x.posterPath}" alt=""><span class="num">0${n + 1}</span>
            <div class="cap"><small>${x.language === 'ta' ? 'Kollywood' : x.language === 'te' ? 'Tollywood' : 'Film'}</small><b>${esc(x.title)}</b></div></div>`).join('')}
        </div>
        <div class="c-hero-ctrl"><button class="c-iconbtn" aria-label="Previous">${ic('left')}</button><button class="c-iconbtn" aria-label="Next">${ic('right')}</button>
          <div class="c-progress"><i style="width:38%"></i></div><span class="c-slide">01<small>/03</small></span></div>
      </div>
    </div>
  </section>`;
};
const btn = (label, cls = 'primary', icon, iconRight) => `<button class="c-btn ${cls}">${icon ? ic(icon, cls.includes('sm') ? 15 : 17) : ''}${label}${iconRight ? ic(iconRight, 16) : ''}</button>`;
const seg = (items, on = 0, cls = '') => `<div class="c-seg ${cls}">${items.map((t, n) => `<button class="${n === on ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const input = (ph, cls = '', value = '') => `<label class="c-input ${cls}">${ic('search', 17)}<span class="${value ? 'val' : 'ph'}">${value || ph}</span>${value ? `<span class="c-clear">${ic('x', 14)}</span>` : ''}</label>`;
const toolbar = () => `
  <div class="c-toolbar">
    ${seg(['Tamil <em>104</em>', 'All languages <em>266</em>'])}
    ${seg(['All', 'Movies', 'Series'])}
    <div class="grow"></div>
    ${input('Find a title', 'w280')}
  </div>`;
const sectionHead = (t, n, range) => `<div class="c-section-head"><h3>${t}<span>${n}</span></h3><p>${range}</p></div>`;
const tamilBadge = s => (s === 'original' ? '<span class="c-tag tamil solid">Tamil</span>' : s === 'dub' ? `<span class="c-tag tamil">${ic('audio', 12)}Tamil dub</span>` : '<span class="c-tag warn">Tamil likely</span>');

// ---------- doc chrome ----------
let pageNo = 0;
const pages = [];
function page(section, title, intro, body, cls = '') {
  pageNo += 1;
  pages.push(`
  <section class="k-page ${cls}">
    <div class="k-top"><span class="k-sec">${section}</span><span class="k-brand">CineSearch UI Kit · v1.0 · Dec 2026</span></div>
    ${title ? `<h1 class="k-title">${title}</h1>` : ''}
    ${intro ? `<p class="k-intro">${intro}</p>` : ''}
    <div class="k-body">${body}</div>
    <div class="k-foot"><span>For review: proposed redesign, not yet built</span><span>${String(pageNo).padStart(2, '0')}</span></div>
  </section>`);
}
const note = (h, t) => `<div class="k-note"><h5>${h}</h5><p>${t}</p></div>`;
const rule = (good, bad) => `<div class="k-rules"><div class="do"><h6>${ic('check', 14)} Do</h6>${good.map(g => `<p>${g}</p>`).join('')}</div><div class="dont"><h6>${ic('x', 14)} Don't</h6>${bad.map(g => `<p>${g}</p>`).join('')}</div></div>`;
const spec = rows => `<table class="k-table">${rows.map((r, n) => `<tr>${r.map(c => (n === 0 ? `<th>${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('')}</table>`;
const screen = (html, w, zoom, cls = '') => `<div class="k-screen ${cls}" style="width:${w * zoom}px"><div class="k-screen-in" style="width:${w}px;zoom:${zoom}">${html}</div></div>`;
const phone = (html, zoom = 0.62, h = 844) => `<div class="k-phone" style="width:${390 * zoom + 16}px"><div class="k-phone-in" style="width:390px;height:${h}px;zoom:${zoom}">${html}</div></div>`;

// ================= PAGES =================

// 01 cover
pageNo += 1;
pages.push(`
<section class="k-page k-cover">
  <img class="k-cover-bg" src="${IMG}w1280${hero[0].backdropPath}" alt="">
  <div class="k-cover-shade"></div>
  <div class="k-cover-in">
    ${logo(44)}
    <h1>UI Kit &amp;<br>Design Guidelines</h1>
    <p>Colour, type, components, motion and every page of the CineSearch redesign, in one reference.<br>For review before we build it.</p>
    <div class="k-cover-meta"><span>Version 1.0</span><span>26 December 2026</span><span>Web · Desktop &amp; mobile</span></div>
  </div>
</section>`);

// 02 contents
page('00 · Overview', 'What\'s inside', 'The kit runs from foundations to finished pages. Every component and screen here is drawn in real HTML and CSS with live titles from the OTT server, so what you review is what we will build.', `
  <div class="k-toc">
    ${[
      ['01', 'Review of the current UI', 'What is not working today and why'],
      ['02', 'Design principles', 'Four rules every decision is checked against'],
      ['03', 'Colour', 'Surfaces, text, accent, semantic and platform colours'],
      ['04', 'Typography', 'Typefaces, type scale, Tamil script, numbers'],
      ['05', 'Layout', 'Spacing, grid, breakpoints, radius, elevation'],
      ['06', 'Iconography & tags', 'Icon rules, platform chips, rating and language tags'],
      ['07', 'Buttons', 'Variants, sizes, every state'],
      ['08', 'Inputs & controls', 'Search, segmented control, select, toggle'],
      ['09', 'Cards', 'Poster card anatomy, states, hero cards'],
      ['10', 'Navigation', 'Header, mobile tab bar, footer'],
      ['11', 'Feedback states', 'Loading, empty, error, toast'],
      ['12', 'Motion', 'Durations, easing, choreography, per-component specs'],
      ['13', 'Page structures', 'Templates and how pages are assembled'],
      ['14', 'Pages & mobile', 'Every page on desktop and phone, plus responsive rules'],
      ['15', 'Accessibility & voice', 'Contrast, keyboard, copy rules'],
      ['16', 'Handoff', 'Tokens as code and the build order'],
    ].map(([n, t, d]) => `<div class="k-toc-row"><span class="n">${n}</span><span class="t">${t}</span><span class="d">${d}</span></div>`).join('')}
  </div>`);

// 03 review of current
page('01 · Review', 'Why the current pages feel unfinished', 'The pieces work, but they don\'t add up to one product. These are the problems this kit fixes, ranked by how much they hurt the experience.', `
  <div class="k-review">
    <div class="k-shots">
      <figure><img src="screens/ott-y800.png"><figcaption>New on OTT today</figcaption></figure>
      <figure><img src="screens/full-search.png"><figcaption>Search today</figcaption></figure>
      <figure><img src="screens/full-lang.png"><figcaption>Language Check today</figcaption></figure>
    </div>
    <ol class="k-issues">
      <li><b>Every card shouts.</b> Four badges per poster (platform, SERIES, Tamil dub, IMDb) in four saturated colours. The eye has nowhere to rest, and 104 cards of it reads as noise.</li>
      <li><b>Posters arrive as empty grey slabs.</b> No skeleton or blur, so the page looks broken for the first seconds on a slow connection.</li>
      <li><b>No type hierarchy.</b> One typeface at similar weights everywhere; section titles, card titles and meta text blur together.</li>
      <li><b>Three different page styles.</b> Search, Language Check and Watch share a centred "big title + search bar + empty void" layout, unlike OTT. It feels like three separate apps.</li>
      <li><b>Copy that doesn't say anything.</b> "Precision movie", "surgical matches", "INITIATE_AUDIT_SEQUENCE". Users need to know what the page does in one glance.</li>
      <li><b>A long, flat scroll.</b> 8,600 px of identical rows with weak section headers and no date ranges, so it's easy to lose your place.</li>
      <li><b>Generic accent and no brand mark.</b> The indigo button and magnifier icon could belong to any template.</li>
    </ol>
  </div>`);

// 04 principles
page('02 · Principles', 'Design principles', 'When two options both look fine, these decide.', `
  <div class="k-principles">
    ${[
      ['Posters are the interface', 'Key art does the selling. Chrome stays quiet, neutral and dark so colour comes from the films, not the UI. One accent, used only for "you are here" and focus.'],
      ['One glance, one answer', 'Every card answers three questions without a click: what is it, where is it streaming, is it in Tamil. Anything beyond that lives in the detail sheet.'],
      ['Complete, never hidden', 'Every release the server returns is a visible card. No horizontal carousels hiding titles, no "featured only" items. The hero only ever repeats the top 3, and they are removed from the grid below.'],
      ['Official paths only', 'Watch and Download always open the official platform (Netflix, Prime Video, JioHotstar…). The design has no slot for third-party players or download sources.'],
    ].map(([t, d], n) => `<div class="k-principle"><span>0${n + 1}</span><h3>${t}</h3><p>${d}</p></div>`).join('')}
  </div>`);

// 05 colour core
const swatch = (name, hex, token, on = C.ink900, dark) => `
  <div class="k-sw"><div class="chip" style="background:${hex};${dark ? 'color:#0C0C10' : ''}"><span>${hex}</span></div>
  <b>${name}</b><code>${token}</code>${on ? `<small>${ratio(hex, on)}:1 on base</small>` : ''}</div>`;
page('03 · Colour', 'Colour: core palette', 'A neutral "ink" scale with a faint cool tint carries 95% of the screen. The Iris accent is reserved for the current selection, focus and progress, never decoration.', `
  <h4 class="k-h">Ink: surfaces</h4>
  <div class="k-sws">
    ${swatch('Ink 950 · Page edge', C.ink950, '--ink-950', null)}${swatch('Ink 900 · Base', C.ink900, '--ink-900', null)}${swatch('Ink 850 · Raised', C.ink850, '--ink-850', null)}
    ${swatch('Ink 800 · Panel', C.ink800, '--ink-800', null)}${swatch('Ink 700 · Control', C.ink700, '--ink-700', null)}${swatch('Ink 600 · Hover', C.ink600, '--ink-600', null)}
  </div>
  <h4 class="k-h">Text</h4>
  <div class="k-sws">
    ${swatch('Primary', C.text, '--text-1', C.ink900, true)}${swatch('Secondary', C.text2, '--text-2', C.ink900, true)}${swatch('Tertiary', C.text3, '--text-3')}${swatch('Disabled', C.text4, '--text-4')}
    <div class="k-sw"><div class="chip" style="background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)"><span>8% white</span></div><b>Line</b><code>--line</code><small>Borders, dividers</small></div>
    <div class="k-sw"><div class="chip" style="background:rgba(255,255,255,.14)"><span>14% white</span></div><b>Line strong</b><code>--line-strong</code><small>Hover borders</small></div>
  </div>
  <h4 class="k-h">Iris: accent</h4>
  <div class="k-sws">
    ${swatch('Iris 300', C.iris300, '--iris-300', C.ink900, true)}${swatch('Iris 400 · Focus ring', C.iris400, '--iris-400', C.ink900, true)}${swatch('Iris 500 · Active text', C.iris500, '--iris-500')}
    ${swatch('Iris 600 · Fill', C.iris600, '--iris-600', null)}${swatch('Iris 700 · Pressed', C.iris700, '--iris-700', null)}
    <div class="k-sw"><div class="chip" style="background:radial-gradient(60% 80% at 50% 0%, rgba(116,121,246,.45), transparent 70%), ${C.ink900}"><span>Glow</span></div><b>Iris glow</b><code>--iris-glow</code><small>Page-top light only</small></div>
  </div>`);

// 06 colour semantic + platforms + ratio
page('03 · Colour', 'Colour: meaning, platforms and balance', 'Semantic colours carry status. Platform colours belong to the platforms and appear only as a small dot, so seven brands can sit side by side without fighting.', `
  <div class="k-cols2">
    <div>
      <h4 class="k-h">Semantic</h4>
      <div class="k-sws four">
        ${swatch('Tamil', C.tamil, '--tamil', C.ink900, true)}${swatch('IMDb', C.imdb, '--imdb', C.ink900, true)}${swatch('Success', C.success, '--success', C.ink900, true)}
        ${swatch('Warning', C.warning, '--warning', C.ink900, true)}${swatch('Danger', C.danger, '--danger')}${swatch('Info (Iris 400)', C.iris400, '--iris-400', C.ink900, true)}
      </div>
      ${note('Tamil teal is a feature colour', 'Tamil availability is the core promise of the product, so it gets its own colour: solid teal = Tamil original, outlined teal = Tamil dub, amber = "Tamil likely" (unconfirmed).')}
    </div>
    <div>
      <h4 class="k-h">Platforms: dot only</h4>
      <div class="k-plats">${Object.entries(PLATFORM).map(([id, [n, c]]) => `<div class="k-plat"><span class="c-plat"><i style="background:${c}"></i>${n}</span><code>${c}</code></div>`).join('')}</div>
      <h4 class="k-h" style="margin-top:28px">Colour balance on any screen</h4>
      <div class="k-balance"><i style="flex:70;background:${C.ink900}">Ink 70%</i><i style="flex:18;background:${C.ink700}">Panels 18%</i><i style="flex:8;background:${C.text2};color:#0C0C10">Text 8%</i><i style="flex:3;background:${C.iris600}">3%</i><i style="flex:1;background:${C.tamil}"></i></div>
      <p class="k-small">Key art supplies the colour. If a screen without posters looks colourful, something is wrong.</p>
    </div>
  </div>
  ${rule(['Use Iris for one thing per area: the selected tab, the focused field, the progress bar.', 'Show a platform as a 6 px brand dot plus its name in neutral text.', 'Check every text colour against its real background (ratios above are on Ink 900).'],
    ['Fill buttons or badges with platform brand colours: a grid of red, blue and purple pills is what made the old page noisy.', 'Use teal for anything other than Tamil availability.', 'Put Tertiary text on images: use Primary with a shade behind it.'])}`);

// 07 typography
const tscale = [
  ['Display XL', 'disp', 64, 64, 700, '-0.03em', 'Hero titles'],
  ['Display L', 'disp', 48, 52, 700, '-0.025em', 'Page titles (desktop)'],
  ['Heading 1', 'disp', 36, 40, 650, '-0.02em', 'Page titles (mobile)'],
  ['Heading 2', 'disp', 26, 32, 650, '-0.015em', 'Section titles'],
  ['Heading 3', 'ui', 20, 28, 600, '-0.01em', 'Sheet & card group titles'],
  ['Body L', 'ui', 17, 26, 400, '0', 'Hero & detail overview'],
  ['Body', 'ui', 15, 24, 400, '0', 'Default text'],
  ['Label', 'ui', 14, 20, 600, '0', 'Buttons, card titles, tabs'],
  ['Small', 'ui', 13, 18, 400, '0', 'Card meta, helper text'],
  ['Eyebrow', 'ui', 12, 16, 600, '0.08em', 'UPPERCASE kickers'],
  ['Micro', 'ui', 11, 14, 600, '0.01em', 'Tags & chips only'],
];
page('04 · Typography', 'Typography', 'Two typefaces with clear jobs. <b>Bricolage Grotesque</b> gives titles a cinematic, poster-like voice. <b>Inter</b> handles everything you read or tap. <b>Noto Sans Tamil</b> takes over automatically for Tamil script.', `
  <div class="k-type-top">
    <div class="k-face disp"><span>Aa</span><div><b>Bricolage Grotesque</b><p>Display & headings · 600–800 · optical size on</p><p class="sample disp">Signal at 11:30</p></div></div>
    <div class="k-face"><span style="font-family:Inter">Aa</span><div><b>Inter</b><p>UI & body · 400 / 500 / 600 · tabular numbers</p><p class="sample">Now streaming on Netflix · 9.5</p></div></div>
    <div class="k-face"><span style="font-family:'Noto Sans Tamil'">அ</span><div><b>Noto Sans Tamil</b><p>Tamil script fallback · 400 / 600</p><p class="sample" style="font-family:'Noto Sans Tamil'">தமிழ் டப் · இந்த வாரம்</p></div></div>
  </div>
  <div class="k-scale">
    ${tscale.map(([n, f, s, lh, w, ls, use]) => `<div class="k-scale-row"><span class="n">${n}</span><span class="spec">${s}/${lh} · ${w} · ${ls}</span><span class="ex ${f}" style="font-size:${Math.min(s, 48)}px;line-height:${Math.min(lh, 52)}px;font-weight:${w};letter-spacing:${ls};${n === 'Eyebrow' ? 'text-transform:uppercase;' : ''}">${n === 'Eyebrow' ? 'India · last 60 days' : s >= 26 ? 'New on OTT' : 'Tamil dub · S1 E10 · Yesterday'}</span><span class="use">${use}</span></div>`).join('')}
  </div>`);

// 08 typography rules
page('04 · Typography', 'Typography in use', 'How the scale is applied on real components, and the small rules that make it look finished.', `
  <div class="k-cols2">
    <div class="k-type-demo">
      <p class="c-eyebrow"><span class="bar"></span>India · last 60 days</p>
      <h2 class="t-dl">New on OTT</h2>
      <p class="t-body2">Tamil films, series and Tamil dubs across seven platforms.</p>
      <div class="k-type-sep"></div>
      ${sectionHead('This week', thisWeek.length, '20 – 26 Dec')}
      <div class="k-type-cards">${thisWeek.slice(0, 3).map(i => card(i)).join('')}</div>
    </div>
    <div>
      ${spec([
        ['Rule', 'Value'],
        ['Max line length', '64 characters for body text (≈ 560 px at Body)'],
        ['Card titles', 'Label 14/20, 2 lines max, then ellipsis'],
        ['Numbers', '<span class="tab">font-variant-numeric: tabular-nums</span> on counts, ratings, dates'],
        ['Hero title', 'Display XL, sentence case (no ALL CAPS), max 2 lines, <span class="tab">text-wrap: balance</span>'],
        ['Uppercase', 'Only the Eyebrow style, with +0.08em tracking'],
        ['Weights in one view', 'Never more than three (400, 600, 700)'],
        ['Tamil script', '<span class="tab">lang="ta"</span> on Tamil titles; line height +2 px'],
        ['Truncation', 'Titles get ellipsis; overviews get 3-line clamp + "More" in the sheet'],
      ])}
      ${rule(['Let size and weight make the hierarchy; keep colour for meaning.', 'Use Secondary (text-2) for overviews, Tertiary (text-3) for meta.'], ['Gradient text, letter-spaced ALL CAPS paragraphs, or "code" styling like INITIATE_AUDIT_SEQUENCE.', 'Mix Bricolage into buttons, tags or body copy.'])}
    </div>
  </div>`);

// 09 layout: spacing grid breakpoints
const spaces = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96];
page('05 · Layout', 'Spacing, grid and breakpoints', 'A 4 px base unit. Content sits in a 1280 px container; the poster grid gains columns as the screen widens instead of stretching posters.', `
  <div class="k-cols2">
    <div>
      <h4 class="k-h">Spacing scale</h4>
      <div class="k-spaces">${spaces.map((s, n) => `<div><i style="width:${s * 2.2}px"></i><b>space-${n + 1}</b><span>${s}px</span></div>`).join('')}</div>
      ${spec([['Use', 'Token'], ['Inside chips & tags', '4 – 8'], ['Inside buttons & inputs', '12 – 20'], ['Card gap in grid', '20 desktop · 12 mobile'], ['Between section header and grid', '20'], ['Between page sections', '64 desktop · 40 mobile'], ['Page gutter', '32 desktop · 20 mobile']])}
    </div>
    <div>
      <h4 class="k-h">Breakpoints & poster grid</h4>
      ${spec([['Name', 'Min width', 'Columns', 'Gutter'], ['Base', '0', '2', '20'], ['sm', '640', '3', '24'], ['md', '768', '4', '24'], ['lg', '1024', '5', '32'], ['xl', '1280', '6', '32'], ['2xl', '1440', '7', '32']])}
      <h4 class="k-h" style="margin-top:28px">Container at 1440 px</h4>
      <div class="k-grid-demo"><div class="cont">${Array.from({ length: 7 }, () => '<i></i>').join('')}</div><span class="l">80</span><span class="c">1280 container · 7 columns · 20 gap</span><span class="r">80</span></div>
      ${note('Why more, smaller columns', 'At 7 columns a poster is ≈165 px wide, about the size people scan at on streaming apps. Today\'s 6 huge columns put only 12 titles on screen; the new grid shows 21.')}
    </div>
  </div>`);

// 10 radius + elevation
page('05 · Layout', 'Shape and elevation', 'Controls are pills; containers are rounded rectangles. Depth comes from lighter surfaces and a 1 px light ring, not heavy drop shadows, which disappear on black anyway.', `
  <h4 class="k-h">Radius</h4>
  <div class="k-radii">${[['xs', 6, 'Tags'], ['sm', 8, 'Small chips'], ['md', 12, 'Posters, inputs (multi-line)'], ['lg', 16, 'Cards, menus'], ['xl', 24, 'Panels, sheets'], ['2xl', 32, 'Hero panel'], ['full', 999, 'Buttons, search, segmented']].map(([n, r, u]) => `<div><i style="border-radius:${Math.min(r, 60)}px"></i><b>radius-${n}</b><span>${r === 999 ? '9999' : r}px · ${u}</span></div>`).join('')}</div>
  <h4 class="k-h">Elevation</h4>
  <div class="k-elev">
    ${[['E0 · Flat', 'Page', `background:${C.ink900}`], ['E1 · Raised', 'Cards, toolbar', `background:${C.ink850};box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)`], ['E2 · Hover', 'Hovered card', `background:${C.ink800};box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),0 12px 32px -8px rgba(0,0,0,.7)`], ['E3 · Overlay', 'Menus, toast', `background:${C.ink800};box-shadow:inset 0 0 0 1px rgba(255,255,255,.1),0 24px 48px -12px rgba(0,0,0,.8)`], ['E4 · Sheet', 'Detail sheet, dialog', `background:${C.ink850};box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 32px 80px -16px rgba(0,0,0,.9)`]].map(([n, u, s]) => `<div><i style="${s}"></i><b>${n}</b><span>${u}</span></div>`).join('')}
  </div>
  ${spec([['Token', 'CSS'], ['--ring', 'inset 0 0 0 1px rgba(255,255,255,.07)'], ['--shadow-e2', 'inset 0 0 0 1px rgba(255,255,255,.12), 0 12px 32px -8px rgba(0,0,0,.7)'], ['--shadow-e4', 'inset 0 1px 0 rgba(255,255,255,.08), 0 32px 80px -16px rgba(0,0,0,.9)'], ['Scrim behind sheets', 'rgba(7,7,10,.72) + backdrop-filter: blur(6px)']])}`);

// 11 icons + tags
page('06 · Iconography & tags', 'Icons, chips and tags', 'Lucide icons at a 2 px stroke. Tags are small, quiet and few: a poster carries at most two overlays.', `
  <div class="k-cols2">
    <div>
      <h4 class="k-h">Icon set</h4>
      <div class="k-icons">${['search', 'play', 'external', 'download', 'left', 'right', 'x', 'refresh', 'audio', 'film', 'tv', 'calendar', 'check', 'alert', 'info', 'compass', 'clapper', 'lang', 'star', 'wifi'].map(n => `<div>${ic(n, 22)}<span>${n}</span></div>`).join('')}</div>
      ${spec([['Size', 'Where'], ['14', 'Inside tags and meta'], ['16', 'Small buttons, nav items'], ['18', 'Default buttons and inputs'], ['20 – 22', 'Icon buttons, empty states (40 in an 80 px circle)']])}
    </div>
    <div>
      <h4 class="k-h">Platform chip</h4>
      <div class="k-tagrow">${Object.keys(PLATFORM).slice(0, 4).map(platChip).join('')}</div>
      <p class="k-small">Glass background (black 55% + blur 8 px), white 11/14 text, 6 px brand dot. Sits top-left on posters.</p>
      <h4 class="k-h">Rating</h4>
      <div class="k-tagrow">${imdb({ imdbRating: 9.5 })}${imdb({ imdbRating: 8.6 }, true)}<span class="c-tmdb">${ic('star', 11)}7.4</span></div>
      <p class="k-small">IMDb yellow mark when IMDb has ≥ 20 votes; otherwise a neutral TMDB star (≥ 10 votes). Nothing is shown when neither applies; never a fake 10.0.</p>
      <h4 class="k-h">Tamil availability</h4>
      <div class="k-tagrow">${tamilBadge('original')}${tamilBadge('dub')}${tamilBadge('likely')}</div>
      <h4 class="k-h">Neutral tags</h4>
      <div class="k-tagrow"><span class="c-tag">Series</span><span class="c-tag">S2 E7</span><span class="c-tag">${ic('audio', 12)}Hindi · Telugu · Tamil</span><span class="c-tag accent">New</span></div>
      ${rule(['Max two overlays on a poster: platform (top-left) and rating (bottom-right).', 'Move "Series", episode and "Tamil dub" into the text line under the poster.'], ['Stack three or more badges on artwork.', 'Use coloured fills for platforms.'])}
    </div>
  </div>`);

// 12 buttons
const states = ['Default', 'Hover', 'Pressed', 'Focus', 'Disabled', 'Loading'];
const stCls = ['', 'is-hover', 'is-press', 'is-focus', 'is-disabled', 'is-loading'];
page('07 · Buttons', 'Buttons', 'Five variants with one shape. White Primary is the single most important action on a screen (Watch on Netflix); Accent is for confirming inside the app.', `
  <div class="k-btn-grid">
    <span></span>${states.map(s => `<span class="h">${s}</span>`).join('')}
    ${[['Primary', 'primary', 'play', 'Watch on Netflix'], ['Accent', 'accent', null, 'Apply'], ['Secondary', 'secondary', null, 'Details'], ['Ghost', 'ghost', 'refresh', 'Refresh'], ['Danger', 'danger', null, 'Remove']].map(([n, c, i, l]) => `<span class="h left">${n}</span>${stCls.map(s => `<div>${s === 'is-loading' ? `<button class="c-btn ${c} ${s}"><span class="c-spin"></span>${l}</button>` : btn(l, `${c} ${s}`, i)}</div>`).join('')}`).join('')}
  </div>
  <div class="k-cols2" style="margin-top:28px">
    <div>
      <h4 class="k-h">Sizes & icon buttons</h4>
      <div class="c-row" style="align-items:center">${btn('Small', 'secondary sm')}${btn('Medium', 'secondary')}${btn('Large', 'secondary lg')}<button class="c-iconbtn sm">${ic('x', 16)}</button><button class="c-iconbtn">${ic('right')}</button><button class="c-iconbtn lg">${ic('right', 20)}</button></div>
      ${spec([['Size', 'Height', 'Padding', 'Text'], ['sm', '36', '0 14', '13 / 600'], ['md', '44', '0 20', '14 / 600'], ['lg', '52', '0 26', '15 / 600'], ['icon', '36 / 44 / 52', 'square, round', 'icon 16 / 18 / 20']])}
    </div>
    <div>
      ${spec([['State', 'Change'], ['Hover', 'Primary → #FFFFFF + lift shadow; Secondary bg 8% → 12% white'], ['Pressed', 'scale(0.97), 100 ms'], ['Focus (keyboard)', '2 px Ink gap + 2 px Iris 400 ring'], ['Disabled', '40% opacity, no pointer events'], ['Loading', 'Spinner replaces icon, label stays, width locked']])}
      ${rule(['One Primary per view. External links show the platform name: "Watch on Prime Video".'], ['Use "Click here", "Submit", or icon-only buttons without an aria-label.'])}
    </div>
  </div>`);

// 13 inputs
page('08 · Inputs & controls', 'Inputs and controls', 'Pill-shaped, 44 px tall, on Ink 700. A control shows its state with a ring, never by changing size.', `
  <div class="k-cols2">
    <div>
      <h4 class="k-h">Search field</h4>
      <div class="k-stack">
        <div class="k-lab">Default</div>${input('Find a title', 'w360')}
        <div class="k-lab">Focus</div>${input('Find a title', 'w360 is-focus')}
        <div class="k-lab">Filled</div>${input('', 'w360', 'Aakasamlo')}
        <div class="k-lab">Hero search (Discover, 56 px)</div>${input('Search any film or series', 'xl w480')}
      </div>
      <h4 class="k-h" style="margin-top:28px">Select</h4>
      <div class="c-row"><button class="c-select">Sort: Newest ${ic('down', 16)}</button>
        <div class="c-menu"><div class="on">${ic('check', 14)}Newest</div><div>Highest rated</div><div>A – Z</div></div></div>
    </div>
    <div>
      <h4 class="k-h">Segmented control</h4>
      <div class="k-stack">${seg(['Tamil <em>104</em>', 'All languages <em>266</em>'])}${seg(['All', 'Movies', 'Series'], 1)}${seg(['All', 'Movies', 'Series'], 0, 'sm')}</div>
      <p class="k-small">The selected segment is a white pill with dark text; it slides between options (240 ms). Counts use tabular numbers in Tertiary.</p>
      <h4 class="k-h" style="margin-top:28px">Toggle & checkbox</h4>
      <div class="c-row" style="align-items:center;gap:28px"><span class="c-toggle on"><i></i></span><span class="k-small" style="margin:0">Only Tamil audio</span><span class="c-toggle"><i></i></span><span class="c-check on">${ic('check', 12, 3)}</span><span class="c-check"></span></div>
      ${spec([['Part', 'Spec'], ['Height', '44 (sm 36, xl 56)'], ['Background', 'Ink 700; hover Ink 600'], ['Ring', '1 px Line; focus 2 px Iris 400'], ['Placeholder', 'Tertiary, describes the task: "Find a title"'], ['Clear (×)', 'Shows once there is text; Esc also clears'], ['Debounce', '150 ms before filtering the grid']])}
    </div>
  </div>`);

// 14 cards
const ex = thisWeek.find(i => i.tamil === 'dub' && i.imdbRating) ?? thisWeek[0];
page('09 · Cards', 'Poster card', 'The most repeated element in the product, so it gets the most care. Two overlays, two lines of text, nothing else.', `
  <div class="k-card-anat">
    <div class="k-anat">
      ${card(ex, 'anat')}
      <span class="pin p1">1</span><span class="pin p2">2</span><span class="pin p3">3</span><span class="pin p4">4</span><span class="pin p5">5</span>
    </div>
    <ol class="k-anat-list">
      <li><b>Poster</b> 2:3, radius 12, 1 px inner ring, Ink 800 behind while loading.</li>
      <li><b>Platform chip</b> top-left, 8 px inset. First platform only; the sheet lists the rest.</li>
      <li><b>Rating</b> bottom-right, 8 px inset, over a 40% bottom shade.</li>
      <li><b>Title</b> Label 14/20, Primary, 2 lines max.</li>
      <li><b>Meta</b> Small 13/18, Tertiary: "Tamil dub" (teal) · episode · day.</li>
    </ol>
    <div class="k-card-states">
      <div><div class="k-lab">Default</div>${card(thisWeek[1] ?? ex)}</div>
      <div><div class="k-lab">Hover / focus</div>${card(thisWeek[2] ?? ex, 'is-hover')}</div>
      <div><div class="k-lab">Loading</div><article class="c-card"><div class="c-poster c-skel"></div><div class="c-skel line"></div><div class="c-skel line short"></div></article></div>
      <div><div class="k-lab">No poster</div><article class="c-card"><div class="c-poster c-noposter">${ic('film', 28)}<span>${esc((thisWeek[3] ?? ex).title)}</span></div><h4 class="c-card-title">${esc((thisWeek[3] ?? ex).title)}</h4><p class="c-card-meta">${metaLine(thisWeek[3] ?? ex)}</p></article></div>
    </div>
  </div>
  ${spec([['Interaction', 'Behaviour'], ['Hover', 'Card lifts 4 px, poster image scales to 1.04 inside its frame, ring brightens. 400 ms out-expo.'], ['Click / Enter', 'Opens the detail sheet for that title. The whole card is one button with aria-label "Title, Movie, 24 Dec".'], ['Focus', 'Iris 400 ring around the poster, same as hover lift.']])}`);

// 15 navigation
page('10 · Navigation', 'Navigation', 'Three destinations, the same on every page. Desktop uses a slim top bar; mobile moves navigation to a bottom tab bar within thumb reach.', `
  <h4 class="k-h">Desktop header · 64 px, sticky, Ink 900 at 80% + blur 16 px, bottom hairline on scroll</h4>
  ${screen(header('New on OTT'), 1440, 0.95, 'flat')}
  <div class="k-cols2" style="margin-top:28px">
    <div>
      <h4 class="k-h">Mobile tab bar · 64 px + safe area</h4>
      <div class="k-tabbar-wrap"><nav class="c-tabbar">${[['New on OTT', 'clapper'], ['Discover', 'compass'], ['Audio', 'lang']].map(([n, i], k) => `<a class="${k === 0 ? 'on' : ''}">${ic(i, 20)}<span>${n}</span></a>`).join('')}</nav></div>
      <h4 class="k-h" style="margin-top:28px">Footer</h4>
      <footer class="c-footer">${logo(20)}<p>Release data from TMDB and IMDb. CineSearch links only to official streaming platforms.</p></footer>
    </div>
    <div>
      ${spec([['Item', 'Rule'], ['Destinations', 'New on OTT (home) · Discover · Audio check (the old "Watch" page becomes the Title page, reached from any card or search result)'], ['Active item', 'White text + 8% white pill; icon in Iris 400'], ['Logo', 'Iris square mark with play glyph + "CineSearch" wordmark in Bricolage 700; links home'], ['Header search', 'Icon button opens Discover with the field focused ("/" shortcut)'], ['Mobile', 'Header keeps logo + search only; tabs move to the bottom bar'], ['Skip link', '"Skip to content" first in tab order']])}
    </div>
  </div>`);

// 16 feedback
const skelGrid = n => `<div class="c-grid g6">${Array.from({ length: n }, () => '<article class="c-card"><div class="c-poster c-skel"></div><div class="c-skel line"></div><div class="c-skel line short"></div></article>').join('')}</div>`;
page('11 · Feedback', 'Loading, empty and error states', 'Every state is designed. The layout never jumps: skeletons have the exact size of what replaces them.', `
  <div class="k-cols2">
    <div>
      <h4 class="k-h">Loading: skeleton grid with shimmer</h4>
      <div class="k-panel">${skelGrid(6)}</div>
      <h4 class="k-h" style="margin-top:24px">Toast</h4>
      <div class="c-row"><div class="c-toast">${ic('check', 16)}<span>List updated · 3 new releases</span></div><div class="c-toast err">${ic('wifi', 16)}<span>You're offline. Showing the last saved list.</span></div></div>
    </div>
    <div>
      <h4 class="k-h">Empty: search with no results</h4>
      <div class="c-empty">
        <span class="c-empty-ic">${ic('search', 26)}</span>
        <h4>No Tamil titles match "kadhal 2"</h4>
        <p>Try a shorter name, or search every language.</p>
        <div class="c-row">${btn('Search all languages', 'secondary')}${btn('Clear search', 'ghost')}</div>
      </div>
      <h4 class="k-h" style="margin-top:24px">Error: server unreachable</h4>
      <div class="c-empty err">
        <span class="c-empty-ic">${ic('alert', 26)}</span>
        <h4>Couldn't load new releases</h4>
        <p>The release server isn't responding. Check your connection and try again.</p>
        <div class="c-row">${btn('Try again', 'primary', 'refresh')}</div>
      </div>
    </div>
  </div>`);

// 17 motion foundations
const curve = (name, b, use) => {
  const [x1, y1, x2, y2] = b;
  return `<div class="k-curve"><svg viewBox="-6 -6 112 112" width="120" height="120"><rect x="0" y="0" width="100" height="100" fill="none" stroke="rgba(255,255,255,.08)"/><path d="M0 100 C ${x1 * 100} ${100 - y1 * 100} ${x2 * 100} ${100 - y2 * 100} 100 0" fill="none" stroke="${C.iris400}" stroke-width="3"/><line x1="0" y1="100" x2="${x1 * 100}" y2="${100 - y1 * 100}" stroke="rgba(255,255,255,.25)" stroke-dasharray="3 3"/><line x1="100" y1="0" x2="${x2 * 100}" y2="${100 - y2 * 100}" stroke="rgba(255,255,255,.25)" stroke-dasharray="3 3"/></svg><b>${name}</b><code>cubic-bezier(${b.join(', ')})</code><span>${use}</span></div>`;
};
page('12 · Motion', 'Motion: foundations', 'Motion explains what changed and where things came from. It is quick, soft at the end, and never makes you wait.', `
  <div class="k-cols2">
    <div>
      <h4 class="k-h">Durations</h4>
      <div class="k-durs">${[['instant', 100, 'Press feedback'], ['fast', 160, 'Hover colour, focus ring'], ['base', 240, 'Segmented pill, tags, tooltips'], ['slow', 400, 'Card lift, sheet open, page enter'], ['slower', 700, 'Hero card swap'], ['cinematic', 1200, 'Hero backdrop crossfade']].map(([n, d, u]) => `<div><b>${n}</b><span class="bar"><i style="width:${d / 12}%"></i></span><code>${d} ms</code><span class="u">${u}</span></div>`).join('')}</div>
      ${rule(['Exits are faster than entrances (about 70% of the time).', 'Animate only transform and opacity.', 'Honour prefers-reduced-motion: swap movement for a 120 ms fade and stop autoplay.'], ['Bounce, wobble, or looping decorative motion (floating blobs, shimmering text).', 'Animate width, height, top/left or box-shadow on many cards.'])}
    </div>
    <div>
      <h4 class="k-h">Easing</h4>
      <div class="k-curves">${curve('Out expo · enter', [0.16, 1, 0.3, 1], 'Things arriving: sheets, cards, page content')}${curve('Standard · move', [0.2, 0, 0, 1], 'Things moving on screen: segmented pill, hero cards')}${curve('In · exit', [0.4, 0, 1, 1], 'Things leaving: closing sheet, toast out')}${curve('Linear', [0, 0, 1, 1], 'Progress bar and skeleton shimmer only')}</div>
    </div>
  </div>`);

// 18 motion specs
page('12 · Motion', 'Motion: component specs', 'Exact values for every moving part, so the build matches the design.', `
  ${spec([
    ['Element', 'Trigger', 'Animation', 'Duration · easing'],
    ['Page content', 'Route change / first load', 'Fade in + rise 8 px; sections stagger 60 ms', '400 · out expo'],
    ['Poster grid', 'Data arrives', 'Cards fade + rise 8 px, stagger 25 ms, first 14 cards only', '400 · out expo'],
    ['Poster card', 'Hover / focus', 'Card translateY(-4px); image scale 1.04; ring 7% → 14%', '400 · out expo'],
    ['Poster image', 'Image loaded', 'Blur 12 px → 0 and opacity 0 → 1 over the skeleton', '400 · standard'],
    ['Button', 'Press', 'scale(0.97)', '100 · standard'],
    ['Segmented control', 'Select', 'White pill slides to the new segment (shared layout)', '240 · standard'],
    ['Grid on filter change', 'Tamil ↔ All, type, search', 'Old cards fade out 120 ms, new fade in; no reflow animation', '120 / 240'],
    ['Hero backdrop', 'Slide change', 'Crossfade + scale 1.04 → 1', '1200 · out expo'],
    ['Hero cards', 'Slide change', 'Active card lifts 8 px, ring appears, others dim to 70%', '700 · standard'],
    ['Hero progress', 'Autoplay', 'scaleX 0 → 1; pauses on hover/focus; restarts on manual change', '7000 · linear'],
    ['Detail sheet (desktop)', 'Open / close', 'Slide in from right 24 px + fade; scrim fades', '400 out expo / 240 in'],
    ['Detail sheet (mobile)', 'Open / close', 'Rises from bottom; drag handle to dismiss', '400 out expo / 240 in'],
    ['Skeleton', 'Loading', 'Highlight sweeps left → right', '1600 · linear · loop'],
    ['Toast', 'Show / hide', 'Rise 12 px + fade; auto-hide after 4 s', '240 / 160'],
    ['Sticky toolbar', 'Scroll past header', 'Background fades from transparent to Ink 900/85 + blur', '160 · standard'],
  ])}
  ${note('Reduced motion', 'With prefers-reduced-motion: no autoplay, no lift or scale, no stagger. Content still fades (120 ms) so changes stay noticeable.')}`);

// 19 structures
page('13 · Page structures', 'Page structures', 'Three templates cover every page. Using the same skeleton everywhere is what makes the product feel like one app.', `
  <div class="k-cols2">
    <div class="k-tpl">
      <h4 class="k-h">A · Browse template (New on OTT)</h4>
      <div class="k-wire">
        <div class="w h">Header 64</div>
        <div class="w hero">Hero panel · 560 · radius 32 · top 3 only</div>
        <div class="w t">Page title row: eyebrow · Display L title · updated time · refresh</div>
        <div class="w tb">Sticky toolbar: language · type · search</div>
        <div class="w s">Section header: title · count · date range</div>
        <div class="w g">${Array.from({ length: 7 }, () => '<i></i>').join('')}</div>
        <div class="w s">Next section…</div>
        <div class="w f">Footer</div>
      </div>
    </div>
    <div class="k-tpl">
      <h4 class="k-h">B · Tool template (Discover, Audio check)</h4>
      <div class="k-wire">
        <div class="w h">Header 64</div>
        <div class="w t tall">Page intro: eyebrow · title · one-line purpose · hero search (56)</div>
        <div class="w s">Result area: results list, or a useful default (never an empty void)</div>
        <div class="w g small">${Array.from({ length: 7 }, () => '<i></i>').join('')}</div>
        <div class="w f">Footer</div>
      </div>
      <h4 class="k-h" style="margin-top:24px">C · Title template (Where to watch)</h4>
      <div class="k-wire">
        <div class="w h">Header 64</div>
        <div class="w hero sm">Backdrop header · poster · title · meta · primary watch button</div>
        <div class="w split"><span>Where to watch (platform rows)</span><span>Audio languages · Facts</span></div>
        <div class="w f">Footer</div>
      </div>
    </div>
  </div>`);

// 20 OTT page desktop (full mock)
const ottDesktop = `
  <div class="c-app">${header('New on OTT')}
    <main class="c-main">
      ${heroBlock()}
      <div class="c-titlerow">
        <div><p class="c-eyebrow"><span class="bar"></span>India · last 60 days</p><h1 class="t-dl">New on OTT</h1><p class="t-body2">Tamil films, series and Tamil dubs across seven platforms.</p></div>
        <div class="c-updated"><span>Updated today, 5:20 pm</span><button class="c-iconbtn sm" aria-label="Refresh">${ic('refresh', 15)}</button></div>
      </div>
      ${toolbar()}
      ${sectionHead('This week', thisWeek.length, '20 – 26 Dec')}
      <div class="c-grid g7">${thisWeek.slice(0, 14).map(i => card(i)).join('')}</div>
    </main></div>`;
page('14 · Pages', 'New on OTT · desktop', 'The hero holds the IMDb top 3; the grid below starts at "This week" and never repeats them. A quiet toolbar sticks under the header while you scroll.', screen(ottDesktop, 1440, 0.86, 'tall'), 'k-shot-page');

const ottScrolled = `
  <div class="c-app">${header('New on OTT')}
    <main class="c-main" style="padding-top:20px">
      ${toolbar()}
      ${sectionHead('This week', thisWeek.length, '20 – 26 Dec')}
      <div class="c-grid g7">${thisWeek.slice(0, 14).map(i => card(i)).join('')}</div>
    </main></div>`;
page('14 · Pages', 'New on OTT · desktop, scrolled', 'Once you scroll past the title, the toolbar sticks under the header. Seven columns put 14 titles on screen; each section header shows its count and date range.', screen(ottScrolled, 1440, 0.86, 'tall'), 'k-shot-page');

// 21 OTT continued: section + sheet
const sheet = i => `
  <aside class="c-sheet">
    <div class="c-sheet-art"><img src="${IMG}w780${i.backdropPath}" alt=""><button class="c-iconbtn sm glass" aria-label="Close">${ic('x', 16)}</button></div>
    <div class="c-sheet-body">
      <div class="c-sheet-head"><img class="c-sheet-poster" src="${IMG}w342${i.posterPath}" alt="">
        <div><p class="c-eyebrow">Tollywood · Movie</p><h3 class="t-h2">${esc(i.title)}</h3>
          <div class="c-row tight">${imdb(i, true)}<span class="muted">${i.imdbVotes?.toLocaleString('en-IN') ?? ''} votes</span></div>
          <div class="c-row tight" style="margin-top:10px">${tamilBadge(i.tamil)}</div></div></div>
      <dl class="c-facts"><div><dt>On OTT</dt><dd>${new Date(i.ottDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div><div><dt>In theatres</dt><dd>${i.theatricalDate ? new Date(i.theatricalDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</dd></div></dl>
      <div class="c-row">${btn('Watch on Netflix', 'primary grow', 'play')}${btn('Download', 'secondary', 'download')}</div>
      <p class="c-hint">${ic('external', 13)} Opens the official Netflix page. Download needs the Netflix app.</p>
      <h5 class="c-label">Audio</h5><div class="c-row tight">${(i.audio ?? []).map(a => `<span class="c-tag ${a === 'tam' ? 'tamil' : ''}">${{ tam: 'Tamil', tel: 'Telugu', hin: 'Hindi', mal: 'Malayalam', kan: 'Kannada', eng: 'English' }[a] ?? a}</span>`).join('')}</div>
      <h5 class="c-label">Overview</h5><p class="t-body2 clamp">${esc(i.overview)}</p>
    </div>
  </aside>`;
const ottSheet = `
  <div class="c-app">${header('New on OTT')}
    <main class="c-main">
      ${toolbar()}
      ${sectionHead('Last week', lastWeek.length, '13 – 19 Dec')}
      <div class="c-grid g7">${lastWeek.slice(0, 14).map(i => card(i)).join('')}</div>
    </main>
    <div class="c-scrim"></div>${sheet(aakasamlo)}
  </div>`;
page('14 · Pages', 'New on OTT · detail sheet', 'Clicking any card opens a side sheet over the grid, so your place in the list is kept. The Watch and Download buttons sit right under the dates.', screen(ottSheet, 1440, 0.86, 'tall'), 'k-shot-page');

// 22 mobile
const mHeader = `<header class="c-mheader">${logo(24)}<button class="c-iconbtn sm">${ic('search', 16)}</button></header>`;
const mTab = `<nav class="c-tabbar abs">${[['New on OTT', 'clapper'], ['Discover', 'compass'], ['Audio', 'lang']].map(([n, i], k) => `<a class="${k === 0 ? 'on' : ''}">${ic(i, 20)}<span>${n}</span></a>`).join('')}</nav>`;
const h0 = hero[0];
const m1 = `<div class="c-mapp">${mHeader}<div class="c-mhero"><img src="${IMG}w780${h0.backdropPath}"><div class="c-hero-shade"></div><div class="in"><p class="c-eyebrow"><span class="bar"></span>Kollywood · Prime Video</p><h2>${esc(h0.title)}</h2><div class="c-row tight">${imdb(h0, true)}<span class="muted">On OTT 24 Dec</span></div><div class="c-row">${btn('Watch', 'primary', 'play')}${btn('Details', 'secondary')}</div><div class="c-dots"><i class="on"></i><i></i><i></i></div></div></div>
  <div class="c-mpad"><p class="c-eyebrow"><span class="bar"></span>India · last 60 days</p><h1 class="t-h1">New on OTT</h1><p class="c-card-meta">Updated today, 5:20 pm</p>${sectionHead('This week', thisWeek.length, '20–26 Dec')}<div class="c-grid g2">${thisWeek.slice(0, 2).map(i => card(i)).join('')}</div></div>${mTab}</div>`;
const m2 = `<div class="c-mapp">${mHeader}<div class="c-mtool">${seg(['Tamil <em>104</em>', 'All <em>266</em>'], 0, 'full')}<div class="c-row tight">${seg(['All', 'Movies', 'Series'], 0, 'sm')}<button class="c-iconbtn sm">${ic('search', 15)}</button></div></div>
  <div class="c-mpad">${sectionHead('This week', thisWeek.length, '20–26 Dec')}<div class="c-grid g2">${thisWeek.slice(0, 4).map(i => card(i)).join('')}</div></div>${mTab}</div>`;
const m3 = `<div class="c-mapp">${mHeader}<div class="c-mpad"><div class="c-grid g2">${thisWeek.slice(4, 8).map(i => card(i)).join('')}</div></div><div class="c-scrim"></div>
  <div class="c-msheet"><span class="handle"></span><div class="c-sheet-head"><img class="c-sheet-poster" src="${IMG}w342${aakasamlo.posterPath}"><div><h3 class="t-h3">${esc(aakasamlo.title)}</h3><div class="c-row tight">${imdb(aakasamlo, true)}${tamilBadge(aakasamlo.tamil)}</div></div></div>
  <dl class="c-facts"><div><dt>On OTT</dt><dd>25 Dec 2026</dd></div><div><dt>Platform</dt><dd>${platChip('netflix')}</dd></div></dl>
  <div class="c-row">${btn('Watch on Netflix', 'primary grow', 'play')}<button class="c-iconbtn">${ic('download')}</button></div></div></div>`;
page('14 · Pages', 'New on OTT · mobile', 'Same content, re-arranged for one hand: hero becomes a swipeable banner with dots, filters compress to two rows, the sheet rises from the bottom.', `
  <div class="k-phones">${phone(m1, 0.78)}${phone(m2, 0.78)}${phone(m3, 0.78)}</div>
  <div class="k-phone-caps"><span>Top of page · hero swipes, auto-advances 7 s</span><span>Toolbar sticks under header · 2-column grid</span><span>Detail as bottom sheet · drag down to close</span></div>`);

// 23 Discover
const trending = tamil.filter(i => i.posterPath && i.imdbRating).slice(0, 7);
const discover = `
  <div class="c-app">${header('Discover')}
    <main class="c-main">
      <div class="c-intro"><p class="c-eyebrow"><span class="bar"></span>Discover</p><h1 class="t-dl">Find any film or series</h1><p class="t-body2">See where it's streaming in India and whether it has Tamil audio.</p>${input('Search any film or series', 'xl w640')}
        <div class="c-row tight c-suggest"><span class="muted">Try</span><span class="c-tag">Cosmic Samson</span><span class="c-tag">G.O.A.T</span><span class="c-tag">Signal at 11:30</span></div></div>
      ${sectionHead('Popular in Tamil this week', trending.length, 'From New on OTT')}
      <div class="c-grid g7">${trending.map(i => card(i)).join('')}</div>
    </main></div>`;
page('14 · Pages', 'Discover · start state', 'Replaces the old Search page. Instead of an empty void it opens with something useful: this week\'s most-watched Tamil releases.', screen(discover, 1440, 0.86, 'tall'), 'k-shot-page');

// 24 Discover results
const results = tamil.filter(i => i.posterPath).slice(5, 10);
const resRow = i => `<div class="c-result"><img src="${IMG}w185${i.posterPath}" alt=""><div class="c-result-main"><h4>${esc(i.title)}</h4><p class="c-card-meta">${i.type === 'tv' ? 'Series' : 'Movie'} <span class="dot">·</span> ${new Date(i.theatricalDate ?? i.ottDate).getFullYear()} <span class="dot">·</span> ${({ ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', hi: 'Hindi', en: 'English', ko: 'Korean', ja: 'Japanese', kn: 'Kannada' })[i.language] ?? i.language}</p><div class="c-row tight">${i.platforms.slice(0, 3).map(platChip).join('')}${tamilBadge(i.tamil)}</div></div><div class="c-result-side">${imdb(i, true)}${btn('Where to watch', 'secondary sm', null, 'right')}</div></div>`;
const discoverRes = `
  <div class="c-app">${header('Discover')}
    <main class="c-main narrow">
      ${input('', 'xl', 'love')}
      <div class="c-resbar"><p><b>${results.length} results</b> for "love"</p>${seg(['All', 'Movies', 'Series'], 0, 'sm')}</div>
      <div class="c-results">${results.map(resRow).join('')}</div>
    </main></div>`;
page('14 · Pages', 'Discover · results', 'Results are a list, not a grid: they need room for platforms and Tamil status, which are the reasons someone searched. Each row opens the Title page.', screen(discoverRes, 1440, 0.86, 'tall'), 'k-shot-page');

// 25 Title page
const t = aakasamlo;
const provRow = (id, kind, primary) => `<div class="c-prov"><span class="c-prov-logo" style="background:${PLATFORM[id][1]}">${PLATFORM[id][0][0]}</span><div><b>${PLATFORM[id][0]}</b><small>${kind}</small></div><div class="c-row tight">${primary ? btn('Watch', 'primary sm', 'play') : btn('Open', 'secondary sm', 'external')}</div></div>`;
const titlePage = `
  <div class="c-app">${header('')}
    <div class="c-title-hero"><img src="${IMG}w1280${t.backdropPath}" alt=""><div class="c-hero-shade"></div>
      <div class="c-title-in"><img class="c-title-poster" src="${IMG}w342${t.posterPath}" alt="">
        <div><p class="c-eyebrow"><span class="bar"></span>Tollywood · Movie · 2026</p><h1 class="t-dl">${esc(t.title)}</h1>
          <div class="c-row tight">${imdb(t, true)}<span class="muted">${t.imdbVotes?.toLocaleString('en-IN')} votes</span><span class="sep"></span>${tamilBadge(t.tamil)}</div>
          <p class="t-body2 w560">${esc(t.overview).slice(0, 200)}…</p>
          <div class="c-row">${btn('Watch on Netflix', 'primary lg', 'play')}${btn('Download on Netflix', 'secondary lg', 'download')}</div></div></div></div>
    <main class="c-main c-title-cols">
      <section><h3 class="t-h3">Where to watch in India</h3><div class="c-provs">${provRow('netflix', 'Subscription · Tamil, Telugu, Hindi, Malayalam', true)}</div>
        <p class="c-hint">${ic('info', 13)} Links open the official platform. Availability from TMDB and Streaming Availability, checked daily.</p></section>
      <aside><h3 class="t-h3">Audio languages</h3><div class="c-row tight">${(t.audio ?? []).map(a => `<span class="c-tag ${a === 'tam' ? 'tamil' : ''}">${{ tam: 'Tamil', tel: 'Telugu', hin: 'Hindi', mal: 'Malayalam' }[a] ?? a}</span>`).join('')}</div>
        <dl class="c-facts col"><div><dt>On OTT</dt><dd>25 December 2026</dd></div><div><dt>Original language</dt><dd>Telugu</dd></div><div><dt>Type</dt><dd>Movie</dd></div></dl></aside>
    </main></div>`;
page('14 · Pages', 'Title · where to watch', 'The old "Watch" page becomes a Title page: everything about one film, with official platform links in place of an embedded player.', screen(titlePage, 1440, 0.86, 'tall'), 'k-shot-page');

// 26 Audio check
const audioPage = `
  <div class="c-app">${header('Audio check')}
    <main class="c-main narrow">
      <div class="c-intro left"><p class="c-eyebrow"><span class="bar"></span>Audio check</p><h1 class="t-dl">Is it in Tamil?</h1><p class="t-body2">Check which audio languages a title has on each Indian platform.</p>${input('', 'xl', 'Aakasamlo Oka Tara')}</div>
      <div class="c-audio-card">
        <div class="c-audio-head"><img src="${IMG}w185${t.posterPath}" alt=""><div><h3 class="t-h3">${esc(t.title)}</h3><p class="c-card-meta">Movie · 2026 · Telugu original</p></div><span class="c-verdict">${ic('check', 16, 2.5)} Tamil audio available</span></div>
        ${spec([['Platform', 'Audio', 'Since', ''], [platChip('netflix'), '<span class="c-tag tamil">Tamil</span> <span class="c-tag">Telugu</span> <span class="c-tag">Hindi</span> <span class="c-tag">Malayalam</span>', '25 Dec 2026', btn('Open', 'secondary sm', 'external')], [platChip('prime'), '<span class="muted">Not on this platform</span>', '—', ''], [platChip('jiohotstar'), '<span class="muted">Not on this platform</span>', '—', '']])}
      </div>
      <p class="c-hint">${ic('info', 13)} Sun NXT and aha aren't covered by the audio data source yet; those rows show "Unknown".</p>
    </main></div>`;
page('14 · Pages', 'Audio check', 'The old "Language Intelligence" page, rewritten around the one question people bring to it, with a plain yes/no verdict first and the details per platform below.', screen(audioPage, 1440, 0.86, 'tall'), 'k-shot-page');

// 27 mobile: Discover, Title, Audio check
const mDisc = `<div class="c-mapp">${mHeader.replace('<button class="c-iconbtn sm">' + ic('search', 16) + '</button>', '')}<div class="c-mpad"><p class="c-eyebrow"><span class="bar"></span>Discover</p><h1 class="t-h1">Find any film or series</h1><p class="t-body2 sm">Where it's streaming, and if it has Tamil audio.</p>${input('', 'xl', 'love')}
  <div class="c-resbar m"><p><b>${results.length} results</b></p>${seg(['All', 'Movies', 'Series'], 0, 'sm')}</div>
  <div class="c-results">${results.slice(0, 4).map(i => `<div class="c-result m"><img src="${IMG}w185${i.posterPath}" alt=""><div class="c-result-main"><h4>${esc(i.title)}</h4><p class="c-card-meta">${i.type === 'tv' ? 'Series' : 'Movie'} · ${({ ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', hi: 'Hindi', en: 'English', ko: 'Korean', ja: 'Japanese', kn: 'Kannada' })[i.language] ?? ''}</p><div class="c-row tight">${platChip(i.platforms[0])}${i.tamil === 'dub' ? '<span class="c-tag tamil">Tamil dub</span>' : i.tamil === 'original' ? '<span class="c-tag tamil solid">Tamil</span>' : ''}</div></div>${ic('right', 18)}</div>`).join('')}</div></div>${mTab.replace('class="on"', '').replace('<a class="">' + ic('compass', 20), '<a class="on">' + ic('compass', 20))}</div>`;
const mTitle = `<div class="c-mapp"><div class="c-mtitle"><img src="${IMG}w780${t.backdropPath}" alt=""><div class="c-hero-shade"></div><button class="c-iconbtn sm glass back">${ic('left', 16)}</button></div>
  <div class="c-mpad up"><img class="c-sheet-poster" src="${IMG}w342${t.posterPath}" alt=""><p class="c-eyebrow" style="margin-top:14px">Tollywood · Movie · 2026</p><h1 class="t-h1">${esc(t.title)}</h1><div class="c-row tight" style="margin:10px 0 16px">${imdb(t, true)}${tamilBadge(t.tamil)}</div>
  <div class="c-row">${btn('Watch on Netflix', 'primary grow', 'play')}<button class="c-iconbtn">${ic('download')}</button></div>
  <h5 class="c-label">Where to watch</h5>${provRow('netflix', 'Subscription', true)}
  <h5 class="c-label">Audio</h5><div class="c-row tight">${(t.audio ?? []).map(a => `<span class="c-tag ${a === 'tam' ? 'tamil' : ''}">${{ tam: 'Tamil', tel: 'Telugu', hin: 'Hindi', mal: 'Malayalam' }[a] ?? a}</span>`).join('')}</div></div></div>`;
const mAudio = `<div class="c-mapp">${mHeader}<div class="c-mpad"><p class="c-eyebrow"><span class="bar"></span>Audio check</p><h1 class="t-h1">Is it in Tamil?</h1>${input('', 'xl', 'Aakasamlo Oka Tara')}
  <div class="c-audio-card m"><div class="c-audio-head"><img src="${IMG}w185${t.posterPath}" alt=""><div><h3 class="t-h3">${esc(t.title)}</h3><p class="c-card-meta">Movie · Telugu original</p></div></div>
  <span class="c-verdict block">${ic('check', 16, 2.5)} Tamil audio available</span>
  ${[['netflix', '<span class="c-tag tamil">Tamil</span><span class="c-tag">Telugu</span><span class="c-tag">Hindi</span><span class="c-tag">Malayalam</span>'], ['prime', '<span class="muted">Not on this platform</span>'], ['jiohotstar', '<span class="muted">Not on this platform</span>']].map(([p, a]) => `<div class="c-mplat">${platChip(p)}<div class="c-row tight">${a}</div></div>`).join('')}</div></div>${mTab.replace('class="on"', '').replace('<a class="">' + ic('lang', 20), '<a class="on">' + ic('lang', 20))}</div>`;
page('14 · Pages', 'Discover, Title and Audio check · mobile', 'The tool pages keep the same order on a phone: intro, field, answer. Results become compact rows; the Title page leads with its backdrop and puts the Watch button within thumb reach.', `
  <div class="k-phones">${phone(mDisc, 0.78)}${phone(mTitle, 0.78)}${phone(mAudio, 0.78)}</div>
  <div class="k-phone-caps"><span>Discover · results as rows, tap opens Title</span><span>Title · back button on art, Watch first</span><span>Audio check · verdict first, one row per platform</span></div>`);

// 28 mobile rules
page('14 · Pages', 'Responsive & mobile rules', 'How every component changes below 768 px. Design mobile first: if it works on a 360 px phone with one thumb, it will work everywhere.', `
  <div class="k-cols2">
    <div>
      ${spec([
        ['Component', 'Desktop (≥ 1024)', 'Mobile (< 768)'],
        ['Navigation', 'Top bar, 3 pill links', 'Bottom tab bar, 64 px + safe area; header keeps logo + search'],
        ['Hero', 'Panel 560 px, 3 cards + arrows', 'Banner 470 px, swipe left/right, dots; cards hidden'],
        ['Page title', 'Display L 48', 'Heading 1 34'],
        ['Toolbar', 'One row: language · type · search', 'Two rows: language full width; type + search icon'],
        ['Poster grid', '6 – 7 columns, gap 20', '2 columns, gap 12 (3 from 640 px)'],
        ['Section header', 'Title · count · date range', 'Same; range shortens to "20–26 Dec"'],
        ['Detail', 'Side sheet 520 px from right', 'Bottom sheet up to 90% height, drag to close'],
        ['Results', 'Wide rows with side actions', 'Compact rows, whole row is the link, chevron'],
        ['Buttons', 'Inline, natural width', 'Primary stretches full width; secondary becomes icon button'],
        ['Hover effects', 'Lift + zoom', 'None; press state only (scale 0.97)'],
      ])}
    </div>
    <div>
      <div class="k-thumb">
        <div class="k-thumb-phone"><span class="z hard">Hard to reach</span><span class="z ok">Stretch</span><span class="z easy">Easy · primary actions here</span></div>
        <div>
          <h4 class="k-h">Thumb zone</h4>
          <p class="k-small" style="margin-top:0">Primary actions (Watch, tab bar, sheet buttons) live in the bottom third. Only reading content and the back button go at the top.</p>
          <h4 class="k-h">Gestures</h4>
          <p class="k-small" style="margin-top:0">Swipe the hero; drag a sheet down to close; pull to refresh the list. Every gesture also has a visible button.</p>
        </div>
      </div>
      ${rule([
        'Touch targets at least 44 × 44 px, 8 px apart.',
        'Respect safe areas: env(safe-area-inset-bottom) under the tab bar and sheets.',
        'Load w185/w342 posters on phones, w780 backdrops; never w1280 on mobile.',
        'Keep the sticky toolbar under 112 px so the grid still fills the screen.',
        'Test at 360, 390 and 430 px wide, in portrait and landscape.',
      ], [
        'Horizontal scroll rows: every title must be in the 2-column grid.',
        'Hover-only information (tooltips) on touch screens.',
        'Text below 12 px, or inputs below 16 px (iOS zooms the page).',
        'Fixed elements that cover content without padding for them.',
        'Autoplaying hero when the tab is hidden or data saver is on.',
      ])}
    </div>
  </div>`);

// 29 accessibility & voice
page('15 · Accessibility & voice', 'Accessibility and writing', 'Usable with a keyboard, a screen reader or a slow phone, and written so anyone understands a screen in one read.', `
  <div class="k-cols2">
    <div>
      ${spec([['Area', 'Requirement'], ['Contrast', `Body text ≥ 4.5:1 (Secondary is ${ratio(C.text2, C.ink900)}:1, Tertiary ${ratio(C.text3, C.ink900)}:1 on Ink 900); large text and icons ≥ 3:1`], ['Touch targets', '≥ 44 × 44 px; cards are full-size targets'], ['Keyboard', 'Tab order follows reading order; hero: ← → change slide, Enter opens; sheet: Esc closes and returns focus to the card'], ['Focus', 'Visible 2 px Iris 400 ring on every interactive element'], ['Screen readers', 'Cards: "Title, Movie, 24 Dec, on Netflix, Tamil dub". Hero is a labelled carousel with tab semantics'], ['Images', 'Posters alt="" (the title is in the text); decorative backdrops aria-hidden'], ['Language', 'lang="ta" on Tamil text so it is pronounced correctly'], ['Motion', 'Respect prefers-reduced-motion (see Motion)']])}
    </div>
    <div>
      <h4 class="k-h">Voice: plain, specific, friendly</h4>
      <div class="k-copy">${[
        ['Precision movie', 'Find any film or series'],
        ['The surgical tool for finding high-quality Tamil movies…', "See where it's streaming in India and whether it has Tamil audio."],
        ['Found 0 surgical matches.', 'No results for "kadhal 2"'],
        ['Initiate a search to discover content.', "Search for a title to see where it's streaming."],
        ['INITIATE_AUDIT_SEQUENCE', 'Type a title to check its audio languages.'],
        ['Language Intelligence', 'Is it in Tamil?'],
      ].map(([a, b]) => `<div class="row"><span class="old">${ic('x', 13)}${a}</span><span class="new">${ic('check', 13)}${b}</span></div>`).join('')}</div>
      ${note('Writing rules', 'Sentence case everywhere. Name the platform in buttons ("Watch on Prime Video"). Dates as "24 Dec" in lists and "24 December 2026" in details. Relative days ("Yesterday", "Thursday") only within the last 7 days.')}
    </div>
  </div>`);

// 28 handoff
page('16 · Handoff', 'Handoff: tokens and build order', 'Paste-ready tokens for Tailwind 4\'s @theme, and the order to implement after review so each step is shippable on its own.', `
  <div class="k-cols2">
    <pre class="k-code">@theme {
  --color-ink-950: ${C.ink950};  --color-ink-900: ${C.ink900};
  --color-ink-850: ${C.ink850};  --color-ink-800: ${C.ink800};
  --color-ink-700: ${C.ink700};  --color-ink-600: ${C.ink600};
  --color-text-1: ${C.text};   --color-text-2: ${C.text2};
  --color-text-3: ${C.text3};   --color-text-4: ${C.text4};
  --color-line: rgb(255 255 255 / .08);
  --color-line-strong: rgb(255 255 255 / .14);
  --color-iris-300: ${C.iris300}; --color-iris-400: ${C.iris400};
  --color-iris-500: ${C.iris500}; --color-iris-600: ${C.iris600};
  --color-iris-700: ${C.iris700};
  --color-tamil: ${C.tamil};  --color-imdb: ${C.imdb};
  --color-success: ${C.success}; --color-warning: ${C.warning};
  --color-danger: ${C.danger};

  --font-display: "Bricolage Grotesque", "Inter", sans-serif;
  --font-sans: "Inter", "Noto Sans Tamil", system-ui, sans-serif;

  --radius-xs: 6px;  --radius-sm: 8px;  --radius-md: 12px;
  --radius-lg: 16px; --radius-xl: 24px; --radius-2xl: 32px;

  --ease-enter: cubic-bezier(.16, 1, .3, 1);
  --ease-move:  cubic-bezier(.2, 0, 0, 1);
  --ease-exit:  cubic-bezier(.4, 0, 1, 1);
  --duration-instant: 100ms; --duration-fast: 160ms;
  --duration-base: 240ms;    --duration-slow: 400ms;
}</pre>
    <div>
      <h4 class="k-h">Build order after approval</h4>
      <ol class="k-steps">
        <li><b>Foundations.</b> Tokens, fonts, focus ring, reduced motion. Remove unused old utilities (glass-card, shimmer text, floating blobs).</li>
        <li><b>Core components.</b> Button, icon button, search field, segmented control, tags, platform chip, rating.</li>
        <li><b>Poster card + skeleton.</b> New two-overlay card, blur-up image load, hover spec.</li>
        <li><b>New on OTT.</b> Title row, sticky toolbar, section headers with date ranges, 7-column grid, side sheet. Re-run the completeness check (every server title is a visible card).</li>
        <li><b>Header, tab bar, footer.</b> New logo and three destinations.</li>
        <li><b>Discover + Title page.</b> TMDB search, results list, official where-to-watch.</li>
        <li><b>Audio check.</b> Verdict card and platform table.</li>
        <li><b>QA.</b> 390 / 768 / 1440 screenshots, keyboard pass, contrast pass, Lighthouse.</li>
      </ol>
    </div>
  </div>`);

// ---------- CSS ----------
const css = `
@page { size: 1600px 1000px; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { background: #000; font-family: Inter, 'Noto Sans Tamil', system-ui, sans-serif; color: ${C.text}; font-feature-settings: "cv11", "ss01"; -webkit-font-smoothing: antialiased; }
img { display: block; }
button { font: inherit; color: inherit; border: 0; background: none; }
.ic { flex: none; }
code, pre, .tab { font-family: 'JetBrains Mono', ui-monospace, monospace; }

/* ---------- doc ---------- */
.k-page { position: relative; width: 1600px; height: 1000px; overflow: hidden; page-break-after: always; break-after: page;
  background: radial-gradient(900px 420px at 85% -10%, rgba(116,121,246,.10), transparent 70%), ${C.ink900}; padding: 56px 72px 0; }
.k-top { display: flex; justify-content: space-between; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: ${C.text3}; font-weight: 600; }
.k-sec { color: ${C.iris400}; }
.k-title { font-family: 'Bricolage Grotesque'; font-size: 44px; line-height: 48px; font-weight: 700; letter-spacing: -.025em; margin-top: 22px; }
.k-intro { color: ${C.text2}; font-size: 16px; line-height: 25px; max-width: 900px; margin-top: 10px; }
.k-body { margin-top: 30px; }
.k-foot { position: absolute; left: 72px; right: 72px; bottom: 26px; display: flex; justify-content: space-between; font-size: 12px; color: ${C.text4}; border-top: 1px solid rgba(255,255,255,.06); padding-top: 14px; }
.k-h { font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: ${C.text3}; font-weight: 600; margin: 0 0 14px; }
.k-small { font-size: 13px; line-height: 19px; color: ${C.text3}; margin: 10px 0 18px; }
.k-cols2 { display: grid; grid-template-columns: 1fr 1fr; gap: 56px; }
.k-note { background: ${C.ink850}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); border-left: 3px solid ${C.iris500}; border-radius: 12px; padding: 16px 18px; margin-top: 20px; }
.k-note h5 { font-size: 14px; margin-bottom: 4px; } .k-note p { font-size: 13px; line-height: 20px; color: ${C.text2}; }
.k-rules { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 20px; }
.k-rules > div { border-radius: 12px; padding: 14px 16px; background: ${C.ink850}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); }
.k-rules h6 { display: flex; align-items: center; gap: 6px; font-size: 12px; text-transform: uppercase; letter-spacing: .08em; margin-bottom: 8px; }
.k-rules .do h6 { color: ${C.success}; } .k-rules .dont h6 { color: ${C.danger}; }
.k-rules p { font-size: 13px; line-height: 19px; color: ${C.text2}; margin-top: 5px; }
.k-table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 4px; }
.k-table th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: ${C.text3}; font-weight: 600; padding: 0 12px 10px 0; border-bottom: 1px solid rgba(255,255,255,.1); }
.k-table td { padding: 9px 12px 9px 0; border-bottom: 1px solid rgba(255,255,255,.06); color: ${C.text2}; line-height: 18px; vertical-align: middle; }
.k-table td:first-child { color: ${C.text}; font-weight: 500; white-space: nowrap; }
.k-table .tab { font-size: 12px; color: ${C.iris300}; }

/* cover */
.k-cover { padding: 0; }
.k-cover-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.k-cover-shade { position: absolute; inset: 0; background: linear-gradient(90deg, ${C.ink900} 30%, rgba(12,12,16,.75) 60%, rgba(12,12,16,.35)), linear-gradient(0deg, ${C.ink900}, transparent 40%); }
.k-cover-in { position: absolute; left: 96px; bottom: 110px; }
.k-cover-in h1 { font-family: 'Bricolage Grotesque'; font-size: 104px; line-height: 100px; letter-spacing: -.035em; font-weight: 800; margin: 48px 0 24px; }
.k-cover-in p { font-size: 20px; line-height: 30px; color: ${C.text2}; max-width: 640px; }
.k-cover-meta { display: flex; gap: 28px; margin-top: 40px; font-size: 13px; color: ${C.text3}; text-transform: uppercase; letter-spacing: .08em; font-weight: 600; }
.k-cover .c-word { font-size: 26px; }

/* toc */
.k-toc { columns: 2; column-gap: 64px; }
.k-toc-row { display: grid; grid-template-columns: 44px 230px 1fr; align-items: baseline; padding: 15px 0; border-bottom: 1px solid rgba(255,255,255,.07); break-inside: avoid; }
.k-toc-row .n { font-family: 'JetBrains Mono'; font-size: 13px; color: ${C.iris400}; }
.k-toc-row .t { font-weight: 600; font-size: 16px; } .k-toc-row .d { color: ${C.text3}; font-size: 13px; }

/* review */
.k-review { display: grid; grid-template-columns: 760px 1fr; gap: 48px; }
.k-shots { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.k-shots figure:first-child { grid-column: span 2; }
.k-shots img { width: 100%; height: 240px; object-fit: cover; object-position: top; border-radius: 12px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.1); outline: 1px solid rgba(255,255,255,.1); }
.k-shots figure:not(:first-child) img { height: 210px; }
.k-shots figcaption { font-size: 12px; color: ${C.text3}; margin-top: 6px; }
.k-issues { list-style: none; counter-reset: i; }
.k-issues li { counter-increment: i; position: relative; padding: 0 0 15px 44px; font-size: 14px; line-height: 21px; color: ${C.text2}; }
.k-issues li b { color: ${C.text}; }
.k-issues li::before { content: counter(i); position: absolute; left: 0; top: 0; width: 26px; height: 26px; border-radius: 99px; background: rgba(242,85,90,.14); color: ${C.danger}; font-size: 13px; font-weight: 700; display: grid; place-items: center; }

/* principles */
.k-principles { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
.k-principle { background: ${C.ink850}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); border-radius: 24px; padding: 36px; min-height: 280px; }
.k-principle span { font-family: 'Bricolage Grotesque'; font-size: 56px; font-weight: 800; color: ${C.iris500}; opacity: .5; letter-spacing: -.03em; }
.k-principle h3 { font-family: 'Bricolage Grotesque'; font-size: 30px; letter-spacing: -.02em; margin: 14px 0 12px; }
.k-principle p { color: ${C.text2}; font-size: 16px; line-height: 25px; }

/* swatches */
.k-sws { display: grid; grid-template-columns: repeat(6, 1fr); gap: 16px; margin-bottom: 30px; }
.k-sws.four { grid-template-columns: repeat(3, 1fr); }
.k-sw .chip { height: 88px; border-radius: 14px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); display: flex; align-items: flex-end; padding: 10px 12px; margin-bottom: 10px; }
.k-sw .chip span { font-family: 'JetBrains Mono'; font-size: 11px; opacity: .85; }
.k-sw b { display: block; font-size: 13px; } .k-sw code { display: block; font-size: 11px; color: ${C.iris300}; margin-top: 2px; } .k-sw small { display: block; font-size: 11px; color: ${C.text3}; margin-top: 2px; }
.k-plats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.k-plat { background: ${C.ink850}; border-radius: 12px; padding: 14px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); }
.k-plat code { display: block; font-size: 11px; color: ${C.text3}; margin-top: 10px; }
.k-balance { display: flex; height: 56px; border-radius: 12px; overflow: hidden; box-shadow: inset 0 0 0 1px rgba(255,255,255,.1); }
.k-balance i { font-style: normal; font-size: 12px; display: flex; align-items: center; padding-left: 12px; white-space: nowrap; overflow: hidden; }

/* type */
.k-type-top { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 26px; }
.k-face { display: flex; gap: 18px; align-items: center; background: ${C.ink850}; border-radius: 18px; padding: 20px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.k-face > span { font-family: 'Bricolage Grotesque'; font-size: 64px; line-height: 1; font-weight: 700; width: 92px; text-align: center; }
.k-face b { font-size: 15px; } .k-face p { font-size: 12px; color: ${C.text3}; margin-top: 3px; } .k-face .sample { font-size: 17px; color: ${C.text}; margin-top: 8px; }
.disp { font-family: 'Bricolage Grotesque'; }
.k-scale-row { display: grid; grid-template-columns: 130px 170px 1fr 190px; align-items: center; padding: 7px 0; border-bottom: 1px solid rgba(255,255,255,.06); }
.k-scale-row .n { font-size: 13px; font-weight: 600; } .k-scale-row .spec { font-family: 'JetBrains Mono'; font-size: 11px; color: ${C.text3}; }
.k-scale-row .use { font-size: 12px; color: ${C.text3}; text-align: right; } .k-scale-row .ex { white-space: nowrap; overflow: hidden; }
.k-type-demo { background: ${C.ink850}; border-radius: 24px; padding: 32px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.k-type-sep { height: 1px; background: rgba(255,255,255,.07); margin: 22px 0; }
.k-type-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }

/* layout */
.k-spaces { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 32px; margin-bottom: 26px; }
.k-spaces div { display: grid; grid-template-columns: 220px 80px 1fr; align-items: center; font-size: 13px; }
.k-spaces i { height: 14px; background: ${C.iris600}; border-radius: 3px; display: block; } .k-spaces span { color: ${C.text3}; font-family: 'JetBrains Mono'; font-size: 12px; }
.k-spaces { grid-template-columns: 1fr; } .k-spaces div { grid-template-columns: 240px 90px 1fr; }
.k-grid-demo { position: relative; background: ${C.ink850}; border-radius: 12px; padding: 22px 40px 34px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.k-grid-demo .cont { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; }
.k-grid-demo .cont i { aspect-ratio: 2/3; background: rgba(116,121,246,.18); border: 1px dashed rgba(149,153,255,.5); border-radius: 6px; }
.k-grid-demo span { position: absolute; bottom: 10px; font-size: 11px; color: ${C.text3}; font-family: 'JetBrains Mono'; }
.k-grid-demo .l { left: 12px; } .k-grid-demo .r { right: 12px; } .k-grid-demo .c { left: 50%; transform: translateX(-50%); }
.k-radii, .k-elev { display: grid; grid-template-columns: repeat(7, 1fr); gap: 18px; margin-bottom: 34px; }
.k-elev { grid-template-columns: repeat(5, 1fr); }
.k-radii i, .k-elev i { display: block; height: 120px; background: ${C.ink800}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); margin-bottom: 12px; }
.k-elev i { border-radius: 16px; height: 130px; }
.k-radii b, .k-elev b { display: block; font-size: 13px; } .k-radii span, .k-elev span { font-size: 12px; color: ${C.text3}; }
.k-elev > div { background: ${C.ink900}; padding: 18px; border-radius: 18px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.04); }

/* icons & tags */
.k-icons { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 24px; }
.k-icons div { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 16px 0; border-radius: 12px; background: ${C.ink850}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); color: ${C.text}; }
.k-icons span { font-size: 11px; color: ${C.text3}; font-family: 'JetBrains Mono'; }
.k-tagrow { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; padding: 16px; background: #26262e url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='8' height='8' fill='%232c2c36'/%3E%3Crect x='8' y='8' width='8' height='8' fill='%232c2c36'/%3E%3C/svg%3E"); border-radius: 12px; margin-bottom: 6px; }
.k-tagrow + .k-h { margin-top: 18px; }

/* buttons page */
.k-btn-grid { display: grid; grid-template-columns: 110px repeat(6, 1fr); gap: 10px 14px; align-items: center; background: ${C.ink850}; border-radius: 20px; padding: 24px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.k-btn-grid .h { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: ${C.text3}; font-weight: 600; }
.k-btn-grid .left { color: ${C.text}; text-transform: none; letter-spacing: 0; font-size: 13px; }
.k-btn-grid .c-btn { padding: 0 16px; font-size: 13px; }
.k-stack { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
.k-lab { font-size: 11px; color: ${C.text3}; text-transform: uppercase; letter-spacing: .08em; font-weight: 600; margin-top: 6px; margin-bottom: 8px; }
.k-stack .k-lab { margin: 6px 0 0; }

/* card anatomy */
.k-card-anat { display: grid; grid-template-columns: 220px 330px 1fr; gap: 40px; align-items: start; margin-bottom: 26px; }
.k-anat { position: relative; }
.pin { position: absolute; width: 22px; height: 22px; border-radius: 99px; background: ${C.iris600}; color: #fff; font-size: 12px; font-weight: 700; display: grid; place-items: center; box-shadow: 0 0 0 3px ${C.ink900}; }
.p1 { left: -10px; top: 120px; } .p2 { left: 100px; top: -10px; } .p3 { right: -10px; top: 290px; } .p4 { right: -12px; top: 338px; } .p5 { right: -12px; top: 368px; }
.k-anat-list { list-style: none; counter-reset: a; } .k-anat-list li { counter-increment: a; position: relative; padding: 0 0 14px 34px; font-size: 13px; line-height: 19px; color: ${C.text2}; }
.k-anat-list li b { color: ${C.text}; display: block; } .k-anat-list li::before { content: counter(a); position: absolute; left: 0; top: 0; width: 22px; height: 22px; border-radius: 99px; background: ${C.iris600}; font-size: 12px; font-weight: 700; display: grid; place-items: center; color: #fff; }
.k-card-states { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; }

/* nav */
.k-screen { border-radius: 16px; overflow: hidden; box-shadow: 0 0 0 1px rgba(255,255,255,.1), 0 30px 80px -20px rgba(0,0,0,.9); background: ${C.ink900}; }
.k-screen.tall { height: 784px; margin: -8px auto 0; }
.k-screen.flat { box-shadow: 0 0 0 1px rgba(255,255,255,.1); }
.k-shot-page .k-title { font-size: 34px; line-height: 38px; margin-top: 14px; }
.k-shot-page .k-intro { font-size: 14px; line-height: 21px; margin-top: 6px; }
.k-shot-page .k-body { margin-top: 18px; }
.k-shot-page .k-screen.tall { height: 735px; }
.k-tabbar-wrap { width: 390px; background: ${C.ink850}; border-radius: 16px; overflow: hidden; box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); }
.k-phones { display: flex; justify-content: center; gap: 56px; }
.k-phone { background: #000; border-radius: 44px; padding: 8px; box-shadow: 0 0 0 1px rgba(255,255,255,.14), 0 30px 80px -20px rgba(0,0,0,.9); }
.k-phone-in { border-radius: 36px; overflow: hidden; position: relative; background: ${C.ink900}; }
.k-phone-caps { display: flex; justify-content: center; gap: 56px; margin-top: 18px; }
.k-phone-caps span { width: 320px; text-align: center; font-size: 13px; color: ${C.text3}; }

/* motion */
.k-durs > div { display: grid; grid-template-columns: 90px 1fr 70px 200px; gap: 14px; align-items: center; padding: 9px 0; border-bottom: 1px solid rgba(255,255,255,.06); font-size: 13px; }
.k-durs .bar { height: 8px; background: rgba(255,255,255,.06); border-radius: 99px; overflow: hidden; } .k-durs .bar i { display: block; height: 100%; background: ${C.iris500}; border-radius: 99px; }
.k-durs code { font-size: 12px; color: ${C.iris300}; } .k-durs .u { color: ${C.text3}; font-size: 12px; }
.k-curves { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.k-curve { background: ${C.ink850}; border-radius: 16px; padding: 18px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.k-curve b { display: block; font-size: 14px; margin-top: 10px; } .k-curve code { display: block; font-size: 11px; color: ${C.iris300}; margin: 3px 0 4px; } .k-curve span { font-size: 12px; color: ${C.text3}; }

/* wireframes */
.k-wire { display: flex; flex-direction: column; gap: 8px; background: ${C.ink850}; padding: 16px; border-radius: 18px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.k-wire .w { border: 1px dashed rgba(149,153,255,.45); background: rgba(116,121,246,.07); border-radius: 8px; padding: 10px 14px; font-size: 12px; color: ${C.text2}; }
.k-wire .h { padding: 7px 14px; } .k-wire .hero { height: 84px; border-radius: 18px; display: flex; align-items: center; } .k-wire .hero.sm { height: 90px; }
.k-wire .tall { height: 64px; } .k-wire .tb { background: rgba(116,121,246,.16); }
.k-wire .g { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; } .k-wire .g i { aspect-ratio: 2/3; background: rgba(255,255,255,.07); border-radius: 4px; }
.k-wire .g.small i { aspect-ratio: 2/2.4; }
.k-wire .split { display: grid; grid-template-columns: 2fr 1fr; gap: 8px; height: 80px; } .k-wire .split span { border: 1px dashed rgba(149,153,255,.35); border-radius: 6px; padding: 8px; }

/* copy */
.k-copy .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 8px; font-size: 13px; line-height: 18px; }
.k-copy span { display: flex; gap: 8px; padding: 10px 12px; border-radius: 10px; align-items: flex-start; }
.k-copy .ic { margin-top: 2px; }
.k-copy .old { background: rgba(242,85,90,.08); color: ${C.text3}; text-decoration: line-through; text-decoration-color: rgba(242,85,90,.5); } .k-copy .old .ic { color: ${C.danger}; }
.k-copy .new { background: rgba(61,214,140,.08); color: ${C.text}; } .k-copy .new .ic { color: ${C.success}; }
.k-code { background: ${C.ink950}; border-radius: 16px; padding: 22px 24px; font-size: 12px; line-height: 19px; color: ${C.text2}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); white-space: pre; }
.k-steps { list-style: none; counter-reset: s; } .k-steps li { counter-increment: s; position: relative; padding: 0 0 14px 40px; font-size: 13px; line-height: 20px; color: ${C.text2}; }
.k-steps li b { color: ${C.text}; } .k-steps li::before { content: counter(s); position: absolute; left: 0; top: -1px; width: 26px; height: 26px; border-radius: 99px; background: rgba(116,121,246,.18); color: ${C.iris300}; font-weight: 700; font-size: 12px; display: grid; place-items: center; }
.k-panel { background: ${C.ink900}; border-radius: 16px; padding: 18px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }

/* =========== PRODUCT COMPONENTS =========== */
.c-row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; } .c-row.tight { gap: 8px; }
.muted { color: ${C.text3}; font-size: 13px; } .sep { width: 1px; height: 14px; background: rgba(255,255,255,.18); }
.dot { margin: 0 6px; color: ${C.text4}; }
.c-logo { display: inline-flex; align-items: center; gap: 10px; }
.c-mark { display: grid; place-items: center; border-radius: 30%; background: linear-gradient(135deg, ${C.iris400}, ${C.iris700}); box-shadow: inset 0 1px 0 rgba(255,255,255,.35), 0 6px 16px -4px rgba(90,94,219,.6); color: #fff; }
.c-mark .ic { margin-left: 8%; }
.c-word { font-family: 'Bricolage Grotesque'; font-weight: 700; font-size: 19px; letter-spacing: -.02em; }
.c-eyebrow { display: flex; align-items: center; gap: 10px; font-size: 12px; line-height: 16px; letter-spacing: .08em; text-transform: uppercase; font-weight: 600; color: ${C.text2}; }
.c-eyebrow .bar { width: 22px; height: 2px; border-radius: 2px; background: ${C.iris400}; }
.t-dl { font-family: 'Bricolage Grotesque'; font-size: 48px; line-height: 52px; letter-spacing: -.025em; font-weight: 700; margin: 10px 0 8px; }
.t-h1 { font-family: 'Bricolage Grotesque'; font-size: 34px; line-height: 38px; letter-spacing: -.02em; font-weight: 700; margin-top: 8px; }
.t-h2 { font-family: 'Bricolage Grotesque'; font-size: 26px; line-height: 30px; letter-spacing: -.015em; font-weight: 700; margin: 6px 0 10px; }
.t-h3 { font-size: 19px; line-height: 26px; font-weight: 600; letter-spacing: -.01em; margin-bottom: 12px; }
.t-body2 { font-size: 15px; line-height: 24px; color: ${C.text2}; } .clamp { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; } .w560 { max-width: 560px; margin: 14px 0 22px; }

.c-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 44px; padding: 0 20px; border-radius: 999px; font-size: 14px; font-weight: 600; white-space: nowrap; transition: transform 100ms; }
.c-btn.sm { height: 36px; padding: 0 14px; font-size: 13px; } .c-btn.lg { height: 52px; padding: 0 26px; font-size: 15px; } .c-btn.grow { flex: 1; }
.c-btn.primary { background: #F5F5F7; color: ${C.ink900}; }
.c-btn.primary.is-hover { background: #fff; box-shadow: 0 8px 24px -6px rgba(255,255,255,.35); }
.c-btn.accent { background: ${C.iris600}; color: #fff; box-shadow: inset 0 1px 0 rgba(255,255,255,.2); } .c-btn.accent.is-hover { background: ${C.iris500}; }
.c-btn.secondary { background: rgba(255,255,255,.08); color: ${C.text}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.1); } .c-btn.secondary.is-hover { background: rgba(255,255,255,.13); }
.c-btn.ghost { color: ${C.text2}; } .c-btn.ghost.is-hover { background: rgba(255,255,255,.06); color: ${C.text}; }
.c-btn.danger { background: rgba(242,85,90,.14); color: #FF8A8E; box-shadow: inset 0 0 0 1px rgba(242,85,90,.3); } .c-btn.danger.is-hover { background: rgba(242,85,90,.22); }
.c-btn.is-press { transform: scale(.97); filter: brightness(.92); }
.c-btn.is-focus { box-shadow: 0 0 0 2px ${C.ink850}, 0 0 0 4px ${C.iris400}; }
.c-btn.is-disabled { opacity: .4; }
.c-spin { width: 15px; height: 15px; border-radius: 99px; border: 2px solid currentColor; border-right-color: transparent; opacity: .8; }
.c-iconbtn { width: 44px; height: 44px; border-radius: 999px; display: grid; place-items: center; background: rgba(255,255,255,.06); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); color: ${C.text}; flex: none; }
.c-iconbtn.sm { width: 36px; height: 36px; } .c-iconbtn.lg { width: 52px; height: 52px; } .c-iconbtn.glass { background: rgba(0,0,0,.5); backdrop-filter: blur(8px); }

.c-input { display: flex; align-items: center; gap: 10px; height: 44px; padding: 0 16px; border-radius: 999px; background: ${C.ink700}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); color: ${C.text3}; font-size: 14px; }
.c-input .val { color: ${C.text}; flex: 1; } .c-input .ph { flex: 1; }
.c-input.is-focus { box-shadow: inset 0 0 0 1px rgba(255,255,255,.08), 0 0 0 2px ${C.ink900}, 0 0 0 4px ${C.iris400}; background: ${C.ink800}; }
.c-input.xl { height: 56px; padding: 0 22px; font-size: 16px; } .c-input.w280 { width: 280px; } .c-input.w360 { width: 360px; } .c-input.w480 { width: 480px; } .c-input.w640 { width: 640px; margin-top: 26px; }
.c-clear { width: 22px; height: 22px; border-radius: 99px; background: rgba(255,255,255,.1); display: grid; place-items: center; color: ${C.text2}; }
.c-seg { display: inline-flex; padding: 4px; border-radius: 999px; background: ${C.ink800}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.c-seg button { height: 36px; padding: 0 16px; border-radius: 999px; font-size: 14px; font-weight: 500; color: ${C.text2}; white-space: nowrap; }
.c-seg button.on { background: #F5F5F7; color: ${C.ink900}; font-weight: 600; box-shadow: 0 2px 8px rgba(0,0,0,.4); }
.c-seg em { font-style: normal; font-size: 12px; margin-left: 6px; color: ${C.text3}; font-variant-numeric: tabular-nums; } .c-seg button.on em { color: #6b6b76; }
.c-seg.sm button { height: 30px; padding: 0 12px; font-size: 13px; } .c-seg.full { display: flex; } .c-seg.full button { flex: 1; }
.c-select { display: inline-flex; gap: 8px; align-items: center; height: 44px; padding: 0 14px 0 18px; border-radius: 999px; background: ${C.ink700}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); font-size: 14px; font-weight: 500; }
.c-menu { background: ${C.ink800}; border-radius: 16px; padding: 6px; width: 200px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.1), 0 24px 48px -12px rgba(0,0,0,.8); font-size: 14px; }
.c-menu div { padding: 9px 12px 9px 34px; border-radius: 10px; color: ${C.text2}; position: relative; } .c-menu div.on { background: rgba(255,255,255,.06); color: ${C.text}; } .c-menu .ic { position: absolute; left: 11px; top: 11px; color: ${C.iris400}; }
.c-toggle { width: 44px; height: 26px; border-radius: 99px; background: ${C.ink600}; position: relative; display: inline-block; } .c-toggle i { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 99px; background: ${C.text2}; }
.c-toggle.on { background: ${C.iris600}; } .c-toggle.on i { left: 21px; background: #fff; }
.c-check { width: 22px; height: 22px; border-radius: 7px; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.3); display: grid; place-items: center; } .c-check.on { background: ${C.iris600}; box-shadow: none; color: #fff; }

.c-plat { display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 8px 0 7px; border-radius: 6px; background: rgba(10,10,14,.6); backdrop-filter: blur(8px); box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); font-size: 11px; font-weight: 600; color: #fff; white-space: nowrap; }
.c-plat i { width: 6px; height: 6px; border-radius: 99px; }
.c-imdb { display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 7px 0 3px; border-radius: 6px; background: rgba(10,10,14,.72); backdrop-filter: blur(8px); font-size: 12px; font-weight: 700; color: #fff; font-variant-numeric: tabular-nums; }
.c-imdb b { background: ${C.imdb}; color: #000; font-size: 9px; font-weight: 800; padding: 2px 4px; border-radius: 3px; letter-spacing: -.02em; }
.c-imdb.big { height: 26px; font-size: 14px; background: transparent; backdrop-filter: none; padding-left: 0; } .c-imdb.big b { font-size: 10px; padding: 3px 5px; }
.c-tmdb { display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 7px; border-radius: 6px; background: rgba(10,10,14,.72); font-size: 12px; font-weight: 700; } .c-tmdb .ic { color: ${C.text2}; }
.c-tag { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 9px; border-radius: 6px; font-size: 12px; font-weight: 600; background: rgba(255,255,255,.07); color: ${C.text2}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); white-space: nowrap; }
.c-tag.tamil { color: ${C.tamil}; background: rgba(45,212,191,.08); box-shadow: inset 0 0 0 1px rgba(45,212,191,.35); }
.c-tag.tamil.solid { background: ${C.tamil}; color: #04201C; box-shadow: none; }
.c-tag.warn { color: ${C.warning}; background: rgba(245,165,36,.1); box-shadow: inset 0 0 0 1px rgba(245,165,36,.3); }
.c-tag.accent { color: ${C.iris300}; background: rgba(116,121,246,.14); box-shadow: inset 0 0 0 1px rgba(149,153,255,.3); }
.t-dub { color: ${C.tamil}; font-weight: 500; }

.c-card { min-width: 0; }
.c-poster { position: relative; aspect-ratio: 2/3; border-radius: 12px; overflow: hidden; background: ${C.ink800}; box-shadow: 0 0 0 1px rgba(255,255,255,.07); }
.c-poster img { width: 100%; height: 100%; object-fit: cover; }
.c-poster::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,.35), transparent 22%, transparent 72%, rgba(0,0,0,.55)); border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); }
.c-poster-top { position: absolute; top: 8px; left: 8px; z-index: 1; } .c-poster-bot { position: absolute; right: 8px; bottom: 8px; z-index: 1; }
.c-card-title { font-size: 14px; line-height: 20px; font-weight: 600; margin-top: 10px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.c-card-meta { font-size: 12.5px; line-height: 18px; color: ${C.text3}; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.c-card.is-hover { transform: translateY(-4px); } .c-card.is-hover .c-poster { box-shadow: 0 0 0 2px ${C.ink900}, 0 0 0 4px ${C.iris400}, 0 18px 36px -10px rgba(0,0,0,.8); } .c-card.is-hover img { transform: scale(1.04); }
.c-skel { background: linear-gradient(100deg, ${C.ink800} 30%, ${C.ink700} 50%, ${C.ink800} 70%); background-size: 200% 100%; background-position: 30% 0; }
.c-skel.line { height: 12px; border-radius: 6px; margin-top: 12px; width: 85%; } .c-skel.line.short { width: 55%; margin-top: 8px; }
.c-noposter { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; padding: 16px; color: ${C.text4}; background: linear-gradient(160deg, ${C.ink700}, ${C.ink800}); }
.c-noposter span { font-family: 'Bricolage Grotesque'; font-size: 15px; font-weight: 700; color: ${C.text2}; }

.c-grid { display: grid; gap: 28px 20px; } .c-grid.g7 { grid-template-columns: repeat(7, 1fr); } .c-grid.g6 { grid-template-columns: repeat(6, 1fr); gap: 14px; } .c-grid.g2 { grid-template-columns: 1fr 1fr; gap: 18px 12px; }
.c-section-head { display: flex; align-items: baseline; justify-content: space-between; margin: 36px 0 18px; padding-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,.07); }
.c-section-head h3 { font-family: 'Bricolage Grotesque'; font-size: 26px; line-height: 32px; font-weight: 700; letter-spacing: -.015em; }
.c-section-head h3 span { font-family: Inter; font-size: 14px; font-weight: 500; color: ${C.text3}; margin-left: 10px; font-variant-numeric: tabular-nums; }
.c-section-head p { font-size: 13px; color: ${C.text3}; }

.c-app { position: relative; background: radial-gradient(1000px 380px at 50% -120px, rgba(116,121,246,.16), transparent 70%), ${C.ink900}; min-height: 1300px; }
.c-header { height: 64px; display: flex; align-items: center; gap: 40px; padding: 0 80px; border-bottom: 1px solid rgba(255,255,255,.06); background: rgba(12,12,16,.8); }
.c-nav { display: flex; gap: 4px; } .c-nav a { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; font-size: 14px; font-weight: 500; color: ${C.text2}; }
.c-nav a .ic { color: ${C.text3}; } .c-nav a.on { background: rgba(255,255,255,.08); color: ${C.text}; } .c-nav a.on .ic { color: ${C.iris400}; }
.c-header-right { margin-left: auto; }
.c-main { padding: 32px 80px 60px; } .c-main.narrow { max-width: 1040px; margin: 0 auto; padding: 48px 0; }
.c-footer { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 18px 20px; background: ${C.ink850}; border-radius: 14px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.c-footer p { font-size: 12px; color: ${C.text3}; max-width: 360px; text-align: right; } .c-footer .c-word { font-size: 15px; }
.c-tabbar { height: 64px; display: grid; grid-template-columns: repeat(3, 1fr); background: rgba(18,18,23,.92); backdrop-filter: blur(16px); border-top: 1px solid rgba(255,255,255,.07); }
.c-tabbar a { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 11px; font-weight: 600; color: ${C.text3}; }
.c-tabbar a.on { color: ${C.text}; } .c-tabbar a.on .ic { color: ${C.iris400}; }
.c-tabbar.abs { position: absolute; left: 0; right: 0; bottom: 0; height: 78px; padding-bottom: 14px; z-index: 5; }

.c-hero { position: relative; height: 560px; border-radius: 32px; overflow: hidden; box-shadow: 0 0 0 1px rgba(255,255,255,.08), 0 40px 80px -30px rgba(0,0,0,.9); }
.c-hero-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.c-hero-shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(8,8,11,.94) 0%, rgba(8,8,11,.7) 42%, rgba(8,8,11,.15) 100%), linear-gradient(0deg, rgba(8,8,11,.9), transparent 55%); }
.c-hero-inner { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 470px; gap: 48px; align-items: end; padding: 52px; }
.c-hero-title { font-family: 'Bricolage Grotesque'; font-size: 64px; line-height: 64px; letter-spacing: -.03em; font-weight: 800; margin: 14px 0 16px; }
.c-hero-meta { display: flex; align-items: center; gap: 12px; font-size: 14px; color: ${C.text2}; } .c-hero-meta span { display: inline-flex; gap: 6px; align-items: center; }
.c-hero-text { font-size: 16px; line-height: 25px; color: ${C.text2}; max-width: 540px; margin: 16px 0 26px; }
.c-hero-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; align-items: end; }
.c-hcard { position: relative; aspect-ratio: 2/3; border-radius: 16px; overflow: hidden; opacity: .72; box-shadow: 0 0 0 1px rgba(255,255,255,.1); }
.c-hcard img { width: 100%; height: 100%; object-fit: cover; } .c-hcard::after { content: ''; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(0,0,0,.85), transparent 55%); }
.c-hcard.on { opacity: 1; transform: translateY(-10px); box-shadow: 0 0 0 2px #fff, 0 24px 40px -12px rgba(0,0,0,.9); }
.c-hcard .num { position: absolute; top: 10px; left: 12px; z-index: 1; font-family: 'Bricolage Grotesque'; font-weight: 800; font-size: 22px; text-shadow: 0 2px 8px rgba(0,0,0,.6); }
.c-hcard .cap { position: absolute; left: 12px; right: 10px; bottom: 12px; z-index: 1; } .c-hcard small { display: block; font-size: 10px; color: ${C.text2}; text-transform: uppercase; letter-spacing: .06em; } .c-hcard b { font-size: 13px; line-height: 17px; display: block; margin-top: 2px; }
.c-hero-ctrl { display: flex; align-items: center; gap: 12px; margin-top: 24px; }
.c-progress { flex: 1; height: 3px; background: rgba(255,255,255,.15); border-radius: 99px; overflow: hidden; margin: 0 8px; } .c-progress i { display: block; height: 100%; background: #fff; border-radius: 99px; }
.c-slide { font-family: 'Bricolage Grotesque'; font-size: 40px; font-weight: 800; letter-spacing: -.03em; font-variant-numeric: tabular-nums; } .c-slide small { font-size: 16px; color: ${C.text3}; font-weight: 600; margin-left: 2px; }
.c-titlerow { display: flex; justify-content: space-between; align-items: flex-end; margin: 56px 0 22px; }
.c-updated { display: flex; align-items: center; gap: 12px; font-size: 13px; color: ${C.text3}; }
.c-toolbar { display: flex; gap: 12px; align-items: center; padding: 10px; border-radius: 999px; background: rgba(18,18,23,.85); box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.c-toolbar .grow { flex: 1; } .c-toolbar .c-input { background: ${C.ink800}; }

.c-scrim { position: absolute; inset: 0; background: rgba(7,7,10,.72); z-index: 8; }
.c-sheet { position: absolute; top: 0; right: 0; bottom: 0; width: 520px; background: ${C.ink850}; z-index: 9; box-shadow: inset 1px 0 0 rgba(255,255,255,.08), -32px 0 80px -16px rgba(0,0,0,.9); }
.c-sheet-art { position: relative; height: 260px; } .c-sheet-art img { width: 100%; height: 100%; object-fit: cover; }
.c-sheet-art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(0deg, ${C.ink850}, transparent 70%); } .c-sheet-art .c-iconbtn { position: absolute; top: 16px; right: 16px; z-index: 1; }
.c-sheet-body { padding: 0 32px 32px; margin-top: -90px; position: relative; z-index: 1; }
.c-sheet-head { display: flex; gap: 20px; align-items: flex-end; margin-bottom: 22px; } .c-sheet-poster { width: 118px; aspect-ratio: 2/3; object-fit: cover; border-radius: 12px; box-shadow: 0 0 0 1px rgba(255,255,255,.12), 0 16px 32px -8px rgba(0,0,0,.8); flex: none; }
.c-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; } .c-facts div { background: rgba(255,255,255,.04); border-radius: 12px; padding: 12px 14px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); }
.c-facts dt { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: ${C.text3}; font-weight: 600; } .c-facts dd { font-size: 14px; font-weight: 600; margin-top: 4px; }
.c-facts.col { grid-template-columns: 1fr; margin-top: 18px; }
.c-hint { display: flex; gap: 7px; align-items: center; font-size: 12px; color: ${C.text3}; margin-top: 12px; }
.c-label { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: ${C.text3}; font-weight: 600; margin: 24px 0 10px; }

.c-toast { display: inline-flex; align-items: center; gap: 10px; height: 44px; padding: 0 18px 0 14px; border-radius: 999px; background: ${C.ink800}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.1), 0 24px 48px -12px rgba(0,0,0,.8); font-size: 13px; font-weight: 500; }
.c-toast .ic { color: ${C.success}; } .c-toast.err .ic { color: ${C.warning}; }
.c-empty { text-align: center; padding: 34px 28px; border-radius: 20px; background: ${C.ink850}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.c-empty .c-row { justify-content: center; } .c-empty h4 { font-size: 18px; margin: 14px 0 6px; } .c-empty p { color: ${C.text2}; font-size: 14px; margin-bottom: 18px; }
.c-empty-ic { width: 60px; height: 60px; border-radius: 99px; display: inline-grid; place-items: center; background: rgba(116,121,246,.12); color: ${C.iris300}; }
.c-empty.err .c-empty-ic { background: rgba(242,85,90,.12); color: #FF8A8E; }

.c-intro { text-align: center; display: flex; flex-direction: column; align-items: center; padding: 40px 0 10px; }
.c-intro.left { text-align: left; align-items: flex-start; padding-top: 0; } .c-intro.left .c-input { width: 100%; margin-top: 24px; }
.c-suggest { margin-top: 16px; }
.c-resbar { display: flex; justify-content: space-between; align-items: center; margin: 28px 0 14px; font-size: 14px; color: ${C.text2}; } .c-resbar b { color: ${C.text}; }
.c-results { display: flex; flex-direction: column; gap: 10px; }
.c-result { display: grid; grid-template-columns: 72px 1fr auto; gap: 20px; align-items: center; padding: 12px; border-radius: 16px; background: ${C.ink850}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.c-result img { width: 72px; aspect-ratio: 2/3; border-radius: 8px; object-fit: cover; } .c-result h4 { font-size: 16px; } .c-result .c-row { margin-top: 10px; }
.c-result-side { display: flex; flex-direction: column; align-items: flex-end; gap: 12px; padding-right: 8px; }
.c-title-hero { position: relative; height: 560px; } .c-title-hero > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.c-title-in { position: absolute; left: 80px; right: 80px; bottom: 48px; display: flex; gap: 40px; align-items: flex-end; }
.c-title-poster { width: 220px; aspect-ratio: 2/3; border-radius: 16px; object-fit: cover; box-shadow: 0 0 0 1px rgba(255,255,255,.14), 0 30px 60px -16px rgba(0,0,0,.9); }
.c-title-cols { display: grid; grid-template-columns: 1fr 380px; gap: 48px; }
.c-provs { display: flex; flex-direction: column; gap: 10px; }
.c-prov { display: grid; grid-template-columns: 48px 1fr auto; gap: 16px; align-items: center; padding: 14px 16px; border-radius: 16px; background: ${C.ink850}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.c-prov-logo { width: 48px; height: 48px; border-radius: 12px; display: grid; place-items: center; font-family: 'Bricolage Grotesque'; font-weight: 800; font-size: 22px; color: #fff; }
.c-prov b { display: block; font-size: 15px; } .c-prov small { font-size: 13px; color: ${C.text3}; }
.c-audio-card { margin-top: 28px; padding: 24px; border-radius: 24px; background: ${C.ink850}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.c-audio-head { display: flex; gap: 18px; align-items: center; margin-bottom: 20px; } .c-audio-head img { width: 64px; aspect-ratio: 2/3; border-radius: 8px; object-fit: cover; } .c-audio-head .t-h3 { margin-bottom: 2px; }
.c-verdict { margin-left: auto; display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; background: rgba(45,212,191,.12); color: ${C.tamil}; font-weight: 600; font-size: 14px; box-shadow: inset 0 0 0 1px rgba(45,212,191,.35); }
.c-audio-card .k-table td:first-child { width: 160px; }

/* mobile */
.c-mapp { position: relative; height: 100%; background: ${C.ink900}; overflow: hidden; }
.c-mheader { height: 56px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; margin-top: 30px; }
.c-mhero { position: relative; height: 470px; margin: 4px 12px 0; border-radius: 24px; overflow: hidden; } .c-mhero > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.c-mhero .in { position: absolute; left: 20px; right: 20px; bottom: 20px; } .c-mhero h2 { font-family: 'Bricolage Grotesque'; font-size: 36px; line-height: 38px; letter-spacing: -.025em; font-weight: 800; margin: 10px 0 10px; }
.c-mhero .c-row { margin-top: 14px; } .c-mhero .c-btn { flex: 1; }
.c-dots { display: flex; gap: 6px; justify-content: center; margin-top: 18px; } .c-dots i { width: 6px; height: 6px; border-radius: 99px; background: rgba(255,255,255,.3); } .c-dots i.on { width: 22px; background: #fff; }
.c-mpad { padding: 4px 16px 0; } .c-mpad .c-section-head { margin-top: 14px; } .c-mpad .c-section-head h3 { font-size: 22px; }
.c-mtool { display: flex; flex-direction: column; gap: 10px; padding: 4px 16px 8px; } .c-mtool .c-row { justify-content: space-between; }
.c-msheet { position: absolute; left: 0; right: 0; bottom: 0; z-index: 9; background: ${C.ink850}; border-radius: 28px 28px 0 0; padding: 12px 20px 36px; box-shadow: inset 0 1px 0 rgba(255,255,255,.1), 0 -20px 60px rgba(0,0,0,.7); }
.c-msheet .handle { display: block; width: 40px; height: 5px; border-radius: 99px; background: rgba(255,255,255,.2); margin: 0 auto 18px; }
.c-msheet .c-sheet-poster { width: 84px; } .c-msheet .t-h3 { margin-bottom: 8px; }
.c-mpad .c-input.xl { margin-top: 16px; } .t-body2.sm { font-size: 14px; line-height: 21px; margin-top: 4px; }
.c-resbar.m { margin: 18px 0 10px; }
.c-result.m { grid-template-columns: 52px 1fr 18px; gap: 12px; padding: 10px; border-radius: 14px; } .c-result.m img { width: 52px; } .c-result.m h4 { font-size: 14px; line-height: 19px; } .c-result.m .c-row { margin-top: 6px; } .c-result.m > .ic { color: ${C.text3}; }
.c-mtitle { position: relative; height: 300px; } .c-mtitle > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .c-mtitle .back { position: absolute; top: 48px; left: 16px; z-index: 1; }
.c-mtitle .c-hero-shade { background: linear-gradient(0deg, ${C.ink900}, rgba(12,12,16,.2) 70%); }
.c-mpad.up { margin-top: -120px; position: relative; z-index: 1; } .c-mpad.up .c-sheet-poster { width: 96px; } .c-mpad.up .c-prov { padding: 10px 12px; grid-template-columns: 40px 1fr auto; } .c-mpad.up .c-prov-logo { width: 40px; height: 40px; font-size: 18px; } .c-mpad.up .c-label { margin: 20px 0 8px; }
.c-audio-card.m { padding: 16px; margin-top: 18px; border-radius: 20px; } .c-audio-card.m .c-audio-head { margin-bottom: 14px; } .c-audio-card.m .c-audio-head img { width: 48px; }
.c-verdict.block { display: flex; margin: 0 0 14px; justify-content: center; }
.c-mplat { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 12px 0; border-top: 1px solid rgba(255,255,255,.07); }
.k-thumb { display: grid; grid-template-columns: 170px 1fr; gap: 28px; align-items: start; margin-bottom: 8px; }
.k-thumb-phone { height: 300px; border-radius: 28px; overflow: hidden; display: grid; grid-template-rows: 1fr 1fr 1.2fr; box-shadow: 0 0 0 6px #000, 0 0 0 7px rgba(255,255,255,.14); margin: 7px; }
.k-thumb-phone .z { display: grid; place-items: center; text-align: center; font-size: 11px; font-weight: 600; padding: 8px; }
.k-thumb-phone .hard { background: rgba(242,85,90,.16); color: #FF8A8E; } .k-thumb-phone .ok { background: rgba(245,165,36,.14); color: ${C.warning}; } .k-thumb-phone .easy { background: rgba(61,214,140,.16); color: ${C.success}; }
`;

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>CineSearch UI Kit</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Noto+Sans+Tamil:wght@400;600&display=block" rel="stylesheet">
<style>${css}</style></head><body>${pages.join('\n')}</body></html>`;

const htmlPath = path.join(here, 'ui-kit.html');
await writeFile(htmlPath, html);
console.log(`wrote ui-kit.html (${pages.length} pages)`);

const browser = await chromium.launch({ channel: 'msedge' });
const pg = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await pg.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle', timeout: 180000 });
await pg.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => (i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })))); });
const fontsOk = await pg.evaluate(async () => { await Promise.all(['700 20px "Bricolage Grotesque"', '400 16px Inter', '600 16px Inter', '400 12px "JetBrains Mono"'].map(f => document.fonts.load(f))); return ['700 20px "Bricolage Grotesque"', '400 16px Inter', '400 12px "JetBrains Mono"'].every(f => document.fonts.check(f)); });
if (!fontsOk) { console.error('Web fonts did not load; not writing the PDF. Check the connection and run again.'); await browser.close(); process.exit(1); }
const broken = await pg.$$eval('img', is => is.filter(i => !i.naturalWidth).map(i => i.src));
if (broken.length) console.log('broken images:', broken.length, broken.slice(0, 3));
// overflow check: anything spilling past a page's bottom margin
const overflow = await pg.$$eval('.k-page', ps => ps.map((p, n) => { const b = p.querySelector('.k-body'); return b && b.getBoundingClientRect().bottom > p.getBoundingClientRect().bottom - 60 ? n + 1 : 0; }).filter(Boolean));
if (overflow.length) console.log('pages whose body runs into the footer:', overflow.join(', '));
if (process.argv.includes('--png')) {
  const els = await pg.$$('.k-page');
  for (let n = 0; n < els.length; n++) await els[n].screenshot({ path: path.join(process.argv[process.argv.indexOf('--png') + 1], `p${String(n + 1).padStart(2, '0')}.png`) });
}
await pg.pdf({ path: path.join(here, 'CineSearch-UI-Kit.pdf'), preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log('wrote CineSearch-UI-Kit.pdf');
