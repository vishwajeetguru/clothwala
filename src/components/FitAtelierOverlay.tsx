import {useEffect, useRef, type CSSProperties, type KeyboardEvent} from 'react';
import {FIT_SIZES, fitMeasurements, formatFit, type FitSize, type FitUnit} from '../lib/fit';
import {looks, pad2} from '../content';
import './fit-atelier.css';

interface Props {
  open: boolean;
  lookIndex: number;
  productName: string;
  size: FitSize;
  unit: FitUnit;
  onSize: (size: FitSize) => void;
  onUnit: (unit: FitUnit) => void;
  onConfirm: () => void;
  onClose: () => void;
  notice?: string;
}

const MARKS = [
  ['shoulders', 'Shoulders', 19, 27, 73],
  ['bust', 'Bust', 29, 32, 68],
  ['waist', 'Waist', 39, 37, 63],
  ['hips', 'Hips', 51, 31, 69],
] as const;
const FIELDS = [
  ['bust', 'Bust'], ['waist', 'Waist'], ['hips', 'Hips'], ['length', 'Length'],
] as const;

export default function FitAtelierOverlay({open, lookIndex, productName, size, unit, onSize, onUnit, onConfirm, onClose, notice}: Props) {
  const sizes = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLDivElement>(null);
  const compactClose = useRef<HTMLButtonElement>(null);
  const lastWheel = useRef(-Infinity);
  const current = useRef({size, onSize});
  current.current = {size, onSize};
  const fit = fitMeasurements(lookIndex, size);
  const grade = FIT_SIZES.indexOf(size) - 2;

  useEffect(() => {
    if (!open) return;
    const group = sizes.current;
    if (!group) return;
    lastWheel.current = -Infinity;
    if (details.current) details.current.scrollTop = 0;
    const compact = compactClose.current;
    const first = compact && compact.getClientRects().length > 0 ? compact :
      group.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    first?.focus({preventScroll: true});
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || event.metaKey || !event.deltaY) return;
      const {size, onSize} = current.current;
      const at = FIT_SIZES.indexOf(size);
      const target = FIT_SIZES[at + Math.sign(event.deltaY)];
      if (!target) return; // Release wheel at either end so the panel can still scroll.
      event.preventDefault();
      if (performance.now() - lastWheel.current < 125) return;
      lastWheel.current = performance.now();
      onSize(target);
    }
    group.addEventListener('wheel', wheel, {passive: false});
    return () => group.removeEventListener('wheel', wheel);
  }, [open]);

  function sizeKeys(event: KeyboardEvent<HTMLDivElement>) {
    const at = FIT_SIZES.indexOf(size);
    const offset = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : 0;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? FIT_SIZES.length - 1 : offset ? Math.max(0, Math.min(FIT_SIZES.length - 1, at + offset)) : -1;
    if (next < 0) return;
    event.preventDefault();
    event.stopPropagation();
    onSize(FIT_SIZES[next]);
    sizes.current?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus({preventScroll: true});
  }

  return (
    <div id="fit-atelier" className="fit-atelier" data-fit-atelier="" data-open={open} inert={!open} aria-hidden={!open}>
      <div className="fit-diagram" aria-hidden="true" style={{'--fit-grade': grade} as CSSProperties}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
          <g className="fit-wireframe">
          {MARKS.map(([key, , y, left, right]) => (
            <g key={key}>
              <path d={`M${left} ${y}H${right}`} className="fit-cross-line" vectorEffect="non-scaling-stroke" />
              <path d={`M${left} ${y-1.4}v2.8M${right} ${y-1.4}v2.8M${right} ${y}H88`} vectorEffect="non-scaling-stroke" />
            </g>
          ))}
          <path d="M17 19v73M13 19h8M13 92h8" vectorEffect="non-scaling-stroke" />
          <path d="M17 19h10M17 92h16" className="fit-cross-line" vectorEffect="non-scaling-stroke" />
          </g>
        </svg>
        {MARKS.map(([key, label, y]) => <span key={key} className="fit-annotation fit-annotation-side" style={{'--fit-anchor-y': `${y}%`} as CSSProperties}>{label} · <b>{formatFit(fit[key], unit)}</b></span>)}
        <span className="fit-annotation fit-annotation-length">Length · <b>{formatFit(fit.length, unit)}</b></span>
        <span className="fit-annotation fit-annotation-drop">Relaxed drop <b>+{formatFit(fit.drop, unit)}</b></span>
      </div>

      <section className="fit-card" aria-labelledby="fit-atelier-title" aria-describedby="fit-product-name">
        <header className="fit-card-head">
          <h2 id="fit-atelier-title">FIT ATELIER</h2>
          <p className="fit-look-title font-serif italic">Look {pad2(lookIndex + 1)} <span aria-hidden="true">•</span> {looks[lookIndex]?.title}</p>
          <p className="sr-only" id="fit-product-name">{productName}</p>
          <button ref={compactClose} type="button" className="fit-close-compact" aria-label="Close Fit Atelier" onClick={onClose}>×</button>
        </header>

        <div className="fit-card-scroll" ref={details}>
        <div className="fit-size-section">
          <div ref={sizes} className="fit-size-picker" role="group" aria-label="Select size" onKeyDown={sizeKeys}>
            {FIT_SIZES.map(value => <button key={value} type="button" data-fit-size={value} className="font-wide" aria-pressed={value === size} onClick={() => onSize(value)}>{value}</button>)}
          </div>
          <p className="fit-selection-label">Current selection</p>
        </div>

        <div className="fit-results" aria-live="polite">
          <dl className="fit-details">
            <div><dt>Estimated fit:</dt><dd className="fit-size-copy">Size {size}</dd></div>
            <div><dt>Model height:</dt><dd>5′9″ / 175 CM <span aria-hidden="true">•</span> WEARING M</dd></div>
            <div><dt>Drape profile:</dt><dd className="fit-drape-copy">{fit.drape}</dd></div>
          </dl>
          <dl className="fit-values">
            {FIELDS.map(([key, label]) => (
              <div key={key}>
                <dt>{label}<span className="fit-value-leader" aria-hidden="true" /></dt>
                <dd>{formatFit(fit[key], unit)}</dd>
              </div>
            ))}
          </dl>
        </div>

        <button type="button" role="switch" aria-label="Show measurements in inches" aria-checked={unit === 'in'}
          className="fit-unit-toggle" onClick={() => onUnit(unit === 'cm' ? 'in' : 'cm')}>
          <span className="fit-unit-track" aria-hidden="true" />
          <span aria-hidden="true" data-selected={unit === 'cm'}>CM</span>
          <span aria-hidden="true">•</span>
          <span aria-hidden="true" data-selected={unit === 'in'}>INCHES</span>
        </button>
        <p className="fit-estimate">Illustrative measurements, not a manufacturer size chart.</p>
        </div>

        <div className="fit-actions">
          <button type="button" data-fit-confirm="" className="fit-confirm font-wide uppercase" onClick={onConfirm}>Confirm size {size} &amp; add to bag</button>
          {notice && <p className="fit-notice" role="status">{notice}</p>}
          <button type="button" className="fit-exit font-wide uppercase" onClick={onClose}>× Exit fit guide</button>
        </div>
      </section>
    </div>
  );
}
