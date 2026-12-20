import {publicAsset} from '../lib/public-asset';
import {useId, useRef, useState, useSyncExternalStore, type CSSProperties} from 'react';
import {price} from '../content';
import type {Brand, ShowroomProduct} from '../lib/brands';
import './studio-showroom-banner.css';

interface Props {
  brand: Brand;
  onOpen: (product: ShowroomProduct) => void;
  onQuickAdd: (product: ShowroomProduct) => void;
}

// Coordinates come from the photographed fixtures, before the two art-directed crops.
// Each dot links to a related Studio catalogue piece, not a claimed stock-photo SKU.
const pins = [
  {key:'06-1', x:19, y:48},
  {key:'brown-shirt-dress', x:39, y:49},
  {key:'folded-knit', x:49.5, y:62.3},
  {key:'camel-overcoat', x:78.5, y:51},
  {key:'natural-mary-jane', x:13.5, y:73},
] as const;
const photoPage = 'https://www.pexels.com/photo/clothes-hanging-on-a-boutique-5418897/';
const cropOffset = (y: number, top: number, span: number, ratio: number) => `${((y - top) / span - .5) * 100 / ratio}cqw`;

const studioFormat = '(width < 48rem)';
const widePhoto = {src: publicAsset('media/showroom/studio-interior-wide.webp'), layout: 'wide'} as const;
const phonePhoto = {src: publicAsset('media/showroom/studio-interior-phone.webp'), layout: 'phone'} as const;
const watchFormat = (notify: () => void) => {
  const query = window.matchMedia(studioFormat);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};
const isPhone = () => window.matchMedia(studioFormat).matches;

export default function StudioShowroomBanner({brand, onOpen, onQuickAdd}: Props) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const phone = useSyncExternalStore(watchFormat, isPhone, () => false);
  const [photoFailures, setPhotoFailures] = useState<ReadonlySet<string>>(() => new Set());
  const photo = (phone ? [phonePhoto, widePhoto] : [widePhoto]).find(candidate => !photoFailures.has(candidate.src));
  const selectionId = useId();
  const activeTrigger = useRef<HTMLButtonElement | null>(null);
  const selected = brand.products.find(item => item.id === `brand:${brand.id}:${activeKey}`);

  function closeSelection() {
    setActiveKey(null);
    activeTrigger.current?.focus({preventScroll: true});
  }
  return (
    <figure className="studio-photo" aria-label="Photographic showroom with shoppable collection links"
      onKeyDown={event => {if (event.key === 'Escape' && activeKey) {event.preventDefault();closeSelection();}}}>
      <div className="studio-photo-frame" data-photo-layout={photo?.layout ?? (phone ? 'phone' : 'wide')}>
        {photo ? <img key={photo.src} className="studio-photo-image" src={photo.src}
          alt="Sunlit fashion boutique with tall wood-framed windows, garment rails, folded layers and a pale stone fireplace."
          decoding="async" fetchPriority="high"
          onError={() => setPhotoFailures(failed => new Set([...failed, photo.src]))} />
          : <div className="studio-photo-fallback">Showroom photo unavailable. You can still explore the pieces below.</div>}
        <div className="studio-photo-targets">
          {pins.map(({key,x,y}) => {
            const product = brand.products.find(item => item.id === `brand:${brand.id}:${key}`);
            if (!product) return null;
            const active = activeKey === key;
            return (
              <div key={key} className="studio-photo-marker"
                  style={{'--photo-x': `${x}%`, '--photo-y-wide': cropOffset(y, 33.8, 41.9, 3.575), '--photo-y-phone': cropOffset(y, 16.3, 78.2, 1.915)} as CSSProperties}>
                <button type="button" className="studio-photo-dot"
                  aria-label={`Explore ${product.name}`} aria-expanded={active}
                  aria-controls={selectionId}
                  onClick={event => {
                    activeTrigger.current = event.currentTarget;
                    setActiveKey(active ? null : key);
                  }}>
                  <span aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
        <div className="studio-photo-caption">
          {photo && <a href={photoPage} target="_blank" rel="noreferrer" aria-label="Reference interior photo by Arina Krasnikova on Pexels (opens in a new tab)">Reference interior · Arina Krasnikova</a>}
          <span>Tap hotspots to explore the showroom <span aria-hidden="true">·</span> {brand.bestsellers} curated bestsellers</span>
        </div>
      </div>
      <div id={selectionId} className="studio-photo-selection">
        <p className="sr-only" role="status">{selected ? `${selected.name}, ${price(selected.price)}. Quick view and add below the showroom photo.` : ''}</p>
        {selected && <div className="studio-photo-preview">
          <img className="studio-photo-selection-thumb" src={selected.image} width={48} height={56}
            decoding="async" alt="" onError={event=>{event.currentTarget.hidden=true;}} key={selected.id} />
          <p className="studio-photo-selection-copy">
            <strong>{selected.name}</strong>
            <span>{price(selected.price)}</span>
          </p>
          <button type="button" className="studio-photo-view" onClick={() => onOpen(selected)}
            aria-haspopup="dialog" aria-label={`Quick view ${selected.name}, ${price(selected.price)}`}>Quick view</button>
          <button type="button" className="studio-photo-add" onClick={() => onQuickAdd(selected)}
            aria-label={`Quick add ${selected.name}`}>+</button>
          <button type="button" className="studio-photo-close" onClick={closeSelection} aria-label="Close showroom preview">×</button>
        </div>}
      </div>
    </figure>
  );
}
