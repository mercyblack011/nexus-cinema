import { useState, type ReactNode } from 'react';
import { Check, X, ExternalLink, Info, Film, Tv, HelpCircle } from 'lucide-react';
import { IMG, isTamil, langName, formatDay, verdictOf, type PlatformRow, type Report, type Verdict } from '../api/audio';

// ---------- pieces ----------

export function Thumb({ path, type, className }: { path: string | null | undefined; type: 'movie' | 'tv'; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!path || failed)
    return <div className={`grid place-items-center bg-gradient-to-br from-ink-700 to-ink-800 text-txt-4 ${className}`}>{type === 'tv' ? <Tv size={20} /> : <Film size={20} />}</div>;
  return <img src={`${IMG}w185${path}`} alt="" loading="lazy" onError={() => setFailed(true)} className={`object-cover bg-ink-800 ${className}`} />;
}

export function PlatformChip({ name, color }: { name: string; color: string }) {
  return (
    <span className="ui-plat">
      <i style={{ backgroundColor: color }} />
      {name}
    </span>
  );
}

export function AudioTags({ row }: { row: PlatformRow }) {
  if (row.audios === null) return <span className="ui-tag ui-tag-warn">Unknown</span>;
  if (row.audios.length === 0) return <span className="text-[13px] text-txt-3">No audio data</span>;
  return (
    <>
      {[...row.audios]
        .sort((a, b) => Number(isTamil(b)) - Number(isTamil(a)))
        .map(a => (
          <span key={a} className={`ui-tag ${isTamil(a) ? 'ui-tag-tamil' : ''}`}>
            {langName(a)}
          </span>
        ))}
    </>
  );
}

const VERDICT: Record<Verdict, { text: string; cls: string; icon: ReactNode }> = {
  original: { text: 'Made in Tamil', cls: 'bg-tamil text-[#04201C] shadow-none', icon: <Check size={16} strokeWidth={2.5} /> },
  yes: { text: 'Tamil audio available', cls: 'bg-tamil/12 text-tamil shadow-[inset_0_0_0_1px_rgba(45,212,191,0.35)]', icon: <Check size={16} strokeWidth={2.5} /> },
  no: { text: 'No Tamil audio', cls: 'bg-danger/12 text-[#FF8A8E] shadow-[inset_0_0_0_1px_rgba(242,85,90,0.3)]', icon: <X size={16} strokeWidth={2.5} /> },
  unknown: { text: 'Audio unknown', cls: 'bg-warning/10 text-warning shadow-[inset_0_0_0_1px_rgba(245,165,36,0.3)]', icon: <HelpCircle size={16} strokeWidth={2.5} /> },
  none: { text: 'Not streaming in India', cls: 'bg-white/[0.07] text-txt-2 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]', icon: <Info size={16} strokeWidth={2.5} /> },
};

export function VerdictPill({ v, block = false }: { v: Verdict; block?: boolean }) {
  const s = VERDICT[v];
  return (
    <span className={`items-center justify-center gap-2 h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap ${block ? 'flex w-full' : 'inline-flex'} ${s.cls}`}>
      {s.icon}
      {s.text}
    </span>
  );
}

export function ReportCard({ r }: { r: Report }) {
  const v = verdictOf(r);
  const meta = [r.type === 'tv' ? 'Series' : 'Movie', r.year, r.originalLanguage && `${langName(r.originalLanguage)} original`].filter(Boolean).join(' · ');
  return (
    <div className="ui-enter">
      <div className="ui-panel mt-7 rounded-[20px] sm:rounded-3xl p-4 sm:p-6">
        <div className="flex items-center gap-4 sm:gap-[18px] mb-4 sm:mb-5">
          <Thumb path={r.posterPath} type={r.type} className="w-12 sm:w-16 aspect-[2/3] rounded-lg shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[19px] leading-[26px] font-semibold tracking-[-0.01em] text-txt">{r.title}</h2>
            <p className="mt-0.5 text-[12.5px] leading-[18px] text-txt-3">{meta}</p>
          </div>
          <span className="hidden sm:block">
            <VerdictPill v={v} />
          </span>
        </div>
        <div className="sm:hidden mb-3.5">
          <VerdictPill v={v} block />
        </div>

        <PlatformTable rows={r.rows} tamilAbroad={r.tamilAbroad} />
      </div>

      <dl className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          ['On OTT in India', formatDay(r.ottDate)],
          ['Original language', langName(r.originalLanguage) || '–'],
          ['Genre', r.genres.join(', ') || '–'],
        ].map(([k, val]) => (
          <div key={k} className="rounded-xl bg-white/[0.04] px-3.5 py-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] last:col-span-2 sm:last:col-span-1">
            <dt className="ui-label">{k}</dt>
            <dd className="mt-1 text-sm font-semibold text-txt">{val}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-txt-3">
        <Info size={13} className="shrink-0 mt-[3px]" />
        Audio tracks from Streaming Availability, which doesn't cover Sun NXT or aha yet; those rows show "Unknown". Links open the official platform.
      </p>
    </div>
  );
}

/** Official Indian platforms with their audio tracks and an Open link to each service */
/** stacked: always one block per platform (for narrow side panels) */
export function PlatformTable({ rows, tamilAbroad, stacked = false }: { rows: PlatformRow[]; tamilAbroad: boolean; stacked?: boolean }) {
  return (
    <>
    {rows.length === 0 ? (
      <p className="py-4 border-t border-white/[0.07] text-sm text-txt-2">
        No Indian streaming service lists this title yet.
        {tamilAbroad && ' It has a Tamil audio track on a service outside India.'}
      </p>
    ) : (
      <>
        {/* Desktop: table */}
        <table className={`${stacked ? 'hidden' : 'hidden sm:table'} w-full text-[13px] border-collapse`}>
          <thead>
            <tr className="text-left">
              {['Platform', 'Audio', 'Since', ''].map(h => (
                <th key={h} className="ui-label font-semibold pb-2.5 pr-3 border-b border-white/10">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.key} className="border-b border-white/[0.06] last:border-0">
                <td className="py-2.5 pr-3 w-40 align-middle"><PlatformChip name={row.name} color={row.color} /></td>
                <td className="py-2.5 pr-3 align-middle"><div className="flex flex-wrap gap-1.5"><AudioTags row={row} /></div></td>
                <td className="py-2.5 pr-3 align-middle text-txt-2 tabular whitespace-nowrap">{formatDay(row.since)}</td>
                <td className="py-2.5 align-middle text-right">
                  {row.link && (
                    <a href={row.link} target="_blank" rel="noopener noreferrer" className="ui-btn ui-btn-secondary ui-btn-sm" aria-label={`Open on ${row.name}`}>
                      <ExternalLink size={15} />
                      Open
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {/* Mobile: one block per platform */}
        <div className={stacked ? '' : 'sm:hidden'}>
          {rows.map(row => (
            <div key={row.key} className="py-3 border-t border-white/[0.07] flex flex-col items-start gap-2">
              <div className="w-full flex items-center justify-between gap-3">
                <PlatformChip name={row.name} color={row.color} />
                {row.link && (
                  <a href={row.link} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-txt-2 inline-flex items-center gap-1" aria-label={`Open on ${row.name}`}>
                    Open <ExternalLink size={13} />
                  </a>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5"><AudioTags row={row} /></div>
            </div>
          ))}
        </div>
      </>
    )}
    </>
  );
}
