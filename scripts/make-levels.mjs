import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

// usage: node scripts/make-levels.mjs <input-image> <random-slug>
const [, , input, slug] = process.argv;
if (!input || !slug) throw new Error('usage: node make-levels.mjs <image> <slug>');

const GRIDS = [8, 16, 32, 64];
const outDir = 'src/client/public/puzzles';
mkdirSync(outDir, { recursive: true });

const meta = await sharp(input).metadata();
const W = Math.min(meta.width, 640);
const H = Math.round((W * meta.height) / meta.width);

for (let i = 0; i < GRIDS.length; i++) {
  const cols = GRIDS[i];
  const rows = Math.max(1, Math.round((cols * H) / W));
  const tiny = await sharp(input).resize(cols, rows, { fit: 'fill' }).toBuffer();
  await sharp(tiny).resize(W, H, { kernel: 'nearest' }).png().toFile(`${outDir}/${slug}-${i + 1}.png`);
}
await sharp(input).resize(W, H).jpeg({ quality: 85 }).toFile(`${outDir}/${slug}-5.jpg`);
console.log('done:', slug);