import {useEffect, useRef, useState} from 'react';
import {brand, looks, pad2} from '../content';
import {loadManifest, type Manifest} from '../lib/assets';
import './lookbook-grid.css';

interface Props {
  open: boolean;
  active: number;
  onClose: () => void;
  onSelect: (index: number) => void;
}

export default function LookbookGrid({open, active, onClose, onSelect}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeControl = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const activeCard = useRef<HTMLButtonElement>(null);
  const [images, setImages] = useState<Manifest['looks'] | null>(null);

  useEffect(() => {
    if (!open || images) return;
    let subscribed = true;
    void loadManifest().then(({looks}) => {if (subscribed) setImages(looks);});
    return () => {subscribed = false;};
  }, [open, images]);

  useEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    if (open && !panel.open) {
      panel.showModal();
      panel.scrollTop = 0;
      closeControl.current?.focus({preventScroll: true});
      const card = activeCard.current;
      if (card) {
        const cardRect = card.getBoundingClientRect();
        const panelRect = panel.getBoundingClientRect();
        const top = header.current?.getBoundingClientRect().bottom ?? panelRect.top;
        if (cardRect.bottom > panelRect.bottom || cardRect.top < top) {
          const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          panel.scrollTo({
            top: Math.max(0, cardRect.top - top - 8),
            behavior: reducedMotion ? 'instant' : 'smooth',
          });
        }
      }
    } else if (!open && panel.open) {
      panel.close();
    }
  }, [open, active]);

  return (
    <dialog
      ref={dialog}
      id="lookbook-overview"
      data-lookbook-overview=""
      className="lookbook-overview"
      aria-label="Lookbook overview grid"
      aria-modal="true"
      onCancel={(event) => {event.preventDefault();onClose();}}
    >
      <div className="overview-sheet">
        <header ref={header} className="overview-head">
          <h2 className="font-wide text-logo uppercase">Overview <span aria-hidden>•</span> All looks</h2>
          <p className="overview-season font-serif text-title text-mute italic">{brand.season} — Salt Line</p>
          <button ref={closeControl} type="button" className="overview-close font-wide text-util uppercase" onClick={onClose} aria-label="Close overview">
            <span aria-hidden="true">×</span><span>Close grid</span>
          </button>
        </header>
        <div className="overview-grid">
          {looks.map((look, index) => {
            const id = pad2(index + 1);
            return (
              <button
                key={id}
                ref={index === active ? activeCard : undefined}
                className="overview-card"
                type="button"
                aria-current={index === active ? 'true' : undefined}
                aria-label={`Look ${id}: ${look.title}, ${look.products.length} pieces`}
                onClick={() => onSelect(index)}
              >
                <span className="overview-number font-wide text-eyebrow uppercase">Look {id}</span>
                <GridPhoto key={images?.[id]?.src ?? id} src={images?.[id]?.src} inventoryReady={images !== null} />
                <span className="overview-enter font-wide text-util uppercase" aria-hidden="true">→ Click to enter runway</span>
                <span className="overview-card-caption">
                  <span className="font-serif text-title italic">{look.title}</span>
                  <span className="overview-pieces font-wide text-eyebrow text-mute uppercase">{look.products.length} pieces +</span>
                </span>
              </button>
            );
          })}
        </div>
        <footer className="overview-foot font-wide text-eyebrow uppercase">
          <span>Click any look to jump to runway view</span>
          <span>{looks.length} looks · {brand.season}</span>
        </footer>
      </div>
    </dialog>
  );
}

function GridPhoto({src, inventoryReady}: {src?: string; inventoryReady: boolean}) {
  const [status, setStatus] = useState<'pending' | 'loaded' | 'failed'>('pending');
  return (
    <span className="overview-figure" aria-hidden="true">
      {status !== 'loaded' && (
        <span className="overview-image-fallback">
          <svg viewBox="0 0 28 22" width="28" height="22" fill="none" stroke="currentColor" strokeWidth="1.2">
            <rect x="1" y="1" width="26" height="20" rx="2" />
            <circle cx="9" cy="7" r="2" />
            <path d="m2 17 7-5 4 3 5-6 8 8" />
          </svg>
          {((inventoryReady && !src) || status === 'failed') && <span>Image unavailable</span>}
        </span>
      )}
      {src && status !== 'failed' && (
        <img src={src} alt="" draggable={false} decoding="async" data-loaded={status === 'loaded'} onLoad={() => setStatus('loaded')} onError={() => setStatus('failed')} />
      )}
    </span>
  );
}
