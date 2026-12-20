import type {SilkColour} from './silk';

type Tint = Exclude<SilkColour, 'chalk'>;
type Photo = HTMLImageElement | HTMLCanvasElement;
const palette: Record<Tint, readonly [number, number, number]> = {
  espresso: [82, 54, 43],
  sage: [143, 151, 123],
};

// Exact look-03 cutout, in normalized source-photo coordinates. Track
// its neutral fabric; preserve colored skin, jewelry, belt, hair and shoes.
const smooth = (lo: number, hi: number, n: number) => {
  const t = Math.max(0, Math.min(1, (n - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};
const cache = new WeakMap<Photo, Partial<Record<Tint, HTMLCanvasElement>>>();

export function silkPalettePhoto(photo: Photo, colour: SilkColour): Photo | null {
  if (colour === 'chalk') return null;
  const variants = cache.get(photo) ?? {};
  if (variants[colour]) return variants[colour]!;
  const sourceW = photo instanceof HTMLImageElement ? photo.naturalWidth : photo.width;
  const sourceH = photo instanceof HTMLImageElement ? photo.naturalHeight : photo.height;
  if (!sourceW || !sourceH) return null;
  const canvas = document.createElement('canvas');
  // Don't allocate a second high-DPI stage; this is one cropped photo texture.
  canvas.width = sourceW;
  canvas.height = sourceH;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  if (!ctx) return null;
  try {
    ctx.drawImage(photo, 0, 0);
    const image = ctx.getImageData(0, 0, sourceW, sourceH);
    const bytes = image.data;
    const [cr, cg, cb] = palette[colour];
    for (let y = Math.floor(sourceH * .143); y < sourceH * .856; y++) {
      const py = y / sourceH;
      for (let x = 0; x < sourceW; x++) {
        const i = (y * sourceW + x) * 4;
        if (bytes[i + 3] < 6) continue;
        const px = x / sourceW;
        // The belt buckle's pale highlights can look neutral. Hold out its
        // original mask geometrically as well as by color.
        if (py >= .3315 && py <= .352 && px >= .383 && px <= .669) continue;
        const r = bytes[i], g = bytes[i + 1], b = bytes[i + 2];
        const luminance = r * .2126 + g * .7152 + b * .0722;
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        const warm = Math.max(0, r - b);
        const mask = (1 - smooth(11, 26, chroma)) * (1 - smooth(7, 21, warm)) * smooth(44, 102, luminance);
        if (mask < .001) continue;
        // Preserve folds and stitched edges: give the pigment the measured
        // local illumination, with a soft additive specular highlight.
        const exposure = Math.pow(luminance / 215, 1.15);
        const sheen = Math.max(0, luminance - 210) * (colour === 'espresso' ? .48 : .36);
        bytes[i] = r + (cr * exposure + sheen - r) * mask;
        bytes[i + 1] = g + (cg * exposure + sheen - g) * mask;
        bytes[i + 2] = b + (cb * exposure + sheen - b) * mask;
      }
    }
    ctx.putImageData(image, 0, 0);
    variants[colour] = canvas;
    cache.set(photo, variants);
    return canvas;
  } catch {
    return null; // A failed/tainted photo must not break the rest of the runway.
  }
}
