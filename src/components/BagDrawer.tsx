import {useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent} from 'react';
import {pad2, price} from '../content';
import {silkLabel} from '../lib/silk';
import {loadManifest, type Manifest} from '../lib/assets';
import {BAG_LIMIT, bagDisplayColour, bagLineKey, bagProduct, bagSubtotal, type BagItem} from '../lib/bag';

interface Props {
  open: boolean;
  items: BagItem[];
  onDismiss: () => void;
  onCheckout: () => void;
  onSize: (id: string, size: string) => boolean;
  onQuantity: (id: string, delta: -1 | 1) => void;
  onRemove: (id: string) => void;
}

export default function BagDrawer({open, items, onDismiss, onCheckout, onSize, onQuantity, onRemove}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pendingSizeFocus = useRef<{next: string; previous: string} | null>(null);
  const [openSizeKey, setOpenSizeKey] = useState<string | null>(null);
  const [activeSizeIndex, setActiveSizeIndex] = useState(0);
  const [menuBounds, setMenuBounds] = useState({left: 0, width: 0, top: 0, maxHeight: 0});
  const closeRef = useRef<HTMLButtonElement>(null);
  const [sizeNotice,setSizeNotice] = useState('');
  const [shots, setShots] = useState<Manifest['products']>({});

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      closeRef.current?.focus({preventScroll: true});
    } else if (!open) {
      setOpenSizeKey(null);
      setSizeNotice('');
      if (dialog.open) dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void loadManifest().then(manifest => {if (alive) setShots(manifest.products);});
    return () => {alive = false;};
  }, [open]);

  const openItem = items.find(item => bagLineKey(item) === openSizeKey);
  const openProduct = openItem && bagProduct(openItem);
  const openSizes = openProduct ? openProduct.sizes : [];
  const listboxId = 'bag-size-options';

  function sizeTrigger(key: string) {
    return Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>('[data-bag-size-key]') ?? [])
      .find(button => button.dataset.bagSizeKey === key);
  }

  function closeSize(restoreFocus = false) {
    if (restoreFocus && openSizeKey) sizeTrigger(openSizeKey)?.focus({preventScroll: true});
    setOpenSizeKey(null);
  }

  function toggleSize(item: BagItem, sizes: readonly string[], trigger: HTMLButtonElement, forceOpen = false) {
    const key = bagLineKey(item);
    if (openSizeKey === key && !forceOpen) {closeSize(true); return;}
    const panel = panelRef.current?.getBoundingClientRect();
    if (!panel) return;
    const anchor = trigger.getBoundingClientRect();
    const width = Math.min(Math.max(112, anchor.width), panel.width - 16);
    const left = Math.max(8, Math.min(anchor.left - panel.left, panel.width - width - 8));
    const below = panel.bottom - anchor.bottom - 12;
    const above = anchor.top - panel.top - 12;
    const height = sizes.length * 44 + 2;
    const opensUp = below < height && above > below;
    const maxHeight = Math.min(height, Math.max(0, opensUp ? above : below));
    const top = opensUp ? anchor.top - panel.top - maxHeight - 4 : anchor.bottom - panel.top + 4;
    setMenuBounds({left, width, top, maxHeight});
    setActiveSizeIndex(Math.max(0, sizes.indexOf(item.size)));
    setSizeNotice('');
    setOpenSizeKey(key);
  }

  useLayoutEffect(() => {
    if (open && openSizeKey) menuRef.current?.focus({preventScroll: true});
  }, [open, openSizeKey]);

  useLayoutEffect(() => {
    const pending = pendingSizeFocus.current;
    if (!open || !pending) return;
    pendingSizeFocus.current = null;
    (sizeTrigger(pending.next) ?? sizeTrigger(pending.previous) ?? closeRef.current)?.focus({preventScroll: true});
  }, [open, openSizeKey, items]);

  useLayoutEffect(() => {
    if (!openSizeKey) return;
    const menu = menuRef.current;
    const active = menu?.querySelector<HTMLElement>('[data-active-size]');
    if (!menu || !active) return;
    const top = active.offsetTop;
    if (top < menu.scrollTop) menu.scrollTop = top;
    else if (top + active.offsetHeight > menu.scrollTop + menu.clientHeight) {
      menu.scrollTop = top + active.offsetHeight - menu.clientHeight;
    }
  }, [openSizeKey, activeSizeIndex]);

  useEffect(() => {
    if (!open || !openSizeKey) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target;
      if (!(target instanceof Node) || target === dialogRef.current ||
        menuRef.current?.contains(target) || sizeTrigger(openSizeKey)?.contains(target)) return;
      if (document.activeElement === menuRef.current) sizeTrigger(openSizeKey)?.focus({preventScroll: true});
      setOpenSizeKey(null);
    };
    const handleResize = () => {
      sizeTrigger(openSizeKey)?.focus({preventScroll: true});
      setOpenSizeKey(null);
    };
    document.addEventListener('pointerdown', handleOutside, true);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [open, openSizeKey]);

  function selectSize(size: string) {
    if (!openItem || !openSizeKey) return;
    if (size === openItem.size) {closeSize(true); return;}
    pendingSizeFocus.current = {previous: openSizeKey, next: bagLineKey({...openItem, size})};
    if (!onSize(openSizeKey, size)) setSizeNotice('This size change would exceed the bag limit. Your items were kept.');
    closeSize();
  }

  function onListKey(e: KeyboardEvent<HTMLDivElement>) {
    const last = openSizes.length - 1;
    if (e.key === 'Tab') {closeSize(true); return;}
    switch (e.key) {
      case 'Escape': closeSize(true); break;
      case 'ArrowDown': setActiveSizeIndex(index => Math.min(last, index + 1)); break;
      case 'ArrowUp': setActiveSizeIndex(index => Math.max(0, index - 1)); break;
      case 'Home': setActiveSizeIndex(0); break;
      case 'End': setActiveSizeIndex(last); break;
      case 'Enter':
      case ' ': if (openSizes[activeSizeIndex]) selectSize(openSizes[activeSizeIndex]); break;
      default: return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  function onBackdrop(e: MouseEvent<HTMLDialogElement>) {
    if (e.target !== e.currentTarget) return;
    if (openSizeKey) closeSize(true);
    else onDismiss();
  }

  const count = items.reduce((sum, item) => sum + item.qty, 0);

  function keepFocusAfterRemove(id: string, remove: () => void) {
    const rows = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('[data-bag-line]') ?? []);
    const i = rows.findIndex(row => row.dataset.bagLine === id);
    const next = (rows[i + 1] ?? rows[i - 1])?.querySelector<HTMLButtonElement>('[data-remove-item]');
    remove();
    (next ?? closeRef.current)?.focus({preventScroll:true});
  }

  return (
    <dialog id="shopping-bag" ref={dialogRef} data-bag-drawer className="bag-drawer"
      aria-labelledby="shopping-bag-title"
      onCancel={e => {e.preventDefault(); if (openSizeKey) closeSize(true); else onDismiss();}}
      onClose={onDismiss}
      onClick={onBackdrop}>
      <div className="bag-panel" ref={panelRef}>
        <header className="bag-heading">
          <div>
            <h2 id="shopping-bag-title" className="font-wide uppercase">Shopping bag</h2>
            <p className="font-sans bag-meta" aria-live="polite">{count} {count === 1 ? 'piece' : 'pieces'}</p>
          </div>
          <button ref={closeRef} type="button" className="bag-close" aria-label="Close shopping bag" onClick={onDismiss}>
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true"><path d="m3 3 10 10m0-10L3 13"/></svg>
          </button>
        </header>
        <div className="bag-body" onScroll={() => {if (openSizeKey) closeSize(true);}}>
          {items.length ? <ul className="bag-lines">{items.map(item => {
            const product = bagProduct(item);
            if (!product) return null;
            const shot = item.source !== 'showroom' ? shots[pad2(item.lookIndex+1)]?.[item.productIndex] : undefined;
            const sizes = product.sizes;
            const key = bagLineKey(item);
            const colour = bagDisplayColour(item);
            const variant = `${product.name}${colour ? `, ${silkLabel(colour)}` : ''}, ${item.size}`;
            return (
              <li className="bag-line" data-bag-line={key} key={key}>
                <div className="bag-photo" data-silk-colour={colour}>{shot ? <img src={shot.src} width={shot.w} height={shot.h} alt="" /> : product.image && <img src={product.image} alt="" />}</div>
                <div className="bag-line-copy">
                  <p className="bag-look font-wide bag-meta uppercase">{product.label}</p>
                  <h3 className="font-wide uppercase">{product.name}</h3>
                  {colour && <p className="bag-silk-colour">{silkLabel(colour)} Poplin</p>}
                  <p className="bag-unit font-sans bag-meta">{price(product.price)} each</p>
                  <div className="bag-options">
                    <div className="bag-size font-wide uppercase">
                      <span aria-hidden="true">Size</span>
                      <button type="button" className="bag-size-trigger font-sans" data-bag-size-key={key}
                        aria-label={`Size for ${product.name}${colour ? `, ${silkLabel(colour)}` : ''}: ${item.size}`} aria-haspopup="listbox"
                        aria-expanded={openSizeKey === key} aria-controls={openSizeKey === key ? listboxId : undefined}
                        onClick={e => toggleSize(item, sizes, e.currentTarget)}
                        onKeyDown={e => {
                          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
                          e.preventDefault();
                          toggleSize(item, sizes, e.currentTarget, true);
                        }}>
                        {item.size}
                        <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5"/></svg>
                      </button>
                    </div>
                    <div className="bag-qty font-sans" role="group" aria-label={`Quantity for ${variant}`}>
                      <button type="button" aria-label={`Decrease ${variant} quantity`} onClick={() => item.qty === 1 ? keepFocusAfterRemove(key, () => onQuantity(key,-1)) : onQuantity(key,-1)}>−</button>
                      <span aria-live="polite">{item.qty}</span>
                      <button type="button" disabled={item.qty === BAG_LIMIT} aria-label={`Increase ${variant} quantity`} onClick={() => onQuantity(key,1)}>+</button>
                    </div>
                  </div>
                  <button type="button" className="bag-remove font-wide uppercase" data-remove-item
                    aria-label={`Remove ${variant}`} onClick={() => keepFocusAfterRemove(key, () => onRemove(key))}>Remove</button>
                </div>
                <strong className="bag-line-total font-sans">{price(product.price*item.qty)}</strong>
              </li>
            );
          })}</ul> : <div className="bag-empty"><p className="font-serif italic">Your bag is empty.</p><p className="font-sans bag-meta">Add a piece from Collection or Brands to see it here.</p></div>}
        </div>
        <footer className="bag-footer">
          {sizeNotice && <p role="status">{sizeNotice}</p>}
          <div className="bag-subtotal"><span className="font-wide uppercase">Subtotal</span><output className="font-sans" aria-live="polite">{price(bagSubtotal(items))}</output></div>
          <p className="font-serif italic bag-meta">Demo checkout. No real payments.</p>
          {items.length > 0 ? <button type="button" className="bag-continue bag-checkout font-wide uppercase" onClick={onCheckout}>Proceed to checkout <span aria-hidden="true">→</span></button>
            : <button type="button" className="bag-continue font-wide uppercase" onClick={onDismiss}>Continue browsing</button>}
        </footer>
        {/* Outside the scrolling body, but inside the dialog's top layer and focus trap. */}
        {openItem && openProduct && <div ref={menuRef} id={listboxId} className="bag-size-menu"
          style={menuBounds} role="listbox" tabIndex={-1} aria-label={`Sizes for ${openProduct.name}`}
          aria-activedescendant={`${listboxId}-${activeSizeIndex}`} onKeyDown={onListKey}>
          {openSizes.map((size, index) => <button key={size} id={`${listboxId}-${index}`} type="button"
            className="bag-size-option font-sans" role="option" tabIndex={-1} aria-selected={openItem.size === size}
            data-active-size={activeSizeIndex === index ? '' : undefined}
            onMouseDown={e => e.preventDefault()} onClick={() => selectSize(size)}>
            <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="m2 6 2.5 2.5L10 3"/></svg>
            {size}
          </button>)}
        </div>}
      </div>
    </dialog>
  );
}
