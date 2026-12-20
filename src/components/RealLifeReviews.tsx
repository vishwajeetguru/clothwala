import {useEffect, useRef, useState, type KeyboardEvent, type PointerEvent} from 'react';
import {looks, pad2, price} from '../content';

const POPLIN_PHONE_SNIPPETS = [
  'True to size, stunning volume.',
  'Poplin holds its volume…',
  'Sleeves are dramatic.',
  'Incredible drape.',
  'Pockets are deep & practical.',
];
const height = (inches: number) => `${Math.floor(inches / 12)}′${inches % 12}″`;
import {sizesFor} from '../lib/bag';
import {loadManifest, type Manifest} from '../lib/assets';
import {reviewsFor, type ReviewNote} from '../lib/reviews';
import './real-life-reviews.css';

interface Props {
  lookIndex: number;
  open: boolean;
  expandedId: string | null;
  onExpand: (id: string | null) => void;
  allOpen: boolean;
  onAll: (open: boolean) => void;
  onAdd: (productIndex: number, size: string) => boolean;
}

export default function RealLifeReviews({lookIndex, open, expandedId, onExpand, allOpen, onAll, onAdd}: Props) {
  const notes = reviewsFor(lookIndex);
  const chosen = notes.find(note => note.id === expandedId);
  const [images, setImages] = useState<Manifest['looks']>();
  const [notice, setNotice] = useState('');
  const [picked, setPicked] = useState<{note: string; size: string}>();
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(width < 48rem)').matches);
  useEffect(() => {
    const query = window.matchMedia('(width < 48rem)');
    const update = () => setMobile(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const focus = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const look = looks[lookIndex];

  useEffect(() => {
    if (!open || images) return;
    let current = true;
    void loadManifest().then(manifest => {if (current) setImages(manifest.looks);});
    return () => {current = false;};
  }, [open, images]);
  useEffect(() => {
    if (open && (allOpen || expandedId)) {
      const anchor = document.activeElement;
      if (!returnFocus.current && anchor instanceof HTMLElement && anchor.closest('.review-anchor-actions')) {
        returnFocus.current = anchor;
      }
      focus.current?.focus({preventScroll: true});
    } else if (open && returnFocus.current) {
      returnFocus.current.focus({preventScroll: true});
      returnFocus.current = null;
    }
    if (!open) returnFocus.current = null;
    setNotice('');
    setPicked(undefined);
  }, [open, allOpen, expandedId]);

  if (!open || !look || !notes.length) return null;
  const id = pad2(lookIndex + 1);
  const editorial = images?.[id]?.src;
  const average = (notes.reduce((sum, n) => sum + n.rating, 0) / notes.length).toFixed(1);
  const position = chosen ? notes.indexOf(chosen) : 0;
  const details = chosen && !allOpen;
  const batch = notes.slice(0, 5);
  const pct = Math.round(notes.filter(note => note.fit === 'True to size').length * 100 / notes.length);
  const range = notes.map(note => note.heightInches);
  const chosenProduct = chosen && look.products[chosen.productIndex];
  const productSizes = chosenProduct ? sizesFor(chosenProduct.kind) : [];
  const oneSize = productSizes.length === 1 ? productSizes[0] : undefined;
  const chosenSize = oneSize ?? (picked && picked.note === chosen?.id && productSizes.includes(picked.size) ? picked.size : '');
  function rememberTrigger() {
    if (returnFocus.current) return;
    if (document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
  }

  return (
    <section className="real-life-reviews" data-real-life-reviews=""
      data-detail-open={!!details || allOpen} aria-label="Real Life Reviews: editorial samples">
      <div className="review-bands" inert={!!details || allOpen}>
        {batch.map((note, index) => (
          <button type="button" className="review-card" key={note.id} data-review-card={note.id} data-position={index}
            aria-label={`Open ${note.author}’s sample note: ${note.title}`}
            aria-expanded={expandedId === note.id}
            onClick={() => {rememberTrigger();onExpand(note.id);}}>
            <ReviewImage note={note} editorial={editorial} tone={look.tones.top} />
            <span className="review-card-copy">
              <span className="review-card-meta">{note.author}<span className="review-mini-height"> · {height(note.heightInches)}</span> · {note.size}</span>
              <span className="review-card-rating" aria-label={`${note.rating} out of 5 sample stars`}>{'★'.repeat(note.rating)}{'☆'.repeat(5-note.rating)}</span>
              <span className="review-card-title font-serif italic">“<span className="review-quote-desktop">{note.title}</span><span className="review-quote-mobile">{lookIndex === 2 ? POPLIN_PHONE_SNIPPETS[index] : note.title}</span>”</span>
              <span className="review-tap font-wide uppercase" aria-hidden="true">{index === 3 ? '+' : '• Tap'}</span>
            </span>
          </button>
        ))}
      </div>

      <button type="button" className="review-summary" inert={!!details || allOpen} onClick={() => {rememberTrigger();onAll(true);}} aria-label={`View all ${notes.length} sample notes`}>
        <span className="review-micro font-wide uppercase">Sample reviews ({notes.length})</span>
        <span className="review-score review-score-desktop">★ {average} / 5.0 · {pct}% true to size</span>
        <span className="review-score review-score-mobile">★ {average} <span>({notes.length} notes)</span></span>
        <span className="review-summary-text">Height range: {height(Math.min(...range))} – {height(Math.max(...range))}</span>
      </button>

      {(allOpen || details) && (
        <>
          <div aria-hidden="true" className="review-dismiss-area" onClick={() => allOpen ? onAll(false) : onExpand(null)} />
          {allOpen ? (
            <aside className="review-panel review-archive" data-review-archive="" aria-labelledby="review-archive-title"
              role={mobile ? 'dialog' : undefined} aria-modal={mobile || undefined} onKeyDown={mobile ? trapSheetTab : undefined}>
              <SheetHandle onDismiss={() => onAll(false)} />
              <header className="review-panel-head">
                <div>
                  <p className="review-micro font-wide uppercase">Real Life Reviews · Look {id}</p>
                  <h2 id="review-archive-title" className="font-serif italic">All {notes.length} sample notes</h2>
                  <p className="review-disclosure">Fictional editorial examples, not customer testimonials.</p>
                </div>
                <button ref={focus} type="button" className="review-close" aria-label="Close all review notes" onClick={() => onAll(false)}>×</button>
              </header>
              <ol className="review-archive-list">
                {notes.map(note => (
                  <li key={note.id}>
                    <button type="button" data-review-note={note.id} aria-label={`Read ${note.title}`} onClick={() => {onAll(false);onExpand(note.id);}}>
                      <span className="review-archive-copy">
                        <span className="review-archive-title font-serif italic">{note.title}</span>
                        <span className="review-micro font-wide uppercase">Sample · {note.author} · {note.size} · {note.rating}/5</span>
                      </span>
                      <span aria-hidden="true">↗</span>
                    </button>
                  </li>
                ))}
              </ol>
            </aside>
          ) : chosen && (
            <aside className="review-panel review-expanded" data-review-expanded={chosen.id} data-side={position === 0 || position === 3 || position === 4 ? 'right' : 'left'} aria-labelledby="review-expanded-title"
              role={mobile ? 'dialog' : undefined} aria-modal={mobile || undefined} onKeyDown={mobile ? trapSheetTab : undefined}>
              <SheetHandle onDismiss={() => onExpand(null)} />
              <header className="review-panel-head">
                <div>
                  <p className="review-micro font-wide uppercase">Expanded view · Editorial sample</p>
                  <h2 id="review-expanded-title" className="font-serif italic">{chosen.title}</h2>
                </div>
                <button ref={focus} type="button" className="review-close" aria-label="Close review note" onClick={() => onExpand(null)}>×</button>
              </header>
              <div className="review-detail">
                <ReviewImage note={chosen} editorial={editorial} tone={look.tones.top} />
                <div>
                  <p className="review-card-meta">{chosen.author} · {height(chosen.heightInches)} · Size {chosen.size} · {'★'.repeat(chosen.rating)}</p>
                  <p className="review-note font-serif italic">“{chosen.note}”</p>
                  <p className="review-disclosure">{height(chosen.heightInches)} · Size {chosen.size} · Fits: {chosen.fit}{chosen.pairedWith && ` · Styled with: ${chosen.pairedWith}`}</p>
                </div>
              </div>
              <p className="review-disclosure">Illustrative fit note. Not a verified purchase.</p>
              {chosenProduct && <div className="review-shop-piece">
                {oneSize ? <p className="review-disclosure">{chosenProduct.name} · {oneSize}</p> :
                  <fieldset className="review-size-options">
                    <legend>Your size · {chosenProduct.name}</legend>
                    <div>
                      {productSizes.map(size => <button key={size} type="button" aria-pressed={chosenSize === size}
                        onClick={() => {
                          setPicked({note: chosen.id, size});
                          setNotice('');
                        }}>{size}</button>)}
                    </div>
                  </fieldset>}
                <button type="button" className="review-add font-wide uppercase" disabled={!chosenSize} onClick={() => {
                  if (!chosenSize) return;
                  if (!onAdd(chosen.productIndex, chosenSize)) setNotice('Bag limit reached for this size.');
                }}><span>{chosenSize ? `Add ${chosenSize} to bag` : 'Choose your size first'}</span><span>{price(chosenProduct.price)}</span></button>
                {notice && <p role="status" className="review-disclosure">{notice}</p>}
              </div>}
            </aside>
          )}
        </>
      )}
    </section>
  );
}

function trapSheetTab(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'Tab') return;
  const controls = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
  if (!controls.length) return;
  const first = controls[0], last = controls[controls.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function SheetHandle({onDismiss}: {onDismiss: () => void}) {
  const start = useRef<{id:number; x:number; y:number} | undefined>(undefined);
  function down(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    event.stopPropagation();
    start.current = {id: event.pointerId, x: event.clientX, y: event.clientY};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const anchor = start.current;
    if (!anchor || anchor.id !== event.pointerId) return;
    event.stopPropagation();
    const panel = event.currentTarget.closest<HTMLElement>('.review-panel');
    if (!panel) return;
    panel.style.setProperty('--review-swipe-y', `${Math.min(120, Math.max(0, event.clientY - anchor.y))}px`);
    panel.dataset.swiping = 'true';
  }
  function finish(event: PointerEvent<HTMLDivElement>, canceled = false) {
    const anchor = start.current;
    if (!anchor || anchor.id !== event.pointerId) return;
    event.stopPropagation();
    start.current = undefined;
    const panel = event.currentTarget.closest<HTMLElement>('.review-panel');
    panel?.style.removeProperty('--review-swipe-y');
    if (panel) delete panel.dataset.swiping;
    const dy = event.clientY - anchor.y, dx = event.clientX - anchor.x;
    if (!canceled && dy >= 52 && dy > Math.abs(dx) * 1.3) onDismiss();
  }
  return <div className="review-sheet-handle" aria-hidden="true" onPointerDown={down} onPointerMove={move}
    onPointerUp={event => finish(event)} onPointerCancel={event => finish(event, true)} onLostPointerCapture={event => finish(event, true)}><span /></div>;
}

function ReviewImage({note, editorial, tone}: {note: ReviewNote; editorial?: string; tone: string}) {
  const [failed, setFailed] = useState<string[]>([]);
  const sample = note.samplePhoto && !failed.includes(note.samplePhoto) ? note.samplePhoto : undefined;
  const src = sample ?? (editorial && !failed.includes(editorial) ? editorial : undefined);
  return (
    <span className={`review-image ${sample ? 'review-image-sample' : ''}`}>
      {src ? <img src={src} alt="" decoding="async" draggable="false" onError={() => setFailed(a => [...a, src])} /> :
        <svg width="40" height="56" viewBox="0 0 40 56" fill={tone} aria-hidden="true"><circle cx="20" cy="7" r="4"/><path d="M15 13h10l7 6 4 19-5 2-4-14 3 27H10l3-27-4 14-5-2 4-19Z"/></svg>}
      <span className="review-photo-label">{sample ? 'Sample image' : src ? 'Editorial look image' : 'Illustration'}</span>
    </span>
  );
}
