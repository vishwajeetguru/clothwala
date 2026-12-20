import {useEffect, useRef, useState} from 'react';
import {brand, looks, pad2, type Look} from '../content';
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
    } else if (!open && panel.open) {
      panel.close();
    }
  }, [open]);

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
        <header className="overview-head">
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
                className="overview-card"
                type="button"
                aria-current={index === active ? 'true' : undefined}
                aria-label={`Look ${id}: ${look.title}, ${look.products.length} pieces`}
                onClick={() => onSelect(index)}
              >
                <span className="overview-number font-wide text-eyebrow uppercase">Look {id}</span>
                <GridPhoto look={look} src={images?.[id]?.src} />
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

function GridPhoto({look, src}: {look: Look; src?: string}) {
  const [ready, setReady] = useState<string>();
  const t = look.tones;
  return (
    <span className="overview-figure" aria-hidden="true">
      <svg viewBox="0 0 100 240" className={ready === src && src ? 'is-covered' : undefined} fill="none">
        <ellipse cx="50" cy="232" rx="29" ry="3" fill="currentColor" opacity=".1" />
        <path d="M36 130h28l-2 92H52l-2-61-3 61H37Z" fill={t.long ? t.skin : t.bottom} />
        <path d="M36 219h11v9H30v-3Zm17 0h10l6 6v3H53Z" fill={t.shoe} />
        {t.long && <path d="M33 91h34l7 96H26Z" fill={t.bottom} />}
        <path d="M40 42h20l12 8 9 70-9 2-9-54 3 55H34l3-55-9 54-9-2 9-70Z" fill={t.top} />
        <path d="m28 53-4 56m48-56 4 56M42 46l-2 73" stroke="currentColor" strokeOpacity=".12" />
        <path d="M45 34h10v12H45Z" fill={t.skin} />
        <ellipse cx="50" cy="22" rx="13" ry="17" fill={t.hair} />
        <ellipse cx="50" cy="25" rx="10" ry="13" fill={t.skin} />
      </svg>
      {src && <img src={src} alt="" draggable={false} decoding="async" data-loaded={ready === src} onLoad={() => setReady(src)} onError={() => setReady(undefined)} />}
    </span>
  );
}
