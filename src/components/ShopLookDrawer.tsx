import {useEffect, useId, useRef, useState} from 'react';
import {looks, pad2, price, type Product} from '../content';
import {mediaManifest} from '../lib/assets';
import {sizesFor} from '../lib/bag';
import './shop-look-drawer.css';

interface Props {
  lookIndex: number | null;
  packshots: Record<string,string>;
  bagCount: number;
  onClose: () => void;
  onAdd: (id: string,size: string) => boolean;
  onBag: () => void;
}

export default function ShopLookDrawer({lookIndex,packshots,bagCount,onClose,onAdd,onBag}:Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const look = lookIndex !== null ? looks[lookIndex] : undefined;
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (look && !dialog.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      closeButton.current?.focus({preventScroll:true});
    } else if (!look && dialog.open) {
      dialog.close();
      opener.current?.focus({preventScroll:true});
    }
  },[look]);
  return <dialog id="shop-look-drawer" ref={ref} data-shop-look-drawer="" className="shop-look-drawer"
    aria-labelledby={titleId} onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    {look && lookIndex !== null && <div className="shop-look-panel">
      <header>
        <div><p>Look {pad2(lookIndex + 1)} · {look.title}</p><h2 id={titleId}>Shop the look</h2></div>
        <button type="button" className="shop-look-close" ref={closeButton} aria-label="Close Shop the Look" onClick={onClose}>×</button>
      </header>
      <div className="shop-look-pieces" aria-label="All three pieces">
        {look.products.map((piece,index)=>{
          const image = mediaManifest.products[pad2(lookIndex + 1)]?.[index];
          const id = `${lookIndex}-${index}`;
          return <ShopPiece key={id} piece={piece} image={image ? packshots[image.src] ?? image.src : undefined}
            onAdd={size=>onAdd(id,size)}/>;
        })}
      </div>
      <footer><button type="button" onClick={()=>{
        ref.current?.close();
        onClose();
        onBag();
      }}>View bag ({bagCount})</button></footer>
    </div>}
  </dialog>;
}

function ShopPiece({piece,image,onAdd}: {piece:Product;image?:string;onAdd:(size:string)=>boolean}) {
  const sizes = sizesFor(piece.kind);
  const [size,setSize] = useState(sizes.length === 1 ? sizes[0] : '');
  const [message,setMessage] = useState('');
  return <article className="shop-look-piece">
    <div className="shop-look-image">{image && <img src={image} alt="" />}</div>
    <div className="shop-look-copy">
      <h3>{piece.name}</h3><p>{price(piece.price)}</p>
      <fieldset><legend>Choose size</legend><div className="shop-look-sizes">
        {sizes.map(pick=><button type="button" aria-pressed={size===pick} key={pick}
          onClick={()=>{setSize(pick);setMessage('');}}>{pick}</button>)}
      </div></fieldset>
      <button type="button" className="shop-look-add" disabled={!size}
        aria-label={`Add ${piece.name} to bag`}
        onClick={()=>{if(size)setMessage(onAdd(size) ? `Added size ${size}` : 'Bag limit reached for this size.');}}>Add to bag</button>
      {message && <p role="status" className="shop-look-feedback">{message}</p>}
    </div>
  </article>;
}
