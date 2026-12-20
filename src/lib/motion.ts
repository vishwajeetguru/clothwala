// One shared motion state + one rAF loop. Everything that moves (stage,
// rail, counter, cursor) reads from here every frame and writes the DOM
// directly, so React never re-renders during a drag.

import {looks} from '../content';
import type {SilkColour} from './silk';

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const motion = {
  /** Continuous look position, unbounded: the runway loops, so look
   *  index = wrap(round(p)). 0 = look 01 at the front. */
  p: 0,
  target: 0,
  vel: 0,
  count: looks.length,
  dragging: false,
  reduced: false,
  fitLook: -1,
  fitZoom: 0,
  fitZoomTarget: 0,
  reviewLook: -1,
  reviewFocus: 0,
  reviewFocusTarget: 0,
  wipeOpen: false,
  wipePos: .5,
  wipeColour: 'espresso' as SilkColour,
  wipeDragging: false,
  /** 0→1 entrance; the stage starts it once the first textures are up. */
  intro: 0,
  introStarted: false,
  /** Smoothed pointer, −1…1 across the viewport. */
  px: 0,
  py: 0,
  rawPx: 0,
  rawPy: 0,
};

/** Positive modulo: wraps any position onto 0…n. */
export const wrap = (v: number, n = motion.count) => ((v % n) + n) % n;

/** The look whose number shows: the nearest whole position. */
export const activeIndex = () => wrap(Math.round(motion.p));

type LookAvailability = {ready:(i:number)=>boolean;intent:(i:number)=>void};
let availability: LookAvailability | undefined;
let waitingTarget: number | undefined;

export function gateLookNavigation(gate: LookAvailability) {
  availability = gate;
  return () => {
    if (availability === gate) {availability=undefined;waitingTarget=undefined;}
  };
}

function commitLook(pos:number) {
  // Do not animate through unloaded looks on a long jump. Adjacent, ready
  // looks (including 08 → 01) keep the same spring and wrap behavior.
  if (availability) {
    const start=Math.round(motion.p), dir=Math.sign(pos-start);
    if (dir && Math.abs(pos-start)>motion.count) {motion.p=pos;motion.vel=0;}
    else if (dir) {
      for (let i=start;i!==pos;i+=dir) {
        if (!availability.ready(wrap(i))) {motion.p=pos;motion.vel=0;break;}
      }
    }
  }
  motion.target=pos;
}

export function releaseLoadedLook() {
  if (waitingTarget === undefined || !availability?.ready(wrap(waitingTarget))) return;
  const target=waitingTarget;
  waitingTarget=undefined;
  commitLook(target);
}

export function cancelLookRequest() {waitingTarget=undefined;}

/** Keep dragging inside the real, ready portraits. Request an unloaded look on release only. */
export function setDragTarget(pos:number) {
  const here=Math.round(motion.p), next=Math.round(pos), dir=Math.sign(next-here);
  if (availability && dir) {
    for (let i=here+dir;dir*(next-i)>=0;i+=dir) {
      if (!availability.ready(wrap(i))) {
        motion.target=i-dir*.52;
        return;
      }
    }
  }
  motion.target=pos;
}

/** Keep the current real frame visible if the destination isn't ready. */
export function goTo(pos: number) {
  const target=Math.round(pos);
  const index=wrap(target);
  if (availability && !availability.ready(index)) {
    waitingTarget=target;
    motion.target=Math.round(motion.p);
    availability.intent(index);
    return;
  }
  waitingTarget=undefined;
  commitLook(target);
  availability?.intent(index);
}
export const step = (d: number) => goTo(Math.round(motion.target) + d);

/** Glide to look `i` by the shortest way round the loop. */
export function goToLook(i: number) {
  const n = motion.count;
  const cur = Math.round(motion.target);
  let d = wrap(i - cur);
  if (d > n / 2) d -= n;
  goTo(cur + d);
}

type Tick = (dt: number, time: number) => void;
const ticks = new Set<Tick>();
let raf = 0;
let last = 0;

export function onFrame(fn: Tick) {
  ticks.add(fn);
  if (!raf) raf = requestAnimationFrame(loop);
  return () => {
    ticks.delete(fn);
  };
}

function loop(now: number) {
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
  last = now;
  integrate(dt);
  for (const fn of ticks) fn(dt, now / 1000);
  raf = ticks.size ? requestAnimationFrame(loop) : 0;
  if (!raf) last = 0;
}

function integrate(dt: number) {
  const m = motion;
  // Exact critically-damped spring: no overshoot, no jitter at any frame rate.
  // While dragging it is stiff (the queue sticks to the hand); released, it
  // glides in over ~0.9 s.
  const omega = m.reduced ? 30 : m.dragging ? 22 : 7.2;
  const x = m.p - m.target;
  const e = Math.exp(-omega * dt);
  const nx = (x + (m.vel + omega * x) * dt) * e;
  m.vel = (m.vel - omega * (m.vel + omega * x) * dt) * e;
  m.p = m.target + nx;
  if (Math.abs(nx) < 1e-4 && Math.abs(m.vel) < 1e-4) {
    m.p = m.target;
    m.vel = 0;
  }

  // Fit uses the same clock as the runway, without touching its spring or wrap.
  m.fitZoom = m.reduced ? m.fitZoomTarget : lerp(m.fitZoom, m.fitZoomTarget, 1 - Math.exp(-dt * 8));
  if (Math.abs(m.fitZoom - m.fitZoomTarget) < 0.001) m.fitZoom = m.fitZoomTarget;

  m.reviewFocus = m.reduced ? m.reviewFocusTarget : lerp(m.reviewFocus, m.reviewFocusTarget, 1 - Math.exp(-dt * 10));
  if (Math.abs(m.reviewFocus - m.reviewFocusTarget) < 0.001) m.reviewFocus = m.reviewFocusTarget;

  const k = 1 - Math.exp(-dt * 4);
  m.px += (m.rawPx - m.px) * k;
  m.py += (m.rawPy - m.py) * k;

  if (m.introStarted && m.intro < 1) m.intro = m.reduced ? 1 : Math.min(1, m.intro + dt / 2.1);
}
