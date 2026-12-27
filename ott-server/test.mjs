import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, istToday, indiaDigital, parseMotn, tamilStatus, baseItem, platformsFromProviders } from './server.mjs';

const TODAY = '2026-12-26';

// Real TMDB/Streaming Availability data for "Aakasamlo Oka Tara" (Telugu, Netflix, Tamil dub),
// the film that was missing from the page.
const aakasamlo = {
  id: 1322273,
  title: 'Aakasamlo Oka Tara',
  original_language: 'te',
  release_date: '2026-11-20',
  'watch/providers': { results: {} }, // TMDB had no provider listed yet
  release_dates: { results: [{ iso_3166_1: 'IN', release_dates: [
    { type: 3, release_date: '2026-11-20T00:00:00.000Z', note: '' },
    { type: 4, release_date: '2026-12-25T00:00:00.000Z', note: 'Netflix ' },
  ] }] },
  alternative_titles: { titles: [{ iso_3166_1: 'IN', title: 'Aagayathil Oru Tharagai', type: 'Tamil' }] },
};

test('dates', () => {
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(istToday(new Date('2026-12-25T19:00:00Z')), '2026-12-26'); // 00:30 IST next day
});

test('digital release with no provider is still an OTT release', () => {
  const item = baseItem(aakasamlo, 'movie', TODAY);
  assert.ok(item, 'must not be dropped');
  assert.equal(item.ottDate, '2026-12-25');
  assert.deepEqual(item.platforms, ['netflix']); // read from the release note
  assert.equal(item.estimated, false);
});

test('Tamil dub detection', () => {
  const motn = parseMotn({ streamingOptions: { in: [{ type: 'subscription', service: { id: 'netflix' }, availableSince: 1798070400, audios: [{ language: 'tel' }, { language: 'tam' }, { language: 'hin' }, { language: 'mal' }] }] } });
  assert.deepEqual(motn.audio, ['hin', 'mal', 'tam', 'tel']);
  assert.deepEqual(motn.platforms, ['netflix']);
  assert.deepEqual(motn.links, {}, 'no link in this fixture');
  const withLink = parseMotn({ streamingOptions: { in: [{ type: 'subscription', service: { id: 'netflix' }, link: 'https://www.netflix.com/title/81994052', videoLink: 'https://www.netflix.com/watch/81994052', audios: [] }] } });
  assert.deepEqual(withLink.links, { netflix: { link: 'https://www.netflix.com/title/81994052', videoLink: 'https://www.netflix.com/watch/81994052' } });
  assert.equal(tamilStatus({ language: 'te', audio: motn.audio, motnFound: true, altTitles: [] }), 'dub');
  assert.equal(tamilStatus({ language: 'ta', audio: [], motnFound: false }), 'original');
  assert.equal(tamilStatus({ language: 'hi', audio: ['hin'], motnFound: true, altTitles: aakasamlo.alternative_titles.titles }), null, 'verified audio wins over title hints');
  assert.equal(tamilStatus({ language: 'te', audio: [], motnFound: false, altTitles: aakasamlo.alternative_titles.titles }), 'likely');
});

test('rent/buy-only options do not count as streaming', () => {
  const m = parseMotn({ streamingOptions: { in: [{ type: 'rent', service: { id: 'prime' }, audios: [{ language: 'tam' }] }] } });
  assert.deepEqual(m.audio, []);
  assert.deepEqual(m.platforms, []);
});

test('filters', () => {
  assert.deepEqual(platformsFromProviders([{ provider_id: 2100 }, { provider_id: 119 }, { provider_id: 309 }, { provider_id: 1 }]), ['prime', 'sunnxt']);
  assert.equal(indiaDigital({ results: [{ iso_3166_1: 'US', release_dates: [{ type: 4, release_date: '2026-01-01' }] }] }), null, 'other countries ignored');
  const future = { ...aakasamlo, release_dates: { results: [{ iso_3166_1: 'IN', release_dates: [{ type: 4, release_date: '2027-01-10', note: 'Netflix' }] }] } };
  assert.equal(baseItem(future, 'movie', TODAY), null, 'not out yet');
  const nothing = { ...aakasamlo, release_dates: { results: [] } };
  assert.equal(baseItem(nothing, 'movie', TODAY), null, 'no provider and no digital date');
});

test('IMDb ratings file: reads only the ids asked for', async () => {
  const { writeFileSync, mkdtempSync } = await import('node:fs');
  const { gzipSync } = await import('node:zlib');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { readImdbRatings } = await import('./server.mjs');
  const file = join(mkdtempSync(join(tmpdir(), 'imdb-')), 'r.tsv.gz');
  writeFileSync(file, gzipSync('tconst\taverageRating\tnumVotes\ntt0000001\t5.7\t2250\ntt33044571\t8.6\t2478\n'));
  const r = await readImdbRatings(new Set(['tt33044571', 'tt9999999']), file);
  assert.deepEqual(r.get('tt33044571'), { rating: 8.6, votes: 2478 });
  assert.equal(r.has('tt0000001'), false);
  assert.equal(r.size, 1);
});
