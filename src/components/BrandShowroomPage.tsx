import {publicAsset} from '../lib/public-asset';
import {useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import {price as formatPrice} from '../content';
import type {Brand, ShowroomProduct} from '../lib/brands';
import EditorialDropdown from './EditorialDropdown';
import StudioShowroomBanner from './StudioShowroomBanner';
import './brand-showroom.css';

interface Props {
  brand: Brand;
  brands: readonly Brand[];
  onBrandChange: (id: string) => void;
  onAdd: (product: ShowroomProduct, size: string) => boolean;
  onReady?: () => void;
  onError?: () => void;
}

const BATCH = 4;
const shownNumber = (value:number) => value.toLocaleString('en-GB');
const studioFacets = ['outerwear', 'knitwear', 'dresses', 'accessories'] as const;
const categoryLabels: Record<ShowroomProduct['category'], string> = {
  outerwear: 'Outerwear', knitwear: 'Knitwear', dresses: 'Dresses', accessories: 'Accessories', tailoring: 'Tailoring', footwear: 'Footwear',
};
const followKey = 'odaline.showroom.following.v1';

function getFollows(): string[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(followKey) ?? '[]');
    return Array.isArray(items) ? items.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function PinIcon() {
  return <svg aria-hidden="true" viewBox="0 0 16 16" width="15" height="15" stroke="currentColor" fill="none" strokeWidth="1.1"><path d="M13 6.3c0 3.2-5 7.7-5 7.7s-5-4.5-5-7.7a5 5 0 0 1 10 0Z"/><circle cx="8" cy="6.2" r="1.6"/></svg>;
}

export default function BrandShowroomPage({brand, brands, onBrandChange, onAdd, onReady, onError}: Props) {
  // Key the interior so scrolling, filters and open quick views don't carry to another house.
  return <Showroom key={brand.id} {...{brand, brands, onBrandChange, onAdd, onReady, onError}} />;
}

function Showroom({brand, brands, onBrandChange, onAdd, onReady, onError}: Props) {
  const [category, setCategory] = useState('all');
  const [sizeFilter, setSizeFilter] = useState('all');
  const [maxPrice, setMaxPrice] = useState('all');
  const [sort, setSort] = useState('featured');
  const [visible, setVisible] = useState(BATCH);
  const [roomNotice, setRoomNotice] = useState('');
  const [follows, setFollows] = useState<string[]>(getFollows);
  const [quick, setQuick] = useState<ShowroomProduct | null>(null);
  const [size, setSize] = useState('');
  const [problem, setProblem] = useState('');
  const showroom = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogClose = useRef<HTMLButtonElement>(null);
  const productGrid = useRef<HTMLDivElement>(null);
  const focusNext = useRef<number | null>(null);
  const following = follows.includes(brand.id);
  const studio = brand.id === 'studio-odaline';
  const previewTotal = brand.collectionPreviewTotal ?? brand.totalPieces;

  const availableCategories = useMemo(
    () => (Object.keys(categoryLabels) as ShowroomProduct['category'][]).filter(c => brand.products.some(p => p.category === c)),
    [brand],
  );
  const sizes = useMemo(() => [...new Set(brand.products.flatMap(p => p.sizes))], [brand]);
  const featured = useMemo(() => [...new Set(brand.featuredProductIds)], [brand]);
  const filtered = useMemo(() => {
    const matches = brand.products.filter(p => (category === 'all' || p.category === category) &&
      (sizeFilter === 'all' || p.sizes.includes(sizeFilter)) && (maxPrice === 'all' || p.price <= Number(maxPrice)));
    if (sort === 'low') return matches.sort((a, b) => a.price - b.price);
    if (sort === 'high') return matches.sort((a, b) => b.price - a.price);
    const ids = sort === 'best' ? brand.bestsellerProductIds : [...new Set([...brand.gridFeaturedProductIds, ...featured])];
    const order = new Map(ids.map((id, index) => [id, index]));
    return matches.sort((a, b) => (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size));
  }, [brand, category, sizeFilter, maxPrice, sort, featured]);

  const products = filtered.slice(0, visible);

  // Eagerly decode only the images in the first showroom viewport, not the whole catalog.
  useEffect(() => {
    let alive = true;
    const images = Array.from(showroom.current?.querySelectorAll('img') ?? []);
    const timeout = window.setTimeout(() => {if (alive) {alive = false;onError?.();}},45_000);
    for (const image of images) image.loading = 'eager';
    void Promise.allSettled(images.map(image => image.decode())).then(results => {
      if (!alive) return;
      window.clearTimeout(timeout);
      const hero = images.findIndex(image => image.classList.contains('studio-photo-image'));
      if (hero >= 0 && results[hero].status === 'rejected') onError?.();
      else onReady?.();
    });
    return () => {alive = false;window.clearTimeout(timeout);};
  },[onReady,onError]);

  useEffect(() => {
    if (quick && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      dialogClose.current?.focus({preventScroll: true});
    } else if (!quick && dialog.current?.open) dialog.current.close();
  }, [quick]);

  function follow() {
    const next = following ? follows.filter(id => id !== brand.id) : [...follows, brand.id];
    setFollows(next);
    try {localStorage.setItem(followKey, JSON.stringify(next));} catch { /* Continue for this session if storage unavailable. */ }
  }
  function openProduct(item: ShowroomProduct) {
    setQuick(item);
    setProblem('');
    setSize(item.sizes.length === 1 ? item.sizes[0] : '');
  }
  useEffect(() => {
    const next = focusNext.current;
    if (next === null) return;
    focusNext.current = null;
    const button = productGrid.current?.querySelectorAll<HTMLButtonElement>('.showroom-card-add')[next];
    button?.focus({preventScroll: true});
    button?.closest('article')?.scrollIntoView({
      block: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }, [visible]);

  function quickAdd(item: ShowroomProduct) {
    setRoomNotice('');
    if (item.sizes.length !== 1) {openProduct(item);return;}
    if (!onAdd(item, item.sizes[0])) setRoomNotice('Bag limit reached for this piece.');
  }

  const isLogo = /^(?:https?:|\/|data:)|\.(?:svg|webp|png)(?:$|\?)/i.test(brand.monogramLogo);
  return (
    <div ref={showroom} className={`brand-showroom${studio ? ' studio-showroom' : ''}`} data-brand-showroom="" data-showroom-theme={brand.showroomTheme}>
      <div className="showroom-inner">
        {studio ? <section className="studio-identity" aria-labelledby="showroom-title">
          <div className="studio-brandline">
            <div className="studio-crest" aria-hidden="true">{brand.logoImage ? <img src={brand.logoImage} alt="" /> : brand.monogramLogo}</div>
            <div className="studio-brand-type">
              <h1 id="showroom-title" className="font-serif">Studio Odaline</h1>
              <p className="font-serif italic">{brand.location} <span aria-hidden="true">|</span> Established {brand.estYear} <span aria-hidden="true">|</span> {shownNumber(previewTotal)} Pieces in Collection <small>(Preview)</small></p>
            </div>
            <div className="studio-brand-actions">
              <button type="button" className="studio-follow font-wide uppercase" aria-pressed={following} onClick={follow}>
                {following ? 'Following' : 'Follow house'} <span aria-hidden="true">{following ? '✓' : '+'}</span>
              </button>
              <EditorialDropdown className="showroom-switch studio-switch" label="Switch brand showroom" value={brand.id} onChange={onBrandChange}
                choices={brands.map(option => ({value:option.id,label:option.name}))} />
            </div>
          </div>
          <div className="studio-meta">
            <p className="font-serif italic">{brand.tagline}</p>
            <ul>
              <li><span aria-hidden="true">★ </span>Rating {brand.rating.toFixed(1)}/5</li>
              <li>{brand.bestsellers} Curated Bestsellers</li>
              <li>{brand.shippingLabel ?? 'Free Worldwide Shipping'} <small>(Preview only)</small></li>
            </ul>
          </div>
        </section> : <section className="showroom-identity" aria-labelledby="showroom-title">
          <div className="showroom-brand-mark" aria-hidden="true">{isLogo ? <img src={brand.monogramLogo} alt="" /> : brand.monogramLogo}</div>
          <div className="showroom-identity-copy">
            <p className="showroom-kicker font-wide uppercase">Digital showroom</p>
            <h1 id="showroom-title" className="font-serif uppercase">{brand.name}</h1>
            <p className="showroom-brand-data"><PinIcon /> {brand.location} <span aria-hidden="true">·</span> Est. {brand.estYear} <span aria-hidden="true">·</span> {brand.totalPieces.toLocaleString('en-GB')} pieces</p>
            <p className="showroom-tagline font-serif italic">{brand.tagline}</p>

          </div>
          <div className="showroom-brand-actions">
            <button type="button" className="showroom-follow font-wide uppercase" aria-pressed={following} onClick={follow}>{following ? '✓ Following' : '+ Follow house'}</button>
            <EditorialDropdown className="showroom-switch" label="Switch brand showroom" value={brand.id} onChange={onBrandChange}
              choices={brands.map(option => ({value:option.id,label:option.name}))} />
            <p className="showroom-brand-statline"><span>{brand.bestsellers} bestsellers</span><span>★ {brand.rating.toFixed(1)} · sample rating</span></p>
          </div>
        </section>}

        {studio ? <StudioShowroomBanner brand={brand} onOpen={openProduct} onQuickAdd={quickAdd} /> :
          <ShowroomInterior products={brand.products} featured={featured} onOpen={openProduct} onQuickAdd={quickAdd} />}
        {roomNotice && <p className="showroom-room-notice" role="status">{roomNotice}</p>}

        <section aria-labelledby="showroom-pieces" className="showroom-catalog">
          {studio ? <h2 id="showroom-pieces" className="sr-only">Shop the Studio Odaline collection</h2> :
            <div className="showroom-catalog-heading">
              <div><p className="showroom-kicker font-wide uppercase">{brand.name} · The collection</p><h2 id="showroom-pieces" className="font-serif italic">Shop the showroom</h2></div>
              <p className="showroom-result-count" role="status">{filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'}{filtered.length !== brand.totalPieces ? ` · ${brand.totalPieces} in showroom` : ''}</p>
            </div>}

          <div className="showroom-filters">
            <div className="showroom-categories" role="group" aria-label="Product categories">
              <button type="button" aria-pressed={category === 'all'} onClick={() => {setCategory('all');setVisible(BATCH);}}>All ({shownNumber(studio ? previewTotal : brand.products.length)})</button>
              {(studio ? studioFacets : availableCategories).map(c => <button key={c} type="button" aria-pressed={category === c} onClick={() => {setCategory(c);setVisible(BATCH);}}>
                {categoryLabels[c]}{studio && brand.collectionPreviewCounts?.[c] !== undefined && ` (${shownNumber(brand.collectionPreviewCounts[c]!)})`}
              </button>)}
            </div>
            <EditorialDropdown className="showroom-category-select" label="Category" caption="Category" value={category} onChange={value => {setCategory(value);setVisible(BATCH);}}
              choices={[{value:'all',label:'All pieces'},...availableCategories.map(c => ({value:c,label:categoryLabels[c]}))]} />
            <EditorialDropdown className={studio ? 'studio-price-filter' : undefined} label="Price" caption="Price" value={maxPrice} onChange={value => {setMaxPrice(value);setVisible(BATCH);}}
              choices={[{value:'all',label:'Any price'},...[250,500,1000,2000].map(limit=>({value:String(limit),label:`Up to ${formatPrice(limit)}`}))]} />
            <EditorialDropdown className={studio ? 'studio-size-filter' : undefined} label="Size" caption="Size" value={sizeFilter} onChange={value => {setSizeFilter(value);setVisible(BATCH);}}
              choices={[{value:'all',label:'All sizes'},...sizes.map(s=>({value:s,label:s}))]} />
            <EditorialDropdown className={studio ? 'studio-sort-filter' : undefined} label="Sort" caption={studio ? 'Sort:' : 'Sort'} value={sort} onChange={value => {setSort(value);setVisible(BATCH);}}
              choices={[{value:'featured',label:'Featured'},{value:'best',label:'Bestsellers'},{value:'low',label:'Price: low to high'},{value:'high',label:'Price: high to low'}]} />
            {studio && <span className="studio-columns" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth=".75"><path d="M1 1h4v4H1zM7 1h4v4H7zM1 7h4v4H1zM7 7h4v4H7z"/></svg> 4 columns</span>}
          </div>

          {studio && <p className="studio-preview-status" role="status">Collection and category totals are illustrative · {shownNumber(brand.products.length)} shoppable preview pieces{filtered.length !== brand.products.length ? ` · ${shownNumber(filtered.length)} match filters` : ''}</p>}

          {products.length ? <div className="showroom-products" ref={productGrid}>
            {products.map((item,index) => <ProductCard key={item.id} product={item} number={index + 1} studio={studio} onOpen={() => openProduct(item)} />)}
          </div> : <div className="showroom-empty"><p className="font-serif italic">No pieces match those filters.</p>
            <button type="button" onClick={() => {setCategory('all');setMaxPrice('all');setSizeFilter('all');setVisible(BATCH);}}>Clear filters</button></div>}

          {products.length < filtered.length && <div className="showroom-pages">
            <button type="button" className="showroom-load font-wide uppercase" onClick={() => {focusNext.current = products.length;setVisible(visible + BATCH);}}>
              Load more (showing {products.length.toLocaleString('en-GB')} of {filtered.length.toLocaleString('en-GB')}) <span aria-hidden="true">↓</span>
            </button>
          </div>}
        </section>
        <footer className="showroom-foot">{studio ? <><span>Smooth scroll to browse collection</span><span aria-hidden="true">·</span><span>Studio Odaline © 2026</span></> : <>{brand.name} <span aria-hidden="true">·</span> Demonstration catalogue</>}</footer>
      </div>
      <dialog ref={dialog} className="showroom-quick" id="showroom-quick-view" aria-labelledby="showroom-quick-title" onClose={() => setQuick(null)}
        onCancel={event => {event.preventDefault();setQuick(null);}} onClick={event => {if (event.target === event.currentTarget) setQuick(null);}}>
        {quick && <div className="showroom-quick-inner">
          <div className="showroom-quick-media"><ProductImage product={quick} /></div>
          <section className="showroom-quick-copy">
            <header>
              <div><p className="showroom-kicker font-wide uppercase">{brand.name} · {categoryLabels[quick.category]}</p><h2 id="showroom-quick-title" className="font-serif italic">{quick.name}</h2></div>
              <button type="button" ref={dialogClose} aria-label="Close quick view" className="showroom-quick-close" onClick={() => setQuick(null)}>×</button>
            </header>
            <p className="showroom-quick-price">{formatPrice(quick.price)}</p>
            <p>{quick.description}</p>
            <fieldset><legend className="showroom-kicker font-wide uppercase">Select size</legend>
              <div className="showroom-size-row">{quick.sizes.map(s => <button key={s} type="button" aria-pressed={s===size} onClick={() => {setSize(s);setProblem('');}}>{s}</button>)}</div>
            </fieldset>
            <button type="button" disabled={!size} className="showroom-quick-add font-wide uppercase" onClick={() => {
              if (!size || !quick.sizes.includes(size)) return;
              if (onAdd(quick, size)) {
                // React opens the bag after this event; release the old top layer now.
                dialog.current?.close();
                setQuick(null);
              } else setProblem('Bag limit reached for this size.');
            }}>Add to bag <span>{formatPrice(quick.price)}</span></button>
            {problem && <p className="showroom-error" role="status">{problem}</p>}
          </section>
        </div>}
      </dialog>
    </div>
  );
}

function ShowroomInterior({products, featured, onOpen, onQuickAdd}: {products: readonly ShowroomProduct[]; featured: string[]; onOpen: (product: ShowroomProduct) => void; onQuickAdd: (product: ShowroomProduct) => void}) {
  const ordered = [...featured.map(id => products.find(p => p.id === id)).filter((p): p is ShowroomProduct => !!p), ...products.filter(p => !featured.includes(p.id))];
  const canHang = (p: ShowroomProduct) => p.category === 'outerwear' || p.category === 'dresses' || p.category === 'tailoring';
  const rack = products.slice(-4).filter(canHang);
  for (const p of ordered) if (rack.length < 4 && canHang(p) && !rack.includes(p)) rack.push(p);
  for (const p of ordered) if (rack.length < 4 && !rack.includes(p)) rack.push(p);
  const shelves = ordered.filter(p => !rack.includes(p)).slice(0, 10);
  const rows = [shelves.slice(0,3), shelves.slice(3,5), shelves.slice(5,8), shelves.slice(8,10)];
  return (
    <section className="showroom-room" aria-label="Shoppable digital showroom">
      <div className="showroom-light" aria-hidden="true" /><div className="showroom-floor" aria-hidden="true" />

      <div className="showroom-fixtures">
        <div className="showroom-shelves">
          {rows.map((row, i) => <div key={i} className="showroom-shelf">
            <span className="showroom-shelf-wood" aria-hidden="true" />
            {row.map((p,j) => <RoomPiece key={p.id} product={p} position={(j+1)/(row.length+1)*100} onOpen={() => onOpen(p)} onQuickAdd={() => onQuickAdd(p)} />)}
          </div>)}
        </div>
        <div className="showroom-rack">
          <span className="showroom-rack-metal" aria-hidden="true" />
          {rack.map((p,j) => <RoomPiece key={p.id} garment product={p} position={13 + j*(74/Math.max(1,rack.length-1))} onOpen={() => onOpen(p)} onQuickAdd={() => onQuickAdd(p)} />)}
        </div>
      </div>
    </section>
  );
}

function RoomPiece({product, position, garment, onOpen, onQuickAdd}: {product: ShowroomProduct; position:number; garment?:boolean; onOpen:()=>void; onQuickAdd:()=>void}) {
  return <div className="showroom-room-piece" data-hanging={garment || undefined} style={{'--piece-x': `${position}%`} as CSSProperties}>
    {garment && <svg className="showroom-hanger" viewBox="0 0 60 26" aria-hidden="true"><path d="M30 8V6c0-3 4-3 4-5M30 8 5 20h50Z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>}
    <ProductImage product={product} />
    <button type="button" className="showroom-piece-trigger" aria-haspopup="dialog" aria-label={`Quick view ${product.name}`} onClick={onOpen}>
      <span className="showroom-hotspot" aria-hidden="true" />
    </button>
    <span className="showroom-preview">
      <strong>{product.name}</strong><span>{formatPrice(product.price)}</span>
      <button type="button" aria-label={`Quick add ${product.name}`} onClick={onQuickAdd}>Quick add ＋</button>
    </span>
  </div>;
}

function ProductCard({product, number, studio, onOpen}: {product: ShowroomProduct; number: number; studio: boolean; onOpen: () => void}) {
  if (studio) return <article className="showroom-product-card studio-product-card">
    <div className="studio-product-media"><ProductImage product={product} editorial /></div>
    <div className="studio-product-details">
      <div className="studio-product-copy">
        <h3 className="uppercase"><span className="studio-card-index" aria-hidden="true">{String(number).padStart(2, '0')} / </span>{product.name}</h3>
        <p>{formatPrice(product.price)} <span className="studio-card-house">· Studio Odaline</span></p>
      </div>
      <button type="button" className="showroom-card-add" aria-haspopup="dialog" aria-label={`Select size for ${product.name}`} onClick={onOpen}>+</button>
    </div>
  </article>;
  return <article className="showroom-product-card">
    <div className="showroom-card-copy">
      <p className="showroom-kicker font-wide uppercase">{String(number).padStart(2,'0')} · {categoryLabels[product.category]}</p>
      <h3 className="font-serif italic">{product.name}</h3>
      <p>{formatPrice(product.price)}</p>
    </div>
    <ProductImage product={product} editorial />
    <button type="button" className="showroom-card-add" aria-haspopup="dialog" aria-label={`Select size for ${product.name}`} onClick={onOpen}>+</button>
  </article>;
}

function ProductImage({product, editorial}: {product: ShowroomProduct; editorial?: boolean}) {
  const [failed, setFailed] = useState('');
  // The primary look piece is actually worn in this image; do not imply this for other pieces.
  const primary = editorial && /\/p-(0[1-8])-1\.webp$/.exec(product.image);
  const model = (editorial && product.modelImage) || (primary ? publicAsset(`media/looks/look-${primary[1]}.webp`) : '');
  const image = model && failed !== model ? model : product.image;
  return image && failed !== image
    ? <img src={image} alt="" loading="lazy" decoding="async" onError={() => setFailed(image)} />
    : <span className="showroom-photo-unavailable">Photo unavailable</span>;
}
