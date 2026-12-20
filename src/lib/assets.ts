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

const pending = new Map<string, {image: HTMLImageElement; job: Promise<HTMLImageElement>}>();
const params = (attempt: number) => attempt ? `?retry=${attempt}` : '';

/** Resolve only once a real, nonempty image has been downloaded and decoded. */
export function loadImage(src: string, attempt = 0, priority: 'high' | 'low' = 'low'): Promise<HTMLImageElement> {
  const existing = pending.get(src);
  if (existing) {
    if (priority === 'high') existing.image.fetchPriority = priority;
    return existing.job;
  }
  const img = new Image();
  img.decoding = 'async';
  img.fetchPriority = priority;
  const job = new Promise<HTMLImageElement>((resolve,reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`Image timed out: ${src}`));
      img.removeAttribute('src');
    }, 12_000);
    img.src = src + params(attempt);
    void img.decode().then(() => {
      if (!img.naturalWidth || !img.naturalHeight) throw new Error(`Empty image: ${src}`);
      resolve(img);
    }).catch(reject).finally(() => window.clearTimeout(timer));
  });
  pending.set(src,{image:img,job});
  void job.catch(() => {if (pending.get(src)?.job === job) pending.delete(src);});
  return job;
}

type Progress = (loaded: number) => void;

/** Commit a look atomically: no portrait enters the stage without its rail photos. */
export function createCollectionCache() {
  const figures: (HTMLImageElement | undefined)[] = Array(looks.length).fill(undefined);
  const packshots: Record<string,string> = {};
  const jobs = new Map<number,{promise:Promise<void>;loaded:number;watchers:Set<Progress>;requests:Map<string,string>}>();
  const has = (index:number) => !!figures[index];

  async function load(index:number, progress?:Progress, attempt = 0) {
    const look = looks[index];
    const id = String(index + 1).padStart(2,'0');
    const figure = mediaManifest.looks[id];
    const pieces = mediaManifest.products[id];
    if (!look || !figure?.src || pieces?.length !== look.products.length || pieces.some(piece=>!piece.src)) {
      throw new Error(`Incomplete image inventory for look ${id}`);
    }
    if (has(index)) {progress?.(4);return;}
    const existing = jobs.get(index);
    if (existing) {
      if (progress) {
        progress(existing.loaded);
        existing.watchers.add(progress);
        for (const url of existing.requests.values()) {
          const photo = pending.get(url)?.image;
          if (photo) photo.fetchPriority = 'high';
        }
      }
      try {await existing.promise;} finally {if (progress) existing.watchers.delete(progress);}
      return;
    }
    const phone = window.matchMedia('(width < 48rem)').matches;
    const entry = {promise:Promise.resolve(),loaded:0,watchers:new Set<Progress>(),requests:new Map<string,string>()};
    if (progress) entry.watchers.add(progress);
    const read = async (src:string) => {
      const preferred = phone ? src.replace(/\/media\/(looks|products)\//,'/media/phone/$1/') : src;
      const priority = () => entry.watchers.size ? 'high' as const : 'low' as const;
      let image:HTMLImageElement;
      entry.requests.set(src,preferred);
      try {image = await loadImage(preferred,attempt,priority());}
      catch (error) {
        if (preferred === src) throw error;
        entry.requests.set(src,src);
        image = await loadImage(src,attempt,priority());
      }
      entry.loaded++;
      entry.watchers.forEach(watcher=>watcher(entry.loaded));
      return image;
    };
    entry.promise = Promise.all([figure,...pieces].map(asset=>read(asset.src))).then(([portrait,...shots])=>{
      pieces.forEach((piece,i)=>{packshots[piece.src]=shots[i].src;});
      figures[index]=portrait;
    });
    jobs.set(index,entry);
    try {await entry.promise;} finally {jobs.delete(index);entry.watchers.clear();}
  }
  return {figures,packshots,has,load};
}
