import {looks} from '../content';
import {BAG_LIMIT, bagLineKey, bagProduct, type BagItem} from './bag';
import {SILK_COLOURS, SILK_ID, type SilkColour} from './silk';
import type {SavedItem} from '../components/SavedDrawer';

export const BAG_STORAGE = 'odaline.bag.v1';
export const SAVED_STORAGE = 'odaline.saved.v1';

function stored(key: string): unknown[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function collectionPiece(id: string) {
  if (!/^\d+-\d+$/.test(id)) return null;
  const [lookIndex,productIndex] = id.split('-').map(Number);
  if (id !== `${lookIndex}-${productIndex}` || !looks[lookIndex]?.products[productIndex]) return null;
  return {lookIndex,productIndex};
}

export function restoreBag(): BagItem[] {
  const lines = new Map<string,BagItem>();
  for (const value of stored(BAG_STORAGE)) {
    if (!record(value) || typeof value.id !== 'string' || typeof value.size !== 'string' ||
      typeof value.qty !== 'number' || !Number.isSafeInteger(value.qty) || value.qty < 1) continue;
    const {id,size} = value;
    const item = collectionPiece(id);
    const colour = SILK_COLOURS.find(c => c === value.colour);
    if (value.colour !== undefined && (!colour || id !== SILK_ID)) continue;
    const variant = {id,size,qty:Math.min(BAG_LIMIT,value.qty),...(colour ? {colour:colour as SilkColour} : {})};
    const line: BagItem = item ? {...variant,...item} : {...variant,source:'showroom'};
    if (!bagProduct(line)?.sizes.includes(size)) continue;
    const key = bagLineKey(line), previous = lines.get(key);
    lines.set(key, previous ? {...previous,qty:Math.min(BAG_LIMIT,previous.qty + line.qty)} : line);
  }
  return [...lines.values()];
}

export function restoreSaved(): SavedItem[] {
  const items = new Map<string,SavedItem>();
  for (const value of stored(SAVED_STORAGE)) {
    if (!record(value) || typeof value.id !== 'string') continue;
    const piece = collectionPiece(value.id);
    if (!piece || items.has(value.id)) continue;
    const addedAt = typeof value.addedAt === 'number' && Number.isFinite(value.addedAt) && value.addedAt >= 0 ? value.addedAt : 0;
    items.set(value.id,{id:value.id,...piece,addedAt});
  }
  return [...items.values()];
}

export function persistShopState(key: string,value: readonly unknown[]) {
  try { window.localStorage.setItem(key,JSON.stringify(value)); }
  catch { /* Keep this session usable when browser storage is denied. */ }
}
