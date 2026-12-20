// All copy. "ODALINE" is an invented house, not a real label.

export type ProductKind = 'dress' | 'coat' | 'jacket' | 'top' | 'knit' | 'trousers' | 'skirt' | 'shoes' | 'boots' | 'belt' | 'hat';

export interface Product {
  name: string;
  price: number;
  kind: ProductKind;
  color: string;
}

export interface Look {
  title: string;
  /** Silhouette colours for the stand-in figure drawn until the photo decodes. */
  tones: {top: string; bottom: string; shoe: string; skin: string; hair: string; long?: boolean};
  products: [Product, Product, Product];
}

export const brand = {
  name: 'ODALINE',
  tabs: ['Collection', 'Brands', 'Journal'] as const,
  season: 'Autumn Winter 2026',
  blurb:
    'Salt Line: wool and suede weathered by sea air, cut long and loose for the walk home along the harbour wall.',
};

export const looks: Look[] = [
  {
    title: 'Oat cable knit',
    tones: {top: '#d9c8ad', bottom: '#d9c8ad', shoe: '#3b261a', skin: '#5a3a28', hair: '#1c1410', long: true},
    products: [
      {name: 'Cable-knit sweater dress', price: 890, kind: 'dress', color: '#d9c8ad'},
      {name: 'Block-heel knee boot', price: 1150, kind: 'boots', color: '#3b261a'},
      {name: 'Ribbed wool beanie', price: 220, kind: 'hat', color: '#d4c2a6'},
    ],
  },
  {
    title: 'Rust tailoring',
    tones: {top: '#a4532f', bottom: '#a4532f', shoe: '#a77b52', skin: '#e4c3a8', hair: '#8a6a4a'},
    products: [
      {name: 'Double-breasted wool blazer', price: 1680, kind: 'jacket', color: '#a4532f'},
      {name: 'Wide-leg wool trouser', price: 760, kind: 'trousers', color: '#9c4f2d'},
      {name: 'Square-toe loafer', price: 640, kind: 'shoes', color: '#a77b52'},
    ],
  },
  {
    title: 'Chalk poplin',
    tones: {top: '#f2efe8', bottom: '#f2efe8', shoe: '#141414', skin: '#b98563', hair: '#1a1210', long: true},
    products: [
      {name: 'Balloon-sleeve shirt dress', price: 980, kind: 'dress', color: '#efebe2'},
      {name: 'Slim leather belt', price: 280, kind: 'belt', color: '#5b5a33'},
      {name: 'Patent Mary Jane flat', price: 590, kind: 'shoes', color: '#141414'},
    ],
  },
  {
    title: 'Ink cape',
    tones: {top: '#1f2638', bottom: '#3a3a3c', shoe: '#121212', skin: '#4a2e20', hair: '#141010'},
    products: [
      {name: 'Double-faced wool cape', price: 2240, kind: 'coat', color: '#1f2638'},
      {name: 'Pleated wide trouser', price: 720, kind: 'trousers', color: '#3a3a3c'},
      {name: 'Square-toe ankle boot', price: 890, kind: 'boots', color: '#121212'},
    ],
  },
  {
    title: 'Butter mohair',
    tones: {top: '#ecd58d', bottom: '#efe6d3', shoe: '#5b3d2b', skin: '#e9c9a9', hair: '#111111', long: true},
    products: [
      {name: 'Cropped mohair cardigan', price: 690, kind: 'knit', color: '#ecd58d'},
      {name: 'Bias-cut satin slip skirt', price: 640, kind: 'skirt', color: '#efe6d3'},
      {name: 'Pointed suede mule', price: 560, kind: 'shoes', color: '#5b3d2b'},
    ],
  },
  {
    title: 'Olive field jacket',
    tones: {top: '#5d5f3a', bottom: '#4a2f22', shoe: '#2e2019', skin: '#c99a76', hair: '#2a1d16'},
    products: [
      {name: 'Waxed-cotton field jacket', price: 1290, kind: 'jacket', color: '#5d5f3a'},
      {name: 'Wide-leg corduroy trouser', price: 540, kind: 'trousers', color: '#4a2f22'},
      {name: 'Chunky leather loafer', price: 690, kind: 'shoes', color: '#2e2019'},
    ],
  },
  {
    title: 'Black and cocoa pleats',
    tones: {top: '#151313', bottom: '#5c3a26', shoe: '#c9a96a', skin: '#c68e68', hair: '#1d130f', long: true},
    products: [
      {name: 'Funnel-neck fine knit', price: 480, kind: 'top', color: '#151313'},
      {name: 'Asymmetric pleated silk skirt', price: 1120, kind: 'skirt', color: '#5c3a26'},
      {name: 'Metallic ballet flat', price: 520, kind: 'shoes', color: '#c9a96a'},
    ],
  },
  {
    title: 'Camel shearling',
    tones: {top: '#b98a5a', bottom: '#e8dfcf', shoe: '#5e1a22', skin: '#efd2bd', hair: '#cfcac4', long: true},
    products: [
      {name: 'Shearling-collar suede coat', price: 3450, kind: 'coat', color: '#b98a5a'},
      {name: 'Ribbed knit turtleneck', price: 520, kind: 'knit', color: '#e8dfcf'},
      {name: 'Pointed slingback heel', price: 760, kind: 'shoes', color: '#5e1a22'},
    ],
  },
];

export const pad2 = (n: number) => String(n).padStart(2, '0');
export const price = (n: number) => `€${n.toLocaleString('en-GB')}`;
