// One local inventory for the runway, product rail, and shopping drawers.
import inventory from '../../public/media/manifest.json';
import {looks} from '../content';
import {publicAsset} from './public-asset';

export interface LookAsset {src: string; w: number; h: number}
export interface Manifest {
  looks: Record<string, LookAsset>;
  products: Record<string, LookAsset[]>;
}

const resolveAsset = (asset: LookAsset): LookAsset => ({...asset, src: publicAsset(asset.src)});

export const mediaManifest: Manifest = {
  looks: Object.fromEntries(inventory.looks.map(look => [look.id, resolveAsset(look)])),
  products: Object.fromEntries(Object.entries(inventory.products).map(([id, products]) => [id, products.map(resolveAsset)])),
};
const manifest = Promise.resolve(mediaManifest);
export const loadManifest = () => manifest;

const pending = new Map<string, Promise<HTMLImageElement>>();
const params = (attempt: number) => attempt ? `?retry=${attempt}` : '';

/** Resolve only once a real, nonempty image has been downloaded and decoded. */
export function loadImage(src: string, attempt = 0): Promise<HTMLImageElement> {
  const existing = pending.get(src);
  if (existing) return existing;
  const img = new Image();
  img.decoding = 'async';
  const job = new Promise<HTMLImageElement>((resolve,reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`Image timed out: ${src}`));
      img.removeAttribute('src');
    }, 45_000);
    img.src = src + params(attempt);
    void img.decode().then(() => {
      if (!img.naturalWidth || !img.naturalHeight) throw new Error(`Empty image: ${src}`);
      resolve(img);
    }).catch(reject).finally(() => window.clearTimeout(timer));
  });
  pending.set(src,job);
  void job.catch(() => {if (pending.get(src) === job) pending.delete(src);});
  return job;
}

export interface CollectionAssets {
  figures: HTMLImageElement[];
  packshots: Record<string,string>;
}

function collectionSources() {
  const figures: string[] = [], packs: string[] = [];
  for (const [index,look] of looks.entries()) {
    const id = String(index + 1).padStart(2,'0');
    const figure = mediaManifest.looks[id];
    const products = mediaManifest.products[id];
    if (!figure?.src || products?.length !== look.products.length || products.some(item => !item.src)) {
      throw new Error(`Incomplete image inventory for look ${id}`);
    }
    figures.push(figure.src);
    packs.push(...products.map(item => item.src));
  }
  return {figures,packs};
}

export const collectionImageCount = looks.length + looks.reduce((count,look) => count + look.products.length,0);

/** Load the full set before mounting the stage. Bound simultaneous work on phones. */
export async function prepareCollection(progress: (loaded: number) => void, signal: AbortSignal, attempt = 0): Promise<CollectionAssets> {
  const {figures,packs} = collectionSources();
  // Match the phone stage/rail layout. Smaller files preserve original art
  // and aspect ratio; a missing derivative falls back to the matching original.
  const phone = window.matchMedia('(width < 48rem)').matches;
  const phoneSource = (src: string) => src.replace(/\/media\/(looks|products)\//,'/media/phone/$1/');
  // Give the first runway looks and the first rail card assets priority.
  const queue = [...new Set([...figures.slice(0,3),...packs.slice(0,3),...figures.slice(3),...packs.slice(3)])];
  const result = new Map<string,HTMLImageElement>();
  let cursor = 0, failure: unknown;
  async function worker() {
    while (!signal.aborted && !failure && cursor < queue.length) {
      const src = queue[cursor++];
      try {
        const preferred = phone ? phoneSource(src) : src;
        let image: HTMLImageElement;
        try {
          image = await loadImage(preferred,attempt);
        } catch (error) {
          if (preferred === src || signal.aborted) throw error;
          image = await loadImage(src,attempt);
        }
        if (signal.aborted || failure) return;
        result.set(src,image);
        progress(result.size);
      } catch (error) { failure = error; }
    }
  }
  await Promise.all(Array.from({length:Math.min(6,queue.length)},worker));
  if (signal.aborted) throw new DOMException('Loading cancelled','AbortError');
  if (failure) throw failure;
  return {
    figures: figures.map(src => result.get(src)!),
    packshots: Object.fromEntries(packs.map(src => [src,result.get(src)!.src])),
  };
}
