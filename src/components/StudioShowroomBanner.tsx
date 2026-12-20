import {publicAsset} from '../lib/public-asset';
import {useState, type CSSProperties} from 'react';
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

export default function StudioShowroomBanner({brand, onOpen, onQuickAdd}: Props) {
  const [activeKey, setActiveKey] = useState<string | null>('camel-overcoat');
  return (
    <figure className="studio-photo" aria-label="Photographic showroom with shoppable collection links"
      onKeyDown={event => {if (event.key === 'Escape' && activeKey) {event.preventDefault();setActiveKey(null);}}}>
      <picture>
        <source media="(width < 48rem)" srcSet={publicAsset('media/showroom/studio-interior-phone.webp')} />
        <img className="studio-photo-image" src={publicAsset('media/showroom/studio-interior-wide.webp')} alt="Sunlit fashion boutique with tall wood-framed windows, garment rails, folded layers and a pale stone fireplace."
          width={1900} height={532} decoding="async" fetchPriority="high" />
      </picture>
      <div className="studio-photo-targets">
        {pins.map(({key,x,y}) => {
          const product = brand.products.find(item => item.id === `brand:${brand.id}:${key}`);
          if (!product) return null;
          const active = activeKey === key;
          return (
            <div key={key} className="studio-photo-marker"
              data-photo-active={active || undefined} data-popup-above={y > 59 || undefined}
              style={{'--photo-x': `${x}%`, '--photo-y-wide': cropOffset(y, 33.8, 41.9, 3.575), '--photo-y-phone': cropOffset(y, 16.3, 78.2, 1.915)} as CSSProperties}>
              <button type="button" className="studio-photo-dot"
                aria-label={`Explore ${product.name}`} aria-expanded={active}
                aria-controls={active ? 'studio-photo-selection' : undefined}
                onClick={() => setActiveKey(active ? null : key)}>
                <span aria-hidden="true" />
              </button>
              {active && (
                <div id="studio-photo-selection" className="studio-photo-preview">
                  <button type="button" className="studio-photo-view" onClick={() => onOpen(product)} aria-haspopup="dialog"
                    aria-label={`Quick view ${product.name}, ${price(product.price)}`}>
                    {product.name}<span aria-hidden="true"> • </span>{price(product.price)}
                  </button>
                  <button type="button" className="studio-photo-add" onClick={() => onQuickAdd(product)} aria-label={`Quick add ${product.name}`}>+</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <figcaption className="studio-photo-caption">
        <a href={photoPage} target="_blank" rel="noreferrer" aria-label="Reference interior photo by Arina Krasnikova on Pexels (opens in a new tab)">Reference interior · Arina Krasnikova</a>
        <span>Tap hotspots to explore the showroom <span aria-hidden="true">·</span> {brand.bestsellers} curated bestsellers</span>
      </figcaption>
    </figure>
  );
}
