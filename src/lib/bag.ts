import {looks, type ProductKind} from '../content';
import {BRANDS, getShowroomProduct} from './brands';
import {FIT_SIZES} from './fit';
import {SILK_COLOURS, SILK_ID, type SilkColour} from './silk';

interface BagVariant {
  id: string;
  size: string;
  colour?: SilkColour;
  qty: number;
}

export type BagItem = BagVariant & (
  | { lookIndex: number; productIndex: number; source?: 'collection' }
  | { source: 'showroom' }
);

const apparel = [...FIT_SIZES];
const footwear = ['37', '38', '39', '40'];
export const BAG_LIMIT = 99;

export const sizesFor = (kind: ProductKind) =>
  kind === 'shoes' || kind === 'boots' ? footwear :
  kind === 'belt' || kind === 'hat' ? ['ONE SIZE'] : apparel;

// The inline rail keeps its compact four-size layout; Atelier also offers XS.
export const quickSizesFor = (kind: ProductKind) => sizesFor(kind).filter(size => size !== 'XS');

export function defaultSizeFor(kind: ProductKind) {
  const sizes = sizesFor(kind);
  return sizes.includes('M') ? 'M' : sizes.includes('39') ? '39' : 'ONE SIZE';
}

// Chalk is the original dress variant: normal rail adds and Silk Wipe adds share it.
export const bagLineKey = (item: Pick<BagItem, 'id' | 'size' | 'colour'>) =>
  `${item.id}|${item.size}${item.colour && item.colour !== 'chalk' ? `|${item.colour}` : ''}`;
export const bagDisplayColour = (item: BagItem) => item.id === SILK_ID ? item.colour ?? 'chalk' : undefined;

export function bagProduct(item: BagItem) {
  if (item.source === 'showroom') {
    const product = getShowroomProduct(item.id);
    if (!product) return undefined;
    return {...product, label: BRANDS.find(brand => brand.id === product.brandId)?.name ?? 'Digital Showroom'};
  }
  const product = looks[item.lookIndex]?.products[item.productIndex];
  if (!product) return undefined;
  return {...product, sizes: sizesFor(product.kind), image: undefined, label: `Look ${String(item.lookIndex + 1).padStart(2,'0')}`};
}

export function addPiece(bag: BagItem[], id: string, size: string, colour?: SilkColour): BagItem[] {
  let line: BagItem;
  if (/^\d+-\d+$/.test(id)) {
    const [lookIndex, productIndex] = id.split('-').map(Number);
    line = {id, lookIndex, productIndex, size, qty: 1, ...(colour ? {colour} : {})};
    if (colour && (id !== SILK_ID || !SILK_COLOURS.includes(colour))) return bag;
  } else {
    if (colour) return bag;
    line = {source: 'showroom', id, size, qty: 1};
  }
  if (!bagProduct(line)?.sizes.includes(size)) return bag;
  const key = bagLineKey(line);
  const variant = bag.find(item => bagLineKey(item) === key);
  if (variant) return variant.qty < BAG_LIMIT ? changeQuantity(bag, key, 1) : bag;
  return [...bag, line];
}

export function changeQuantity(bag: BagItem[], key: string, delta: -1 | 1): BagItem[] {
  return bag.map(item => bagLineKey(item) === key ? {...item, qty: Math.min(BAG_LIMIT, item.qty + delta)} : item)
    .filter(item => item.qty > 0);
}

export function changeSize(bag: BagItem[], key: string, size: string): BagItem[] {
  const item = bag.find(line => bagLineKey(line) === key);
  if (!item || item.size === size) return bag;
  if (!bagProduct(item)?.sizes.includes(size)) return bag;
  const otherKey = bagLineKey({...item,size});
  const other = bag.find(line => bagLineKey(line) === otherKey);
  if (other) {
    if (other.qty + item.qty > BAG_LIMIT) return bag;
    return bag.filter(line => bagLineKey(line) !== key).map(line =>
      bagLineKey(line) === otherKey ? {...line,qty:line.qty + item.qty} : line);
  }
  return bag.map(line => bagLineKey(line) === key ? {...line,size} : line);
}

export function bagSubtotal(bag: BagItem[]) {
  return bag.reduce((sum, item) => sum + (bagProduct(item)?.price ?? 0) * item.qty, 0);
}
