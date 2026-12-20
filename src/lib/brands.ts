import {publicAsset} from './public-asset';
import { looks, pad2, type ProductKind } from '../content';

export type ShowroomTheme = 'oak_minimalist' | 'warm_plaster' | 'dark_stone' | 'linen_backdrop';
export type ShowroomCategory = 'outerwear' | 'knitwear' | 'dresses' | 'accessories' | 'tailoring' | 'footwear';

export interface ShowroomProduct {
  readonly id: string;
  readonly brandId: string;
  readonly name: string;
  readonly price: number;
  readonly image: string;
  /** Editorial styling art, not a photograph of sellable inventory. */
  readonly modelImage?: string;
  readonly kind: ProductKind | 'bag';
  readonly category: ShowroomCategory;
  readonly sizes: readonly string[];
  readonly description: string;
  readonly color: string;
}

export interface Brand {
  readonly id: string;
  readonly name: string;
  readonly monogramLogo: string;
  readonly logoImage?: string;
  readonly location: string;
  readonly estYear: number;
  readonly tagline: string;
  readonly totalPieces: number;
  /** Design-reference preview counts; never used for actual pagination. */
  readonly collectionPreviewTotal?: number;
  readonly collectionPreviewCounts?: Readonly<Partial<Record<ShowroomCategory, number>>>;
  readonly shippingLabel?: string;
  readonly shelfProductIds?: readonly string[];
  readonly showroomTheme: ShowroomTheme;
  readonly featuredProductIds: readonly string[];
  readonly rating: number;
  readonly bestsellers: number;
  readonly bestsellerProductIds: readonly string[];
  readonly gridFeaturedProductIds: readonly string[];
  readonly products: readonly ShowroomProduct[];
}

const sizeSets = {
  alpha: ['XS', 'S', 'M', 'L', 'XL'],
  eu: ['34', '36', '38', '40', '42'],
  shoe: ['36', '37', '38', '39', '40', '41'],
  one: ['One size'],
  belt: ['70', '75', '80', '85', '90'],
} as const;

type Piece = Omit<ShowroomProduct, 'id' | 'brandId'> & { readonly key: string };

const editorial = [
  ['Cable pattern and a long, unbroken line in soft oat.', 'A deep-brown tall shaft set on a broad heel.', 'A fine-ribbed cap with a deep turn-up.'],
  ['A strong shoulder and a double row of buttons in burnt rust.', 'A roomy, full-length leg with a clean pressed line.', 'A blunt toe and low heel for softer tailoring.'],
  ['A full sleeve gathers into an otherwise clean chalk-white silhouette.', 'A slim strap with a small buckle, made for layering at the waist.', 'A glossy flat with a slender instep strap.'],
  ['An ink-toned cape cut wide for layering over tailoring.', 'Front pleats open into a full, fluid leg.', 'A squared toe meets a neat ankle-height shaft.'],
  ['A cropped butter-yellow layer with a softly brushed finish.', 'A bias line creates an easy drape in pale ivory.', 'A pointed toe and open heel in warm brown.'],
  ['Olive workwear cut, with a boxy shoulder and practical pockets.', 'Wide-wale texture along a loose, cocoa-brown leg.', 'A deep brown upper over a substantial sole.'],
  ['A quiet black knit with an uncomplicated raised neckline.', 'Offset pleats move across the cocoa-toned hem.', 'A low-profile flat with a muted metallic finish.'],
  ['An elongated camel shape framed by a generous shearling collar.', 'A pale close-rib layer, cut to sit under outerwear.', 'A burgundy pointed court shoe with a slingback strap.'],
] as const;

function categoryFor(kind: ShowroomProduct['kind']): ShowroomCategory {
  switch (kind) {
    case 'jacket': case 'coat': return 'outerwear';
    case 'belt': case 'hat': case 'bag': return 'accessories';
    case 'shoes': case 'boots': return 'footwear';
    case 'dress': return 'dresses';
    case 'top': case 'knit': return 'knitwear';
    case 'skirt': case 'trousers': return 'tailoring';
  }
}

function sizesFor(kind: ShowroomProduct['kind']): readonly string[] {
  switch (kind) {
    case 'shoes': case 'boots': return sizeSets.shoe;
    case 'hat': case 'bag': return sizeSets.one;
    case 'belt': return sizeSets.belt;
    case 'dress': case 'jacket': case 'trousers': case 'skirt': return sizeSets.eu;
    default: return sizeSets.alpha;
  }
}

const runway: readonly Piece[] = looks.flatMap(({ products }, i) => products.map((product, j) => ({
  ...product,
  key: `${pad2(i + 1)}-${j + 1}`,
  image: publicAsset(`media/products/p-${pad2(i + 1)}-${j + 1}.webp`),
  category: categoryFor(product.kind),
  sizes: sizesFor(product.kind),
  description: editorial[i][j],
})));

const objects: readonly Piece[] = [
  { key: 'rib-scarf', name: 'Rib-knit travel scarf', color: '#a78b72', price: 240, kind: 'knit', category: 'accessories', sizes: sizeSets.one, image: publicAsset('media/showroom/products/rib-scarf.webp'), description: 'A warm taupe scarf, long enough to wrap twice, with a short fringe.' },
  { key: 'watch-cap', name: 'Graphite watch cap', color: '#42423f', price: 160, kind: 'hat', category: 'accessories', sizes: sizeSets.one, image: publicAsset('media/showroom/products/watch-cap.webp'), description: 'A shallow graphite cap with a broad folded edge.' },
  { key: 'folded-knit', name: 'Folded oatmeal pullover', color: '#b99a7c', price: 390, kind: 'knit', category: 'knitwear', sizes: sizeSets.alpha, image: publicAsset('media/showroom/products/folded-knit.webp'), description: 'An oatmeal knit with a neat round neckline and a deeply ribbed hem.' },
  { key: 'field-tote', name: 'Cognac leather field tote', color: '#8d512e', price: 490, kind: 'bag', category: 'accessories', sizes: sizeSets.one, image: publicAsset('media/showroom/products/field-tote.webp'), description: 'A structured cognac tote with contrasting saddle stitching and paired handles.' },
];
const studioPieces: readonly Piece[] = [
  { key: 'camel-overcoat', name: 'Camel Overcoat', color: '#aa7a51', price: 1450, kind: 'coat', category: 'outerwear', sizes: sizeSets.eu, image: publicAsset('media/showroom/products/camel-overcoat.webp'), description: 'A long double-breasted camel wool overcoat with broad lapels and a straight hem.' },
  { key: 'tan-shoulder-bag', name: 'Structured Tan Leather Shoulder Bag', color: '#ac7750', price: 620, kind: 'bag', category: 'accessories', sizes: sizeSets.one, image: publicAsset('media/showroom/products/tan-shoulder-bag.webp'), description: 'A structured flap bag in warm tan with an adjustable shoulder strap.' },
  { key: 'suede-duffle', name: 'Dark Brown Suede Duffle Bag', color: '#5d3e32', price: 850, kind: 'bag', category: 'accessories', sizes: sizeSets.one, image: publicAsset('media/showroom/products/suede-duffle.webp'), description: 'A dark cocoa weekender with rounded ends and a top carry handle.' },
  { key: 'cocoa-knit', name: 'Folded Cocoa Wool Sweater', color: '#6e4a36', price: 460, kind: 'knit', category: 'knitwear', sizes: sizeSets.alpha, image: publicAsset('media/showroom/products/folded-cocoa.webp'), description: 'An easy, thick cocoa-coloured knit shown folded, with a ribbed crew collar.' },
  { key: 'brown-shirt-dress', name: 'Dark Brown Pleated Shirt Dress', color: '#4c3229', price: 1040, kind: 'dress', category: 'dresses', sizes: sizeSets.eu, image: publicAsset('media/showroom/products/brown-shirt-dress.webp'), description: 'A dark brown day dress with a buttoned bodice, belted waist and softly pleated skirt.' },
  { key: 'natural-mary-jane', name: 'Natural Leather Mary Jane Shoes', color: '#a97750', price: 580, kind: 'shoes', category: 'footwear', sizes: sizeSets.shoe, image: publicAsset('media/showroom/products/natural-mary-jane.webp'), description: 'Round-toe Mary Jane flats in natural tan leather, finished with a low instep strap.' },
];
const studioOverrides: Readonly<Record<string, Partial<Omit<Piece, 'key'>>>> = {
  '08-1': { name: 'Shearling Collar Suede Coat', modelImage: publicAsset('media/looks/look-08.webp') },
  '03-1': { name: 'Balloon-Sleeve Shirt Dress', modelImage: publicAsset('media/looks/look-03.webp') },
  '08-2': { name: 'Ribbed Knit Turtleneck', price: 570 },
  '07-2': { name: 'Asymmetric Pleated Silk Skirt', modelImage: publicAsset('media/looks/look-07.webp') },
  'folded-knit': { name: 'Folded Oatmeal Cashmere Pullover' },
  '06-1': { name: 'Olive Waxed-Cotton Field Jacket' },
};

const allPieces = [...runway, ...objects];
const pieces = new Map(allPieces.map((piece) => [piece.key, piece]));


type Seed = Omit<Brand, 'products' | 'totalPieces' | 'bestsellers' | 'featuredProductIds' | 'bestsellerProductIds' | 'gridFeaturedProductIds'> & {
  readonly shelves: readonly string[];
  readonly sequence: readonly string[];
  readonly racks: readonly string[];
  readonly favourites: readonly string[];
  readonly grid: readonly string[];
  readonly studioEdit?: boolean;
};

function makeBrand({ shelves, sequence, racks, favourites, grid, studioEdit = false, ...seed }: Seed): Brand {
  const reserved = new Set([...shelves, ...sequence, ...racks]);
  // One shared studio asset per piece. Showroom IDs are a distinct namespace
  // so different curated offers never collide with one another or the runway.
  const productId = (key: string) => `brand:${seed.id}:${key}`;
  const studioItems = studioEdit ? new Map(studioPieces.map((piece) => [piece.key, piece])) : null;
  const products = [...new Set([...shelves, ...sequence, ...[...allPieces, ...(studioEdit ? studioPieces : [])].map(({ key }) => key).filter((key) => !reserved.has(key)), ...racks])]
    .map((key): ShowroomProduct => {
      const piece = studioItems?.get(key) ?? pieces.get(key);
      if (!piece) throw new Error(`Unknown showroom piece: ${key}`);
      const { key: pieceKey, ...data } = piece;
      return { id: productId(pieceKey), brandId: seed.id, ...data, ...(studioEdit ? studioOverrides[key] : undefined) };
    });
  const bestsellerProductIds = favourites.map(productId);
  return {
    ...seed,
    products,
    totalPieces: products.length,
    featuredProductIds: [...new Set([...shelves, ...sequence.slice(0, 2), ...racks])].map(productId),
    ...(studioEdit ? { shelfProductIds: shelves.map(productId) } : {}),
    bestsellerProductIds,
    gridFeaturedProductIds: grid.map(productId),
    bestsellers: bestsellerProductIds.length,
  };
}

// Fictional houses, sample prices, editorial ratings and bestseller tags.
// These collections are curated from shared demonstration art, not live inventory.
export const BRANDS: readonly Brand[] = [
  makeBrand({
    id: 'studio-odaline', name: 'Studio Odaline', monogramLogo: 'SO',
    location: 'Paris • New Delhi', estYear: 2019,
    tagline: 'Architectural silhouettes, raw hand-loomed textiles, and weathered wools.',
    logoImage: publicAsset('media/showroom/odaline-crest.svg'),
    collectionPreviewTotal: 2480,
    collectionPreviewCounts: { outerwear: 412, knitwear: 620, dresses: 385, accessories: 1063 },
    shippingLabel: 'Free Worldwide Shipping',
    showroomTheme: 'oak_minimalist', rating: 4.9, studioEdit: true,
    shelves: ['field-tote', 'tan-shoulder-bag', 'suede-duffle', 'folded-knit', '08-2', 'cocoa-knit', '03-2', '06-1', 'camel-overcoat', '08-1', 'brown-shirt-dress', 'natural-mary-jane'],
    sequence: ['02-1', '02-2', '05-2', '01-2', '08-3'],
    racks: ['06-1', 'camel-overcoat', '08-1', 'brown-shirt-dress'],
    grid: ['08-1', '03-1', '08-2', '07-2'],
    favourites: ['08-1', '03-1', '08-2', '07-2', 'camel-overcoat', 'field-tote', 'folded-knit', '06-1', 'tan-shoulder-bag', 'brown-shirt-dress', 'cocoa-knit', 'natural-mary-jane'],
  }),
  makeBrand({
    id: 'maison-kanika', name: 'Maison Kanika', monogramLogo: 'MK',
    location: 'Mumbai, India', estYear: 2020,
    tagline: 'Warm tones, sculptural drape, and an understated sense of occasion.',
    showroomTheme: 'warm_plaster', rating: 4.8,
    shelves: ['folded-knit', '05-1', '03-2', '08-2', 'field-tote', '01-3', '07-1', 'rib-scarf'],
    sequence: ['07-2', '05-2', '08-3', '07-3', '05-3', '04-2'],
    racks: ['03-1', '01-1', '08-1', '02-1'],
    grid: ['03-1', '07-2', '05-1', '01-1'],
    favourites: ['07-2', '03-1', '05-2', '08-3'],
  }),
  makeBrand({
    id: 'raw-archive', name: 'Raw Archive', monogramLogo: 'RA',
    location: 'London, United Kingdom', estYear: 2017,
    tagline: 'Workwear structure meets dark, practical layers.',
    showroomTheme: 'dark_stone', rating: 4.7,
    shelves: ['watch-cap', '07-1', 'field-tote', '08-2', 'rib-scarf', '03-2', 'folded-knit', '05-1'],
    sequence: ['06-2', '04-3', '06-3', '04-2', '02-2', '03-3'],
    racks: ['06-1', '04-1', '08-1', '03-1'],
    grid: ['06-1', '04-1', '07-1', '08-1'],
    favourites: ['06-1', '04-1', '06-3', '07-1', '04-2', 'watch-cap'],
  }),
];

const productIndex = new Map(BRANDS.flatMap(({ products }) => products.map((product) => [product.id, product] as const)));

export function getShowroomProduct(id: string): ShowroomProduct | undefined {
  return productIndex.get(id);
}
