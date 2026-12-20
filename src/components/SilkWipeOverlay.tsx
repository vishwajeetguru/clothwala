import {useEffect, useRef, useState, type KeyboardEvent, type PointerEvent} from 'react';
import {looks, pad2, price} from '../content';
import {FIT_SIZES, type FitSize} from '../lib/fit';
import {clamp, motion, onFrame} from '../lib/motion';
import {SILK_COLOURS, SILK_LOOK, SILK_PRODUCT, silkLabel, type SilkColour} from '../lib/silk';
import './silk-wipe.css';

interface Props {
  open: boolean;
  colour: SilkColour;
  onColour: (colour: SilkColour) => void;
  onClose: () => void;
  onAdd: (colour: SilkColour, size: string) => boolean;
}
type RulerDrag = {id: number; left: number; width: number};
const product = looks[SILK_LOOK].products[SILK_PRODUCT];

export default function SilkWipeOverlay({open, colour, onColour, onClose, onAdd}: Props) {
  const ruler = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLDivElement>(null);
  const percentage = useRef<HTMLSpanElement>(null);
  const drag = useRef<RulerDrag | null>(null);
  const hover = useRef<{left: number; width: number} | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogClose = useRef<HTMLButtonElement>(null);
  const dialogTrigger = useRef<HTMLButtonElement | null>(null);
  const [picker, setPicker] = useState(false);
  const [size, setSize] = useState<FitSize | null>(null);
  const [notice, setNotice] = useState('');
  const showPicker = open && picker;

  useEffect(() => {
    if (!open) {setPicker(false);return;}
    const host = ruler.current, input = slider.current, label = percentage.current;
    let previous = -1, lastRounded = -1;
    const frame = () => {
      const p = clamp(motion.wipePos);
      if (p === previous) return;
      previous = p;
      host?.style.setProperty('--silk-pct', `${p * 100}%`);
      const rounded = Math.round(p * 100);
      if (rounded !== lastRounded) {
        lastRounded = rounded;
        input?.setAttribute('aria-valuenow', String(rounded));
        input?.setAttribute('aria-valuetext', `${rounded} percent`);
        if (label) label.textContent = `Silk Wipe Comparison • ${rounded}% / ${100 - rounded}%`;
      }
    };
    frame();
    const remove = onFrame(frame);
    const cancel = () => {drag.current = null; hover.current = null; motion.wipeDragging = false;};
    window.addEventListener('blur', cancel);
    return () => {remove();cancel();window.removeEventListener('blur', cancel);};
  }, [open]);

  useEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    if (showPicker && !panel.open) {
      panel.showModal();
      dialogClose.current?.focus({preventScroll: true});
    } else if (!showPicker && panel.open) {
      panel.close();
      if (open && !document.querySelector('dialog[open]')) dialogTrigger.current?.focus({preventScroll: true});
    }
  }, [open, showPicker]);

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    const bounds = ruler.current?.getBoundingClientRect();
    if (!bounds || bounds.width < 1) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.focus({preventScroll: true});
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {id: event.pointerId, left: bounds.left, width: bounds.width};
    motion.wipeDragging = true;
    motion.wipePos = clamp((event.clientX - bounds.left) / bounds.width);
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || event.pointerId !== gesture.id) return;
    event.preventDefault();
    event.stopPropagation();
    motion.wipePos = clamp((event.clientX - gesture.left) / gesture.width);
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerId !== drag.current?.id) return;
    event.stopPropagation();
    drag.current = null;
    motion.wipeDragging = false;
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    const key = event.key;
    const step = event.shiftKey ? .1 : .02;
    if (key === 'Home' || key === 'End') motion.wipePos = key === 'Home' ? 0 : 1;
    else if (key === 'ArrowLeft' || key === 'ArrowDown') motion.wipePos = clamp(motion.wipePos - step);
    else if (key === 'ArrowRight' || key === 'ArrowUp') motion.wipePos = clamp(motion.wipePos + step);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
  function choose(trigger: HTMLButtonElement) {
    dialogTrigger.current = trigger;
    setSize(null);
    setNotice('');
    setPicker(true);
  }

  const comparison = silkLabel(colour);
  return (
    <div className="silk-wipe" data-silk-wipe="" hidden={!open}>
      <div className="silk-mobile-header" aria-hidden="true">
        <p className="font-wide uppercase">Look {pad2(SILK_LOOK + 1)} • Silk Wipe Comparison</p>
        <p className="uppercase">Swipe to compare colourways: Chalk ◧ {comparison}</p>
      </div>
      <div className="silk-badges" aria-hidden="true">
        <span className="silk-corner silk-corner-chalk font-wide uppercase">Chalk<span> Poplin</span></span>
        <span className={`silk-corner silk-corner-colour silk-tone-${colour} font-wide uppercase`}>{comparison}<span> Poplin</span></span>
      </div>
      <div className="silk-ruler" ref={ruler}>
        <div className="silk-slider" ref={slider} data-silk-input="" data-silk-slider="" role="slider" tabIndex={0}
          aria-label="Silk Wipe colour comparison" aria-valuemin={0} aria-valuemax={100} aria-valuenow={50} aria-valuetext="50 percent"
          aria-orientation="horizontal" onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
          onKeyDown={keys}>
          <span className="silk-slider-cross" aria-hidden="true"
            onPointerEnter={event => {
              if (event.pointerType !== 'mouse') return;
              const bounds = ruler.current?.getBoundingClientRect();
              if (bounds && bounds.width > 0) hover.current = {left: bounds.left, width: bounds.width};
            }}
            onPointerLeave={() => {hover.current = null;}}
            onPointerMove={event => {
              const bounds = hover.current;
              if (bounds && event.pointerType === 'mouse' && !event.buttons && !drag.current) motion.wipePos = clamp((event.clientX - bounds.left) / bounds.width);
            }} />
          <span className="silk-axis" aria-hidden="true">
            <span className="silk-percentage font-wide uppercase" ref={percentage}>Silk Wipe Comparison • 50% / 50%</span>
            <span className="silk-drag-label font-wide uppercase">Drag to compare</span>
            <span className="silk-handle">
              <svg viewBox="0 0 24 16" width="23" height="15" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round"><path d="m8 4-4 4 4 4m8-8 4 4-4 4M12 2v12"/></svg>
            </span>
          </span>
        </div>
      </div>

      <button type="button" data-silk-input="" data-silk-exit="" className="silk-exit font-wide uppercase" onClick={onClose} aria-label="Exit Silk Wipe">
        <span aria-hidden="true">×</span><span>Exit Silk Wipe</span>
      </button>

      <div className="silk-swatches" data-silk-input="">
        <div className="silk-swatch-track" role="group" aria-label="Compare garment colours">
          <ColourOptions colour={colour} onColour={onColour} />
        </div>
        <p className="silk-swatch-note font-wide uppercase">Chalk vs {comparison}</p>
      </div>

      <div className="silk-desktop-anchor" data-silk-input="">
        <p className="silk-anchor-title font-serif italic">Chalk • {comparison}</p>
        <p className="silk-anchor-kicker font-wide uppercase">Look {pad2(SILK_LOOK + 1)}</p>
        <button type="button" className="silk-compare font-wide uppercase" data-silk-open-picker="" aria-haspopup="dialog"
          aria-controls="silk-colour-size" onClick={event => choose(event.currentTarget)}>Compare colours <span aria-hidden="true">↗</span></button>
      </div>

      <div className="silk-mobile-footer" data-silk-input="">
        <p className="silk-footer-compare font-serif italic">Chalk • {comparison}</p>
        <p className="silk-footer-title font-wide uppercase">Look {pad2(SILK_LOOK + 1)} <span aria-hidden="true">•</span> {product.name}</p>
        <button type="button" className="silk-mobile-cta font-wide uppercase" data-silk-open-picker="" aria-haspopup="dialog"
          aria-controls="silk-colour-size" onClick={event => choose(event.currentTarget)}>
          Select colour &amp; size <span aria-hidden="true">•</span> {price(product.price)}
        </button>
      </div>

      <dialog id="silk-colour-size" ref={dialog} className="silk-picker" data-silk-input="" data-silk-picker="" aria-labelledby="silk-picker-title"
        onCancel={event => {event.preventDefault();event.stopPropagation();setPicker(false);}}
        onKeyDown={event => {if (event.key === 'Escape') {event.preventDefault();event.stopPropagation();setPicker(false);}}}
        onClick={event => {if (event.target === event.currentTarget) setPicker(false);}}>
        <div className="silk-picker-card">
          <header>
            <div>
              <p className="silk-anchor-kicker font-wide uppercase">Silk Wipe · Look {pad2(SILK_LOOK + 1)}</p>
              <h2 id="silk-picker-title" className="font-serif italic">Select colour &amp; size</h2>
              <p className="silk-anchor-subtitle">{product.name} · {price(product.price)}</p>
            </div>
            <button ref={dialogClose} type="button" className="silk-picker-close" aria-label="Close colour and size selector" onClick={() => setPicker(false)}>×</button>
          </header>
          <p className="silk-picker-label font-wide uppercase" id="silk-colour-label">Colour</p>
          <div className="silk-picker-row" role="group" aria-labelledby="silk-colour-label">
            <ColourOptions colour={colour} onColour={value => {onColour(value);setNotice('');}} />
          </div>
          <p className="silk-picker-label font-wide uppercase" id="silk-size-label">Size</p>
          <div className="silk-picker-row" role="group" aria-labelledby="silk-size-label">
            {FIT_SIZES.map(value => (
              <button key={value} type="button" data-silk-size={value} aria-pressed={size === value} onClick={() => {setSize(value);setNotice('');}}>{value}</button>
            ))}
          </div>
          <button type="button" className="silk-add font-wide uppercase" disabled={!size} onClick={() => {
            if (!size) return;
            if (onAdd(colour, size)) setPicker(false);
            else setNotice('Bag limit reached for this colour and size.');
          }}>Add to bag <span>{price(product.price)}</span></button>
          {notice && <p className="silk-picker-notice" role="status">{notice}</p>}
        </div>
      </dialog>
    </div>
  );
}

function ColourOptions({colour, onColour}: {colour: SilkColour; onColour: (colour: SilkColour) => void}) {
  return SILK_COLOURS.map(value => (
    <button key={value} type="button" className="silk-colour font-wide uppercase" data-silk-colour={value}
      aria-pressed={colour === value} onClick={() => onColour(value)}>
      <span className={`silk-chip silk-tone-${value}`} aria-hidden="true" />{silkLabel(value)}
    </button>
  ));
}
