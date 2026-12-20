import {useEffect, useRef, useState} from 'react';
import {looks, price, type Product, type ProductKind} from '../content';
import {useActiveIndex} from '../hooks/useActiveIndex';
import {mediaManifest} from '../lib/assets';
import {motion, onFrame, wrap} from '../lib/motion';
import {quickSizesFor} from '../lib/bag';
import {hasFitGuide} from '../lib/fit';
import {SILK_ID, silkLabel, type SilkColour} from '../lib/silk';
import './collection-proportions.css';

// The product rail. One long strip of every look's three pieces; its offset
// is tied to the runway's position, so dragging the queue scrolls the rail
// in lockstep (vertical on desktop, horizontal on small screens). Each
// packshot drifts slightly against its card for depth.
//
// The runway loops, so the strip is rendered twice and offset by
// wrap(p): at the seam, look 08 → 01 in copy one shows exactly the cards that
// copy two shows at the start, so the jump back is invisible.

const PER_LOOK = 3;

interface Props {
  onAdd: (id: string, size: string) => boolean;
  saved: ReadonlySet<string>;
  onSave: (id: string) => void;
  onFit: (id: string, trigger: HTMLButtonElement) => void;
  reviewMode: boolean;
  collapsed: boolean;
  onRailToggle: () => void;
  wipeOpen: boolean;
  wipeColour: SilkColour;
  onWipe: (trigger: HTMLButtonElement) => void;
  packshots: Record<string,string>;
  onReady: () => void;
  onError: () => void;
}

export default function Rail({onAdd, saved, onSave, onFit, reviewMode, collapsed, onRailToggle, wipeOpen, wipeColour, onWipe, packshots, onReady, onError}: Props) {
  const viewRef = useRef<HTMLDivElement>(null);
  const compactToggle = useRef<HTMLButtonElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const active = useActiveIndex();
  const shots = mediaManifest.products;
  const [pulse, setPulse] = useState(0);
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{id: string; text: string} | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousLook = useRef(active);
  useEffect(() => {
    if (previousLook.current !== active) setExpandedCardId(null);
    previousLook.current = active;
  }, [active]);
  useEffect(() => {if (collapsed) setExpandedCardId(null);}, [collapsed]);
  useEffect(() => () => {if (timer.current) clearTimeout(timer.current);}, []);
  useEffect(() => {
    if (!expandedCardId) return;
    const outside = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || e.target.closest('[data-quick-card]')?.getAttribute('data-quick-card') !== expandedCardId) setExpandedCardId(null);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [expandedCardId]);

  const selectSize = (id: string, size: string) => {
    const added = onAdd(id,size);
    setFeedback({id,text:added?'Added':'Bag limit'});
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setFeedback(null);
      setExpandedCardId(current => current === id ? null : current);
      timer.current = null;
    }, 600);
  };

  useEffect(() => {
    const onShop = () => setPulse((n) => n + 1);
    window.addEventListener('shop-look', onShop);
    return () => window.removeEventListener('shop-look', onShop);
  }, []);

  useEffect(() => {
    let alive = true;
    const nodes = Array.from(viewRef.current?.querySelectorAll('img') ?? []);
    void Promise.all(nodes.map(image => image.decode())).then(() => {
      if (alive) onReady();
    },() => {
      if (alive) onError();
    });
    return () => {alive = false;};
  },[packshots,onReady,onError]);

  useEffect(() => {
    const view = viewRef.current!;
    const track = trackRef.current!;
    const mq = window.matchMedia('(min-width: 48rem)');
    let cards: HTMLElement[] = [];
    let imgs: HTMLElement[] = [];
    let size = 1;
    let span = 1;
    let vertical = mq.matches;
    const measure = () => {
      vertical = mq.matches;
      cards = Array.from(track.children) as HTMLElement[];
      imgs = cards.map((c) => c.querySelector('[data-shot]') as HTMLElement);
      size = cards[0] ? (vertical ? cards[0].offsetHeight : cards[0].offsetWidth) : 1;
      span = vertical ? view.clientHeight : view.clientWidth;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(view);
    mq.addEventListener('change', measure);

    const off = onFrame(() => {
      const offset = wrap(motion.p) * PER_LOOK * size;
      track.style.transform = vertical ? `translate3d(0,${-offset}px,0)` : `translate3d(${-offset}px,0,0)`;
      for (let k = 0; k < cards.length; k++) {
        const c = k * size + size / 2 - offset; // card centre inside the view
        const d = (c - span / 2) / span;
        if (Math.abs(d) > 1.4 || !imgs[k]) continue;
        const shift = -d * size * 0.09;
        imgs[k].style.transform = vertical ? `translate3d(0,${shift}px,0)` : `translate3d(${shift}px,0,0)`;
      }
    });
    return () => {
      off();
      ro.disconnect();
      mq.removeEventListener('change', measure);
    };
  }, []);

  return (
    <aside
      aria-label={`Pieces in look ${active + 1}`}
      data-collection-rail
      data-collapsed-review-rail={collapsed || undefined}
      className="rail relative z-[3] shrink-0 overflow-hidden bg-card"
    >
      <div ref={viewRef} id="runway-full-product-rail" inert={collapsed || undefined}
        aria-hidden={collapsed || undefined} className="h-full w-full overflow-hidden">
        <div ref={trackRef} className="rail-track flex will-change-transform">
          {[0, 1].flatMap((copy) =>
            looks.flatMap((look, li) =>
              look.products.map((prod, pi) => {
                const id = `${li}-${pi}`;
                const shot = shots[String(li + 1).padStart(2, '0')]?.[pi];
                return (
                  <Card
                    key={`${copy}-${id}`}
                    echo={copy === 1}
                    product={prod}
                    shot={shot ? packshots[shot.src] : undefined}
                    active={li === active}
                    pulse={li === active ? pulse : 0}
                    cardId={id}
                    copy={copy}
                    expanded={expandedCardId === id}
                    feedback={feedback?.id === id ? feedback.text : ''}
                    onToggle={() => {
                      if (timer.current) {clearTimeout(timer.current);timer.current=null;}
                      setFeedback(null);
                      setExpandedCardId(current => current === id ? null : id);
                    }}
                    onCancel={() => setExpandedCardId(null)}
                    wipeOpen={wipeOpen}
                    wipeColour={wipeColour}
                    onWipe={trigger => {setExpandedCardId(null); onWipe(trigger);}}
                    onFit={trigger => {setExpandedCardId(null); onFit(id, trigger);}}
                    onSelect={(size) => selectSize(id,size)}
                    liked={saved.has(id)}
                    onLike={() => onSave(id)}
                    index={pi}
                  />
                );
              }),
            ),
          )}
        </div>
      </div>
      {reviewMode && <div className="review-product-strip" data-collapsed={collapsed}>
        {collapsed && <>
          <div className="review-product-thumbs">
            {looks[active].products.map((product, index) => {
              const shot = shots[String(active + 1).padStart(2,'0')]?.[index];
              return <button type="button" key={product.name} title={product.name} aria-label={`Expand rail to view ${product.name}`}
                onClick={() => {onRailToggle();compactToggle.current?.focus({preventScroll:true});}}>
                {shot && <img src={packshots[shot.src]} alt="" />}
              </button>;
            })}
          </div>
          <span className="review-rail-caption font-wide">Collapsed product view</span>
        </>}
        <button type="button" ref={compactToggle} className="review-rail-toggle" aria-label={collapsed ? 'Expand product rail' : 'Collapse product rail'}
          aria-controls="runway-full-product-rail" aria-expanded={!collapsed} onClick={onRailToggle}>
          <span aria-hidden="true">{collapsed ? '→' : '←'}</span>
        </button>
      </div>}
    </aside>
  );
}

function Card({
  echo,
  product,
  shot,
  active,
  pulse,
  cardId,
  copy,
  expanded,
  feedback,
  onToggle,
  onCancel,
  onFit,
  wipeOpen,
  wipeColour,
  onWipe,
  onSelect,
  liked,
  onLike,
  index,
}: {
  /** The second copy of the strip: visual only, hidden from assistive tech. */
  echo: boolean;
  product: Product;
  shot?: string;
  active: boolean;
  pulse: number;
  cardId: string;
  copy: number;
  expanded: boolean;
  feedback: string;
  onToggle: () => void;
  onCancel: () => void;
  onFit: (trigger: HTMLButtonElement) => void;
  wipeOpen: boolean;
  wipeColour: SilkColour;
  onWipe: (trigger: HTMLButtonElement) => void;
  onSelect: (size: string) => void;
  liked: boolean;
  onLike: () => void;
  index: number;
}) {
  const opener = useRef<HTMLButtonElement>(null);
  const panelId = `quick-size-${copy}-${cardId}`;
  const cancel = () => {
    onCancel();
    opener.current?.focus({preventScroll:true});
  };

  return (
    <article
      aria-hidden={echo || undefined}
      inert={echo || undefined}
      data-active={active || undefined}
      data-quick-card={cardId}
      data-size-expanded={expanded || undefined}
      onKeyDown={e => {
        if (expanded && e.key === 'Escape') {e.preventDefault();e.stopPropagation();cancel();}
      }}
      className="card group relative flex shrink-0 flex-col"
      style={{'--i': index} as React.CSSProperties}
    >
      {pulse > 0 && <span key={pulse} aria-hidden className="card-pulse" />}
      <button
        type="button"
        aria-pressed={liked}
        aria-label={`${liked ? 'Remove' : 'Save'} ${product.name}`}
        onClick={onLike}
        className="heart absolute top-[0.9rem] right-[1rem] z-[2] grid size-8 place-items-center"
      >
        <svg viewBox="0 0 24 24" className="size-[1.05rem]" aria-hidden>
          <path
            d="M12 20.3 4.6 13.2a4.6 4.6 0 0 1 6.5-6.6l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.6Z"
            fill={liked ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.3"
          />
        </svg>
      </button>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          data-shot
          className={`absolute will-change-transform ${SMALL.has(product.kind) ? 'inset-x-[22%] inset-y-[20%]' : 'inset-x-[12%] inset-y-[8%]'}`}
        >
          {shot ? (
            <img src={shot} alt={product.name} draggable={false} decoding="async" className="shot size-full object-contain" />
          ) : null}
        </div>
      </div>

      <div className="rail-card-detail flex items-end justify-between gap-3 px-[1rem] pb-[1.1rem]">
        <div className="card-copy min-w-0">
          <h3 className="rail-product-title">{product.name}</h3>
          <p className="rail-product-price">{price(product.price)}</p>
          {hasFitGuide(product.kind) && <button type="button" className="rail-fit-guide font-wide"
            aria-label={`Size guide for ${product.name}`} aria-controls="fit-atelier" onClick={e => onFit(e.currentTarget)}>
            Size guide
          </button>}
          {cardId === SILK_ID && <button type="button" className="rail-wipe-link font-wide" aria-pressed={wipeOpen}
            onClick={e => onWipe(e.currentTarget)}>
            Chalk <span aria-hidden="true">◧</span> {silkLabel(wipeColour === 'chalk' ? 'espresso' : wipeColour)}
            <span className="rail-wipe-caption"> ({wipeOpen ? 'Exit Silk Wipe' : 'Silk Wipe compare'})</span>
          </button>}
        </div>
        <button
          type="button"
          ref={opener}
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          aria-label={`Choose size for ${product.name}`}
          className="plus grid size-8 shrink-0 place-items-center"
          data-on={expanded || undefined}
        >
          <svg viewBox="0 0 16 16" className="size-[0.95rem]" aria-hidden>
            <path className="plus-h" d="M1.5 8h13" stroke="currentColor" strokeWidth="1.2" />
            <path className="plus-v" d="M8 1.5v13" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </button>
      </div>
      <div className="rail-quick-size" id={panelId} aria-hidden={!expanded} inert={!expanded}>
        <div className="rail-quick-inner">
          {feedback ? <span className="rail-quick-feedback font-wide uppercase" role="status">{feedback}</span> : <>
            <span className="rail-quick-label font-wide text-mute uppercase">Select size</span>
            <div className="rail-quick-options" role="group" aria-label={`Select size for ${product.name}`}>
              {quickSizesFor(product.kind).map(size => (
                <button type="button" key={size} onClick={() => {
                  opener.current?.focus({preventScroll:true});
                  onSelect(size);
                }} className="rail-size-pill font-sans">{size}</button>
              ))}
            </div>
          </>}
          <button type="button" className="rail-size-close" onClick={cancel} aria-label="Cancel size selection">×</button>
        </div>
      </div>
    </article>
  );
}

// Shoes, belts and hats sit in a tighter frame so they don't blow up to
// coat size in the rail.
const SMALL = new Set<ProductKind>(['shoes', 'boots', 'belt', 'hat']);
