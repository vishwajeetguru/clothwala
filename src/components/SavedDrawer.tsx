import {useEffect, useRef, useState} from 'react';
import {looks, pad2, price, type Product} from '../content';
import {loadManifest, type Manifest} from '../lib/assets';
import {sizesFor} from '../lib/bag';
import './saved-drawer.css';

export interface SavedItem {
  id: string;
  lookIndex: number;
  productIndex: number;
  addedAt: number;
}

interface Props {
  open: boolean;
  items: SavedItem[];
  onDismiss: () => void;
  onBackToRunway: () => void;
  onRemove: (id: string) => void;
  onAdd: (id: string, size: string) => boolean;
  onMoveAll: (selections: ReadonlyMap<string, string>) => {moved: number; failed: number};
  onShopLook: (index: number) => void;
}

export default function SavedDrawer({open, items, onDismiss, onBackToRunway, onRemove, onAdd, onMoveAll, onShopLook}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [manifest, setManifest] = useState<Manifest>();
  const [status, setStatus] = useState('');
  const [lastAdded, setLastAdded] = useState<string>();
  const [selected, setSelected] = useState<Record<string, string>>({});
  const sizeInputs = useRef(new Map<string, HTMLButtonElement>());
  const valid = items.filter(item => !!looks[item.lookIndex]?.products[item.productIndex]);
  const groups = new Map<number, SavedItem[]>();
  for (const item of [...valid].sort((a, b) => b.addedAt - a.addedAt)) {
    const group = groups.get(item.lookIndex);
    if (group) group.push(item);
    else groups.set(item.lookIndex, [item]);
  }

  useEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    if (open && !panel.open) {
      panel.showModal();
      setStatus('');
      setLastAdded(undefined);
      close.current?.focus({preventScroll: true});
    } else if (!open && panel.open) panel.close();
  }, [open]);

  useEffect(() => {
    if (!open || manifest) return;
    let alive = true;
    void loadManifest().then(next => {if (alive) setManifest(next);});
    return () => {alive = false;};
  }, [open, manifest]);

  function remove(item: SavedItem, product: Product) {
    const buttons = Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('[data-saved-remove]') ?? []);
    const i = buttons.findIndex(button => button.dataset.savedRemove === item.id);
    const next = buttons[i + 1] ?? buttons[i - 1] ?? close.current;
    onRemove(item.id);
    setSelected(previous => {
      const remaining = {...previous};
      delete remaining[selectionKey(item)];
      return remaining;
    });
    setStatus(`${product.name} was removed from saved items.`);
    next?.focus({preventScroll: true});
  }

  // The timestamp keeps choices through close/reopen, but not through a fresh save.
  function selectionKey(item: SavedItem) {return `${item.id}:${item.addedAt}`;}
  function selection(item: SavedItem) {
    const options = sizesFor(looks[item.lookIndex].products[item.productIndex].kind);
    return options.length === 1 ? options[0] : options.find(size => size === selected[selectionKey(item)]);
  }

  function moveAll() {
    const selections = new Map<string, string>();
    for (const group of groups.values()) {
      for (const item of group) {
        const size = selection(item);
        if (!size) {
          setStatus('Choose a size for every sized piece before moving all to your bag.');
          sizeInputs.current.get(item.id)?.focus();
          return;
        }
        selections.set(item.id, size);
      }
    }
    const {moved, failed} = onMoveAll(selections);
    if (failed) {
      setStatus(`${moved ? `${moved} ${moved === 1 ? 'piece was' : 'pieces were'} moved to your bag. ` : ''}${failed} ${failed === 1 ? 'piece stayed' : 'pieces stayed'} saved. Check bag quantities or try another size.`);
    }
  }

  function itemLine(item: SavedItem) {
    const product = looks[item.lookIndex].products[item.productIndex];
    const shot = manifest?.products[pad2(item.lookIndex + 1)]?.[item.productIndex];
    const options = sizesFor(product.kind);
    const size = selection(item);
    return (
      <li key={item.id} className="saved-line" data-saved-line={item.id}>
        <SavedPhoto src={shot?.src} tone={product.color} />
        <div className="saved-line-copy">
          <p className="saved-look-number font-wide uppercase">Look {pad2(item.lookIndex + 1)}</p>
          <h3 className="font-wide uppercase">{product.name}</h3>
          <p className="saved-price font-sans">{price(product.price)}</p>
          <div className="saved-line-actions">
            {options.length === 1 ? <span className="saved-one-size font-sans">{options[0]}</span> :
              <fieldset className="saved-size-picker">
                <legend>Choose size<span className="sr-only"> for {product.name}</span></legend>
                <div>{options.map((option, index) => <button type="button" key={option} aria-pressed={size === option}
                  ref={index === 0 ? node => {if (node) sizeInputs.current.set(item.id,node); else sizeInputs.current.delete(item.id);} : undefined}
                  onClick={() => {
                    setSelected(previous => ({...previous, [selectionKey(item)]: option}));
                    if (lastAdded === item.id) setLastAdded(undefined);
                    setStatus('');
                  }}>{option}</button>)}</div>
              </fieldset>}
            <button type="button" className="saved-add font-wide uppercase" disabled={!size}
              aria-label={size ? `Add ${product.name} to bag` : `Choose size before adding ${product.name}`} onClick={() => {
                if (!size) return;
                if (onAdd(item.id, size)) {
                  setLastAdded(item.id);
                  setStatus(`${product.name}, ${size}, was added to your bag.`);
                } else {
                  setLastAdded(undefined);
                  setStatus(`Could not add ${product.name} in ${size}. Check the quantity in your bag or try another size.`);
                }
              }}>{!size ? 'Choose size' : lastAdded === item.id ? 'Added ✓' : 'Add to bag'}</button>
            <button type="button" className="saved-remove font-wide uppercase" data-saved-remove={item.id}
              aria-label={`Remove ${product.name} from saved items`} onClick={() => remove(item, product)}>Remove</button>
          </div>
        </div>
      </li>
    );
  }

  return (
    <dialog ref={dialog} id="saved-items" data-saved-drawer="" className="saved-drawer" aria-labelledby="saved-items-title" aria-modal="true"
      onCancel={event => {event.preventDefault();onDismiss();}}
      onClick={event => {if (event.target === event.currentTarget) onDismiss();}}>
      <div className="saved-panel">
        <header className="saved-heading">
          <div>
            <p className="saved-kicker font-wide uppercase">Your runway edit</p>
            <h2 className="font-wide uppercase" id="saved-items-title">Saved items</h2>
            <p className="saved-count font-sans">{valid.length} {valid.length === 1 ? 'piece' : 'pieces'} saved</p>
          </div>
          <button ref={close} type="button" className="saved-close" aria-label="Close saved items" onClick={onDismiss}>
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true"><path d="m3 3 10 10m0-10L3 13"/></svg>
          </button>
        </header>
        <div className="saved-body">
          {groups.size ? [...groups].map(([index, group]) => {
            if (group.length < 2) return <ul className="saved-list" key={index}>{group.map(itemLine)}</ul>;
            const look = looks[index], id = pad2(index + 1), image = manifest?.looks[id]?.src;
            return (
              <section key={index} className="saved-group" aria-label={`Saved pieces from look ${id}`}>
                <div className="saved-group-intro">
                  <div className="saved-look-preview">
                    <SavedPhoto src={image} tone={look.tones.top} full />
                    {group.slice(0,2).map(item => {
                      const shot = manifest?.products[id]?.[item.productIndex];
                      return <SavedPhoto key={item.id} src={shot?.src} tone={look.products[item.productIndex].color} />;
                    })}
                  </div>
                  <div>
                    <p className="saved-kicker font-wide uppercase">Look {id} · {group.length} saved</p>
                    <h3 className="font-serif italic">{look.title}</h3>
                    <button type="button" className="saved-shop font-wide uppercase" onClick={() => onShopLook(index)}>Shop complete look <span aria-hidden="true">↗</span></button>
                  </div>
                </div>
                <ul className="saved-list">{group.map(itemLine)}</ul>
              </section>
            );
          }) : (
            <div className="saved-empty">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.15" aria-hidden="true"><path d="M12 20.3 4.6 13.2a4.6 4.6 0 0 1 6.5-6.6l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.6Z"/></svg>
              <h3 className="font-serif italic">Nothing saved yet.</h3>
              <p className="font-sans">Tap a heart on the runway to keep a piece here.</p>
              <button type="button" className="saved-shop font-wide uppercase" onClick={onBackToRunway}>Back to the runway ↗</button>
            </div>
          )}
        </div>
        <footer className="saved-footer">
          <p role="status" className="saved-status font-sans">{status}</p>
          {valid.length > 0 && <button type="button" className="saved-move font-wide uppercase" onClick={moveAll}>Move all to bag <span aria-hidden="true">→</span></button>}
          <p className="font-serif italic">Runway preview only. No orders or payments.</p>
        </footer>
      </div>
    </dialog>
  );
}

function SavedPhoto({src, tone, full = false}: {src?: string; tone: string; full?: boolean}) {
  const [failed, setFailed] = useState<string>();
  return (
    <span className={`saved-photo${full ? ' saved-photo-full' : ''}`} aria-hidden="true">
      {src && failed !== src ? <img src={src} alt="" decoding="async" onError={() => setFailed(src)} /> :
        <svg viewBox="0 0 48 65" fill={tone}><path d="M17 14h14l8 6 5 22-6 2-5-17 3 32H12l3-32-5 17-6-2 5-22Z" /><path fill="none" stroke="currentColor" strokeOpacity=".2" d="M24 16v42" /></svg>}
    </span>
  );
}
