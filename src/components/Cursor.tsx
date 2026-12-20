import {useEffect, useRef} from 'react';
import {motion, onFrame} from '../lib/motion';

// Drag cursor: a thin ring over the runway with two hairline chevrons. The
// chevrons fade as a drag starts and the ring stretches into a pill with
// the queue's speed; over buttons it shrinks to a dot.

export default function Cursor() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const el = ref.current!;
    let x = -100;
    let y = -100;
    let tx = x;
    let ty = y;
    let over = false;
    let small = false;
    let w = 30;
    let o = 0;
    let s = 1;
    let ch = 1;

    const move = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      const t = e.target as HTMLElement;
      over = !!t.closest('[data-runway]');
      small = !!t.closest('a,button');
    };
    const leave = () => (over = false);
    window.addEventListener('pointermove', move);
    document.addEventListener('pointerleave', leave);

    const off = onFrame((dt) => {
      const k = 1 - Math.exp(-dt * 22);
      x += (tx - x) * k;
      y += (ty - y) * k;
      const stretch = Math.min(46, Math.abs(motion.vel) * 15);
      const kw = 1 - Math.exp(-dt * 14);
      w += (30 + stretch - w) * kw;
      o += ((over || motion.dragging ? 1 : 0) - o) * kw;
      s += ((small && !motion.dragging ? 0.3 : motion.dragging ? 0.86 : 1) - s) * kw;
      ch += ((motion.dragging || small || Math.abs(motion.vel) > 0.15 ? 0 : 1) - ch) * kw;
      el.style.setProperty('--ch', ch.toFixed(3));
      el.style.transform = `translate3d(${x - w / 2}px,${y - 15}px,0) scale(${s})`;
      el.style.width = `${w}px`;
      el.style.opacity = String(o);
    });
    return () => {
      off();
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div ref={ref} aria-hidden className="drag-cursor">
      <svg viewBox="0 0 30 30" className="drag-chev">
        <path d="M9.5 12 6.5 15l3 3M20.5 12l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="1" />
      </svg>
    </div>
  );
}
