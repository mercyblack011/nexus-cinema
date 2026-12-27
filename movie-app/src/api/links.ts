// Player and Download links. They are set on the admin page and read from /api/links;
// until that answers (or when it has nothing saved) the defaults below are used.
import { useSyncExternalStore } from 'react';

export interface Links {
  /** Movie player. Tokens: {tmdb_id}, {imdb_id}, {type} */
  playerMovie: string;
  /** Series player. Tokens: {tmdb_id}, {imdb_id}, {type}, {season}, {episode} */
  playerTv: string;
  /** Download link: everything before the title (the title is added at the end, spaces become +) */
  download: string;
}

export const DEFAULT_LINKS: Links = {
  playerMovie: 'https://test/embed/movie/{tmdb_id}',
  playerTv: 'https://test/embed/tv/{tmdb_id}/{season}/{episode}',
  download: 'https://test/search/?q=',
};

let current: Links = DEFAULT_LINKS;
const listeners = new Set<() => void>();
const set = (next: Links) => { current = next; listeners.forEach(l => l()); };

let started = false;
export function loadLinks(): void {
  if (started) return;
  started = true;
  fetch('/api/links', { cache: 'no-store' })
    .then(r => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null))
    .then((saved: Partial<Links> | null) => { if (saved) set({ ...DEFAULT_LINKS, ...saved }); })
    .catch(() => { /* keep the defaults */ });
}

/** Current links; the component re-renders when the saved ones arrive. */
export function useLinks(): Links {
  loadLinks();
  return useSyncExternalStore(
    cb => { listeners.add(cb); return () => listeners.delete(cb); },
    () => current,
  );
}

/** Saves links (admin page). Throws with the server's message on failure. */
export async function saveLinks(links: Links): Promise<Links> {
  const r = await fetch('/api/links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(links),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || `Save failed (${r.status})`);
  const next = { ...DEFAULT_LINKS, ...body };
  set(next);
  return next;
}
