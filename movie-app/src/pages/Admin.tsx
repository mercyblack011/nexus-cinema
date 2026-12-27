import { useEffect, useState, type FormEvent } from 'react';
import { Check, AlertCircle, RotateCcw } from 'lucide-react';
import { useLinks, saveLinks, DEFAULT_LINKS, type Links } from '../api/links';

// Hidden admin page (/mercyblack011): change the Watch player links and the Download link.
// Not in the menu and kept out of search engines. No password, by the owner's choice.

const FIELDS: { key: keyof Links; label: string; hint: string }[] = [
  { key: 'playerMovie', label: 'Watch player: movies', hint: 'Tokens: {tmdb_id}, {imdb_id}' },
  { key: 'playerTv', label: 'Watch player: series', hint: 'Tokens: {tmdb_id}, {imdb_id}, {season}, {episode}' },
  { key: 'download', label: 'Download link (New on OTT)', hint: 'Everything before the title. The title is added at the end.' },
];

export default function Admin() {
  const live = useLinks();
  const [form, setForm] = useState<Links>(live);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  // Fill the form with the saved links once they load, unless you already started typing
  useEffect(() => { if (!touched) setForm(live); }, [live, touched]);

  // Keep this page out of search engines
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      await saveLinks(form);
      setTouched(false);
      setStatus({ ok: true, text: 'Saved. The site and the app use the new links now.' });
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ui-page w-full max-w-[720px] mx-auto px-4 sm:px-8 pt-[88px] md:pt-28 pb-32 md:pb-20">
      <h1 className="text-2xl font-bold text-txt">Links</h1>
      <p className="mt-1 text-sm text-txt-3">Changes apply to everyone as soon as you save.</p>

      <form onSubmit={onSave} className="ui-panel mt-6 rounded-[20px] p-5 sm:p-7 flex flex-col gap-5">
        {FIELDS.map(({ key, label, hint }) => (
          <label key={key} className="flex flex-col gap-2">
            <span className="ui-label">{label}</span>
            <span className="ui-input">
              <input
                type="url"
                required
                spellCheck={false}
                autoComplete="off"
                value={form[key]}
                onChange={e => { setTouched(true); setForm({ ...form, [key]: e.target.value }); }}
              />
            </span>
            <span className="text-xs text-txt-3">{hint}</span>
          </label>
        ))}

        {status && (
          <p role="status" className={`flex items-center gap-2 text-sm ${status.ok ? 'text-tamil' : 'text-[#FF8A8E]'}`}>
            {status.ok ? <Check size={16} /> : <AlertCircle size={16} />}
            {status.text}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={busy} className="ui-btn ui-btn-primary">
            {busy ? 'Saving…' : 'Save links'}
          </button>
          <button type="button" className="ui-btn ui-btn-secondary" onClick={() => { setTouched(true); setForm(live); setStatus(null); }}>
            <RotateCcw size={16} />
            Undo changes
          </button>
        </div>
        <p className="text-xs text-txt-3">Built-in defaults if nothing is saved: {DEFAULT_LINKS.playerMovie}</p>
      </form>
    </div>
  );
}
