import {useEffect, useRef} from 'react';
import {looks, pad2} from '../content';
import {useActiveIndex} from '../hooks/useActiveIndex';
import {goToLook, motion, onFrame, wrap} from '../lib/motion';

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

/** Eight hairline ticks. A fill bar glides between them with the runway,
 *  including across the loop seam, and each tick jumps to its look. */
export function Ticks() {
  const active = useActiveIndex();
  const barRef = useRef<HTMLSpanElement>(null);
  const n = looks.length;

  useEffect(
    () =>
      onFrame(() => {
        // wrap(p) runs 0…n; past the last tick the bar slides off right
        // while a twin comes in from the left, so 08 → 01 reads as a loop.
        const v = wrap(motion.p, n);
        barRef.current!.style.setProperty('--v', String(v));
      }),
    [n],
  );

  return (
    <div className="ticks relative" style={{'--n': n} as React.CSSProperties}>
      <div className="flex">
        {looks.map((l, i) => (
          <button
            key={i}
            type="button"
            onClick={() => goToLook(i)}
            aria-label={`Look ${pad2(i + 1)}, ${l.title}`}
            aria-current={i === active || undefined}
            className="tick"
          />
        ))}
      </div>
      <span ref={barRef} aria-hidden className="tick-bar" />
    </div>
  );
}
