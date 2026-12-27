// Renders the site's logo (movie-app/public/favicon.svg) into the source images @capacitor/assets needs.
// Run: node make-icons.mjs && npx capacitor-assets generate --android
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

const svg = await readFile('../movie-app/public/favicon.svg', 'utf8');
const BG = '#0D0D16';

// Full icon (older Android): the tile as it is, edge to edge
const full = svg.replace(/<rect width="100" height="100" rx="22"/, '<rect width="100" height="100" rx="0"');
await sharp(Buffer.from(full)).resize(1024, 1024).png().toFile('assets/icon-only.png');

// Adaptive icon foreground: emblem only, shrunk into Android's safe zone, transparent around it
const fg = svg
  .replace(/<rect width="100" height="100" rx="22" fill="#0D0D16"\/>/, '')
  .replace('translate(50 50) scale(0.92)', 'translate(50 50) scale(0.72)');
await sharp(Buffer.from(fg)).resize(1024, 1024).png().toFile('assets/icon-foreground.png');

// Adaptive icon background: the dark tile colour
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG } }).png().toFile('assets/icon-background.png');

console.log('icons rendered');
