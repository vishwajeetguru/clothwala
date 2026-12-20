import {useEffect, useRef} from 'react';
import {pad2} from '../content';
import {motion, onFrame, wrap} from '../lib/motion';

// "LOOK 01": each digit is a two-line reel between the look behind and the
// look ahead of the runway position. Digits that change roll up under the
// drag and settle with the spring; digits that stay put don't move. Because
// it only ever shows neighbours, 08 → 01 rolls once, like any other step.

export default function LookCounter() {
  const reels = useRef<(HTMLSpanElement | null)[]>([]);
  const tops = useRef<(HTMLSpanElement | null)[]>([]);
  const bottoms = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    let lastA = -1;
    return onFrame(() => {
      const n = motion.count;
      const a = Math.floor(motion.p);
      const f = motion.p - a;
      const from = pad2(wrap(a, n) + 1);
      const to = pad2(wrap(a + 1, n) + 1);
      for (let k = 0; k < 2; k++) {
        const reel = reels.current[k]!;
        if (a !== lastA) {
          tops.current[k]!.textContent = from[k];
          bottoms.current[k]!.textContent = to[k];
        }
        const y = from[k] === to[k] ? 0 : -f * 50;
        reel.style.transform = `translate3d(0,${y}%,0)`;
      }
      lastA = a;
    });
  }, []);

  return (
    <span aria-hidden className="inline-flex items-baseline">
      {[0, 1].map((k) => (
        <span key={k} className="reel-win">
          <span ref={(el) => void (reels.current[k] = el)} className="reel">
            <span ref={(el) => void (tops.current[k] = el)}>0</span>
            <span ref={(el) => void (bottoms.current[k] = el)}>{k}</span>
          </span>
        </span>
      ))}
    </span>
  );
}
