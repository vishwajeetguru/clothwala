import {useEffect, useRef} from 'react';
import {looks} from '../content';
import {useActiveIndex} from '../hooks/useActiveIndex';
import {motion, onFrame, step, wrap} from '../lib/motion';
import './look-navigation.css';

/** The look's name in a serif italic; letters drift in out of a blur on
 *  every change (keyed remount restarts the CSS stagger). */
export function LookTitle() {
  const active = useActiveIndex();
  const title = looks[active].title;
  return (
    <p key={active} className="look-title collection-look-title font-serif text-title italic" aria-hidden>
      {[...title].map((ch, i) => (
        <span key={i} style={{'--k': i} as React.CSSProperties}>
          {ch === ' ' ? ' ' : ch}
        </span>
      ))}
    </p>
  );
}

/** Visible 44px controls own navigation; the ticks only show progress. */
export function Ticks() {
  const barRef = useRef<HTMLSpanElement>(null);
  const n = looks.length;

  useEffect(
    () =>
      onFrame(() => {
        // Maintain the continuous 08 → 01 wrap in the shared motion loop.
        const v = wrap(motion.p, n);
        barRef.current?.style.setProperty('--v', String(v));
      }),
    [n],
  );

  return (
    <div className="look-navigation" role="group" aria-label="Look navigation">
      <button type="button" className="look-navigation-arrow" onClick={()=>step(-1)} aria-label="Previous look">
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M12 5 7 10l5 5" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
      <div className="ticks relative" aria-hidden="true" style={{'--n': n} as React.CSSProperties}>
        <div className="flex">{looks.map(look=><span key={look.title} className="tick"/>)}</div>
        <span ref={barRef} className="tick-bar"/>
      </div>
      <button type="button" className="look-navigation-arrow" onClick={()=>step(1)} aria-label="Next look">
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="m8 5 5 5-5 5" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
    </div>
  );
}
