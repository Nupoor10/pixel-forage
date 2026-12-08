// Grid resolution per level. 0 = original image.
export const LEVELS = [8, 16, 32, 64, 0] as const;

/**
 * Draw `img` onto `canvas` pixelated to a `grid`-wide mosaic.
 * grid = 0 draws the original.
 */
export function drawPixelated(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  grid: number,
  maxWidth = 480
) {
  const scale = Math.min(1, maxWidth / img.naturalWidth);
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (grid === 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0, w, h);
    return;
  }

  // Preserve aspect ratio: `grid` columns, proportional rows.
  const cols = grid;
  const rows = Math.max(1, Math.round(grid * (h / w)));

  // 1) Downscale into a tiny offscreen canvas (averages colors).
  const tiny = document.createElement('canvas');
  tiny.width = cols;
  tiny.height = rows;
  const tctx = tiny.getContext('2d')!;
  tctx.imageSmoothingEnabled = true;
  tctx.drawImage(img, 0, 0, cols, rows);

  // 2) Upscale with smoothing off to get crisp blocks.
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiny, 0, 0, cols, rows, 0, 0, w, h);
}