import {useEffect, useRef, useState} from 'react';
import {looks} from '../content';
import {clamp, easeOutCubic, goTo, goToLook, lerp, motion, onFrame, setDragTarget, step, wrap} from '../lib/motion';
import {LAST_SLOT, slot} from '../lib/queue';
import {mobileReviewFrame} from '../lib/mobile-review-frame';
import {SILK_LOOK} from '../lib/silk';
import {silkPalettePhoto} from '../lib/silk-render';

// The runway: every look is a textured quad in one WebGL2 pass. Depth of
// field is a 20-tap disc blur sampled from the texture's mipmaps, so each
// figure sharpens continuously as it steps forward. Drag speed adds a
// horizontal smear, and the back of the queue fades into the stage haze.
// Each figure stands on a faint polished floor: a contact shadow plus a
// blurred, fading reflection. Behind them an ambient glow takes on the
// colour of whichever look is at the front.

const VS = `#version 300 es
in vec2 a;
uniform vec4 u_rect;
uniform vec2 u_res;
uniform vec2 u_uv0;
uniform vec2 u_uv1;
out vec2 v_uv;
out vec2 v_a;
void main() {
  v_a = a;
  v_uv = mix(u_uv0, u_uv1, a);
  vec2 px = u_rect.xy + a * u_rect.zw;
  vec2 ndc = px / u_res * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
uniform sampler2D u_wipeTex;
uniform float u_wipe;
uniform int u_mode;
uniform vec2 u_blur;
uniform float u_smear;
uniform float u_lod;
uniform float u_alpha;
uniform float u_haze;
uniform vec3 u_bg;
in vec2 v_uv;
in vec2 v_a;
out vec4 o;
vec4 samplePhoto(vec2 uv, bool silk) {
  return silk ? textureLod(u_wipeTex, uv, u_lod) : textureLod(u_tex, uv, u_lod);
}
void main() {
  if (u_mode == 1) {
    // soft contact shadow under the feet
    vec2 d = (v_uv - 0.5) * 2.0;
    float r = dot(d, d);
    float a = exp(-r * 3.0) * (1.0 - smoothstep(0.6, 1.0, r)) * u_alpha;
    o = vec4(vec3(0.20, 0.15, 0.10) * a, a);
    return;
  }
  bool silk = u_mode == 0 && u_wipe <= 1.0 && v_uv.x >= u_wipe;
  vec4 c = vec4(0.0);
  if (u_blur.x < 1e-5 && abs(u_smear) < 1e-5) {
    c = samplePhoto(v_uv, silk);
  } else {
    for (int i = 0; i < 20; i++) {
      float fi = float(i);
      float r = sqrt((fi + 0.5) / 20.0);
      float an = fi * 2.39996323;
      vec2 off = vec2(cos(an), sin(an)) * r * u_blur;
      off.x += u_smear * (fi / 19.0 - 0.5);
      c += samplePhoto(v_uv + off, silk);
    }
    c /= 20.0;
  }
  c.rgb = mix(c.rgb, u_bg * c.a, u_haze);
  if (u_mode == 2) {
    // floor reflection: strongest at the soles, gone by the bottom edge
    c *= pow(1.0 - v_a.y, 2.4) * 0.16;
  }
  o = c * u_alpha;
}`;

const HAZE_RGB: [number, number, number] = [0.918, 0.886, 0.843];
const BONE_RGB = [237, 230, 220];
const EDGE_RGB = [230, 221, 209];
const LOOK_TONES = looks.map((look) => hex(look.tones.top));

interface Figure {
  tex: WebGLTexture;
  aspect: number;
  texH: number;
  photo?: HTMLImageElement;
}

type Photos = (HTMLImageElement | undefined)[];
type Hit = {i: number; s: number; x: number; y: number; w: number; h: number};

interface Props {
  /** The stage area (right of the rail); its width sets the queue's spread. */
  stageRef: React.RefObject<HTMLElement | null>;
  figures: Photos;
  onReady: () => void;
  onError: () => void;
}

export default function Runway({stageRef, figures: photos, onReady, onError}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  const [fallback, setFallback] = useState(false);
  const callbacks = useRef({onReady, onError});
  const reportedReady = useRef(false);
  useEffect(() => {callbacks.current = {onReady, onError};}, [onReady, onError]);
  useEffect(() => {reportedReady.current = false;}, [photos]);

  useEffect(() => {
    const canvas = canvasRef.current!, stage = stageRef.current!, glow = glowRef.current!;
    let dispose: (() => void) | undefined;
    let restoreTimer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    const ready = () => {
      if (!alive || reportedReady.current) return;
      reportedReady.current = true;
      callbacks.current.onReady();
    };
    const stop = () => {dispose?.(); dispose = undefined;};
    const switchToCanvas = () => {
      if (!alive) return;
      clearTimeout(restoreTimer);
      stop();
      setFallback(true); // React creates a fresh canvas: a WebGL canvas cannot acquire 2D.
    };
    const init = () => {
      if (!alive) return;
      clearTimeout(restoreTimer);
      stop();
      try {
        const gl = canvas.getContext('webgl2', {antialias: false, premultipliedAlpha: true, alpha: true});
        if (!gl || gl.isContextLost()) {switchToCanvas(); return;}
        dispose = webGLRunway(canvas, stage, glow, gl, photos, ready);
      } catch {
        switchToCanvas();
      }
    };
    const contextLost = (event: Event) => {
      event.preventDefault();
      stop();
      clearTimeout(restoreTimer);
      restoreTimer = setTimeout(switchToCanvas, 2500);
    };
    if (fallback) {
      try {
        dispose = canvasFallback(canvas, stage, glow, photos, ready, () => callbacks.current.onError());
      } catch {
        callbacks.current.onError();
      }
    } else {
      canvas.addEventListener('webglcontextlost', contextLost);
      canvas.addEventListener('webglcontextrestored', init);
      init();
    }
    return () => {
      alive = false;
      clearTimeout(restoreTimer);
      canvas.removeEventListener('webglcontextlost', contextLost);
      canvas.removeEventListener('webglcontextrestored', init);
      stop();
    };
  }, [stageRef, photos, fallback]);

  return (
    <>
      <div ref={glowRef} aria-hidden className="ambient pointer-events-none absolute inset-0 z-0" />
      <canvas key={fallback ? 'canvas2d' : 'webgl2'} ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 z-[1] h-full w-full" />
    </>
  );
}

function webGLRunway(canvas: HTMLCanvasElement, stage: HTMLElement, glow: HTMLDivElement, gl: WebGL2RenderingContext, photos: Photos, onReady: () => void) {
    const area = stage.querySelector<HTMLElement>('[data-runway-model-area]') ?? stage;
    const prog = link(gl, VS, FS);
    canvas.dataset.renderer = 'webgl2';
    const loc = (n: string) => gl.getUniformLocation(prog, n);
    const U = {
      rect: loc('u_rect'), res: loc('u_res'), uv0: loc('u_uv0'), uv1: loc('u_uv1'), mode: loc('u_mode'), blur: loc('u_blur'),
      smear: loc('u_smear'), lod: loc('u_lod'), alpha: loc('u_alpha'), haze: loc('u_haze'), bg: loc('u_bg'), wipe: loc('u_wipe'),
    };
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const aLoc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(aLoc);
    gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(prog);
    gl.uniform3fv(U.bg, HAZE_RGB);
    gl.uniform1i(loc('u_tex'), 0);
    gl.uniform1i(loc('u_wipeTex'), 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const upload = (src: TexImageSource, tex?: WebGLTexture) => {
      const t = tex ?? gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };

    // WebGL validates both samplers even when a branch is not taken. Seed
    // unit 1 with a complete 1px texture before the first frame.
    gl.activeTexture(gl.TEXTURE1);
    const wipeSeed = document.createElement('canvas');
    wipeSeed.width = wipeSeed.height = 1;
    const wipeTex = upload(wipeSeed);
    gl.activeTexture(gl.TEXTURE0);
    let uploadedWipe: HTMLImageElement | HTMLCanvasElement | null = null;
    const figures: (Figure | undefined)[] = []; // stable slots fill as decoded photos arrive
    const lookup = (i: number) => {
      const photo = photos[i], cached = figures[i];
      if (!photo?.naturalWidth || !photo.naturalHeight) return undefined;
      if (cached?.photo === photo) return cached;
      if (cached) gl.deleteTexture(cached.tex);
      return figures[i] = {tex: upload(photo), aspect: photo.naturalWidth / photo.naturalHeight, texH: photo.naturalHeight, photo};
    };
    let hasPainted = false;

    // ---- size ---------------------------------------------------------
    let dpr = 1;
    let cw = 1;
    let sw = 1;
    let sh = 1;
    let ox = 0;
    let oy = 0;
    let fitStage = {x: 0, y: 0, w: 0, h: 0, mobile: false, compactFit: false};
    let wipeLayout = false, fitLayout = false;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      cw = Math.max(1, r.width);
      const sr = area.getBoundingClientRect();
      fitStage = stageBox(stage, r);
      sw = sr.width;
      sh = sr.height;
      ox = sr.left - r.left;
      oy = sr.top - r.top;
      if (motion.wipeOpen && fitStage.mobile) canvas.style.clipPath = '';
      else keepPaintInsideArea(canvas, r, sr);
      const width = Math.round(cw * dpr), height = Math.round(Math.max(1, r.height) * dpr);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    ro.observe(area);
    ro.observe(stage);

    // ---- draw ---------------------------------------------------------
    const hits: Hit[] = [];
    const n = looks.length;
    // The runway loops: each look's slot is its distance ahead of p, wrapped
    // onto [−1.5, n − 1.5). It leaves past the rail at −1.5 and comes back in
    // invisibly behind slot 6, where the queue is fully faded.
    const slotOf = (i: number, p: number) => wrap(i - p + 1.5, n) - 1.5;
    const order = looks.map((_, i) => i);

    const roomColour = makeRoomColourWriter(stage, glow);

    const draw = (_dt: number, time: number) => {
      if (gl.isContextLost()) return;
      if (photos[wrap(Math.round(motion.p))]?.naturalWidth) motion.introStarted = true;
      const fitOpen = motion.fitZoomTarget > 0;
      if (wipeLayout !== motion.wipeOpen || fitLayout !== fitOpen) {
        wipeLayout = motion.wipeOpen;
        fitLayout = fitOpen;
        resize();
      }
      const wipeMobile = wipeLayout && fitStage.mobile;
      let publishedWipe = false;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.res, canvas.width, canvas.height);

      const W = sw;
      const H = sh;
      // Narrow screens: keep the front figure from overflowing the stage.
      const fit = Math.min(1, (W * 0.62) / (H * 0.845 * 0.42));
      const bs = (H / 900) * dpr;
      const p = motion.p;
      gl.uniform3fv(U.bg, roomColour(p));
      hits.length = 0;
      order.sort((a, b) => slotOf(b, p) - slotOf(a, p)); // back of the queue first

      for (const i of order) {
        if (wipeMobile && i !== SILK_LOOK) continue;
        const wiped = wipeLayout && i === SILK_LOOK;
        const s = slotOf(i, p);
        if (s > LAST_SLOT || s < -1.7) continue;
        const reviewAlpha = reviewOpacity(i);
        if (reviewAlpha < 0.003) continue;
        const sl = slot(s);
        const f = lookup(i);
        if (!f) continue;

        // entrance: each figure fades/focuses in from the back-left, front last
        const it = motion.intro >= 1 ? 1 : easeOutCubic(clamp((motion.intro * 2.1 - 0.15 - Math.max(0, LAST_SLOT - 1 - s) * 0.13) / 1.05));
        if (it <= 0) continue;

        const depth = 1 - clamp(s, -1, 5) * 0.45;
        // pointer parallax + a slow idle drift, both stronger up front
        const par = motion.reduced || wiped ? 0 : (1 - motion.reviewFocus) * (motion.px * 0.009 + Math.sin(time * 0.33) * 0.0028) * W * depth;
        let h = sl.h * H * fit;
        let cx = ox + sl.x * W + par + (1 - it) * W * 0.045;
        let feet = oy + (sl.feet * H - (1 - fit) * H * 0.05) + (1 - it) * H * 0.012;
        const focus = focusWeight(i, s);
        if (focus) ({h, cx, feet} = fitPose(fitStage, h, cx, feet, focus));
        const review = reviewWeight(i, s);
        if (review) ({h, cx, feet} = reviewPose(fitStage, h, cx, feet, review, f.aspect));
        if (wiped && wipeMobile) ({h, cx, feet} = mobileSilkPose(fitStage, f.aspect));
        const w = h * f.aspect;
        const x = cx - w / 2;
        const y = feet - h * 0.99;
        if (wiped && f.photo) {
          writeWipeBox(stage, fitStage, x, y, w, h, s, it);
          publishedWipe = true;
        }
        if (i === motion.fitLook && motion.fitZoom > 0) writeFitBox(stage, fitStage, x, y, w, h, s, it);
        const depthFade = fitDepth(i, s);
        const alpha = sl.alpha * it * (1 - depthFade * 0.42) * reviewAlpha;

        const blurPx = ((1 - review) * sl.blur + (1 - it) * 9 + depthFade * 11) * bs;
        const smearPx = motion.reduced ? 0 : (1 - review) * clamp(motion.vel * 8.5 * (sl.h / 0.845), -30, 30) * (H / 900) * dpr;
        const pad = blurPx + Math.abs(smearPx) * 0.6 + 2;
        const rw = w * dpr;
        const rh = h * dpr;
        const texScale = f.texH / Math.max(1, rh);
        const autoLod = Math.log2(Math.max(1, texScale));
        const blurLod = Math.log2(Math.max(1, (blurPx * texScale) / 3));

        // contact shadow
        gl.uniform1i(U.mode, 1);
        gl.uniform2f(U.uv0, 0, 0);
        gl.uniform2f(U.uv1, 1, 1);
        const shw = w * 1.15 * dpr;
        const shh = Math.max(6, h * 0.045) * dpr;
        gl.uniform4f(U.rect, cx * dpr - shw / 2, feet * dpr - shh * 0.55, shw, shh);
        gl.uniform1f(U.alpha, alpha * (1 - sl.haze) * 0.55);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        gl.bindTexture(gl.TEXTURE_2D, f.tex);
        gl.uniform1f(U.smear, smearPx / rw);
        gl.uniform1f(U.alpha, alpha);
        const px = pad / rw;

        // reflection: the bottom 30% of the figure, flipped, softer, hazier
        const R = 0.3;
        const rBlur = blurPx + 3 * bs;
        gl.uniform1i(U.mode, 2);
        gl.uniform2f(U.uv0, -px, 1);
        gl.uniform2f(U.uv1, 1 + px, 1 - R);
        gl.uniform4f(U.rect, x * dpr - pad, (y + h) * dpr, rw + pad * 2, rh * R);
        gl.uniform2f(U.blur, rBlur / rw, rBlur / rh);
        gl.uniform1f(U.lod, Math.max(autoLod, Math.log2(Math.max(1, (rBlur * texScale) / 3))));
        gl.uniform1f(U.haze, Math.min(1, sl.haze + 0.25));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // Figure only: the wipe leaves every other look, shadow and floor/reflection untouched.
        const palette = wiped && f.photo ? silkPalettePhoto(f.photo, motion.wipeColour) : null;
        if (palette && palette !== uploadedWipe) {
          gl.activeTexture(gl.TEXTURE1);
          upload(palette, wipeTex);
          gl.activeTexture(gl.TEXTURE0);
          uploadedWipe = palette;
        }
        gl.uniform1f(U.wipe, palette ? clamp(motion.wipePos) : 2);
        gl.uniform1i(U.mode, 0);
        gl.uniform2f(U.uv0, -px, -pad / rh);
        gl.uniform2f(U.uv1, 1 + px, 1 + pad / rh);
        gl.uniform4f(U.rect, x * dpr - pad, y * dpr - pad, rw + pad * 2, rh + pad * 2);
        gl.uniform2f(U.blur, blurPx / rw, blurPx / rh);
        gl.uniform1f(U.lod, Math.max(autoLod, blurLod));
        gl.uniform1f(U.haze, sl.haze);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        if (s > -0.5 && s < 5.5 && alpha > 0.3) hits.push({i, s, x, y, w, h});
      }

      if (!publishedWipe) stage.style.setProperty('--wipe-frame-ready', '0');
      // ambient glow: blends between the two looks either side of p and
      // sits behind the front figure
      glow.style.setProperty('--gx', `${ox + slot(0).x * W + (motion.reduced ? 0 : motion.px * W * 0.012)}px`);
      glow.style.setProperty('--gi', String(motion.intro));
      if (!hasPainted && sw > 1 && sh > 1 && hits.some(hit => hit.i === wrap(Math.round(motion.p)))) {
        hasPainted = true;
        onReady();
      }
    };
    const off = onFrame(draw);

    const cleanInput = runwayInputs(canvas, stage, hits, () => sw);
    return () => {
      off();
      ro.disconnect();
      cleanInput();
      figures.forEach((f) => {if (f) gl.deleteTexture(f.tex);});
      gl.deleteTexture(wipeTex);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
    };
}

function hex(h: string): [number, number, number] {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** One palette for the room, existing local glow, and WebGL distance haze.
 *  Use the continuous runway position, so 08 → 01 interpolates like any other step. */
function makeRoomColourWriter(stage: HTMLElement, glow: HTMLElement) {
  const backdrop = stage.parentElement ?? stage;
  const haze = new Float32Array(3);
  const tint = [0, 0, 0];
  const edge = [0, 0, 0];
  const local = [0, 0, 0];
  let lastRoom = '', lastEdge = '', lastGlow = '';
  return (position: number) => {
    const index = Math.floor(position);
    const phase = position - index;
    const from = LOOK_TONES[wrap(index)], to = LOOK_TONES[wrap(index + 1)];
    for (let i = 0; i < 3; i++) {
      const tone = from[i] + (to[i] - from[i]) * phase;
      local[i] = Math.round(tone);
      tint[i] = BONE_RGB[i] + (tone - BONE_RGB[i]) * 0.1;
      edge[i] = EDGE_RGB[i] + (tone - EDGE_RGB[i]) * 0.12;
      haze[i] = HAZE_RGB[i] + (tint[i] / 255 - HAZE_RGB[i]) * 0.16;
    }
    const roomValue = tint.map(n => n.toFixed(2)).join(' ');
    const edgeValue = edge.map(n => n.toFixed(2)).join(' ');
    const glowValue = local.join(' ');
    if (roomValue !== lastRoom) backdrop.style.setProperty('--bg-tint', lastRoom = roomValue);
    if (edgeValue !== lastEdge) backdrop.style.setProperty('--bg-edge', lastEdge = edgeValue);
    if (glowValue !== lastGlow) glow.style.setProperty('--glow', lastGlow = glowValue);
    return haze;
  };
}

function link(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const program = gl.createProgram();
  if (!program) throw new Error('WebGL program unavailable');
  const shaders: WebGLShader[] = [];
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('WebGL shader unavailable');
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  } finally {
    for (const shader of shaders) gl.deleteShader(shader);
  }
}


// Compatibility path only: preserve the original WebGL renderer wherever available.
// Draw the same photo queue and motion state at CSS pixel density on 2D-only browsers.
function canvasFallback(canvas: HTMLCanvasElement, stage: HTMLElement, glow: HTMLElement, figures: Photos, onReady: () => void, onError: () => void) {
    const ctx = canvas.getContext('2d');
    if (!ctx) { onError(); return; }
    canvas.dataset.renderer = 'canvas2d';
    const area = stage.querySelector<HTMLElement>('[data-runway-model-area]') ?? stage;
    let sw = 1, sh = 1, ox = 0, oy = 0;
    let fitStage = {x: 0, y: 0, w: 0, h: 0, mobile: false, compactFit: false};
    let wipeLayout = false, fitLayout = false;
    const resize = () => {
      const r = canvas.getBoundingClientRect(), rect = area.getBoundingClientRect();
      fitStage = stageBox(stage, r);
      const width = Math.max(1, Math.round(r.width)), height = Math.max(1, Math.round(r.height));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      sw = rect.width; sh = rect.height; ox = rect.left - r.left; oy = rect.top - r.top;
      if (motion.wipeOpen && fitStage.mobile) canvas.style.clipPath = '';
      else keepPaintInsideArea(canvas, r, rect);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(area);
    ro.observe(stage);
    const n = looks.length;
    const hits: Hit[] = [];
    const order = looks.map((_,i) => i);
    const roomColour = makeRoomColourWriter(stage, glow);
    const slotOf = (i: number, p: number) => wrap(i - p + 1.5, n) - 1.5;
    let hasPainted = false;

    let lastDraw = -1;
    const off = onFrame((_dt, time) => {
      if (time - lastDraw < 1 / 36) return;
      lastDraw = time;
      if (figures[wrap(Math.round(motion.p))]?.naturalWidth) motion.introStarted = true;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const fitOpen = motion.fitZoomTarget > 0;
      if (wipeLayout !== motion.wipeOpen || fitLayout !== fitOpen) {
        wipeLayout = motion.wipeOpen;
        fitLayout = fitOpen;
        resize();
      }
      const wipeMobile = wipeLayout && fitStage.mobile;
      let publishedWipe = false;
      const W = sw, H = sh, p = motion.p, bs = H / 900;
      const fit = Math.min(1, (W * 0.62) / (H * 0.845 * 0.42));
      hits.length = 0;
      order.sort((a,b) => slotOf(b,p)-slotOf(a,p));
      for (const i of order) {
        if (wipeMobile && i !== SILK_LOOK) continue;
        const wiped = wipeLayout && i === SILK_LOOK;
        const s = slotOf(i,p);
        if (s > LAST_SLOT || s < -1.7) continue;
        const reviewAlpha = reviewOpacity(i);
        if (reviewAlpha < 0.003) continue;
        const sl = slot(s), f = figures[i];
        if (!f) continue;
        const it = motion.intro >= 1 ? 1 : easeOutCubic(clamp((motion.intro * 2.1 - 0.15 - Math.max(0, LAST_SLOT - 1 - s) * 0.13) / 1.05));
        if (it <= 0 || sl.alpha < 0.003) continue;
        const fw = f.naturalWidth, fh = f.naturalHeight;
        if (!fh || !fw) continue;
        const depth = 1 - clamp(s,-1,5) * 0.45;
        const par = motion.reduced || wiped ? 0 : (1 - motion.reviewFocus) * (motion.px * 0.009 + Math.sin(time * 0.33) * 0.0028) * W * depth;
        let h = sl.h * H * fit;
        let cx = ox + sl.x * W + par + (1-it) * W * 0.045;
        let feet = oy + sl.feet * H - (1-fit) * H * 0.05 + (1-it) * H * 0.012;
        const focus = focusWeight(i, s);
        if (focus) ({h, cx, feet} = fitPose(fitStage, h, cx, feet, focus));
        const review = reviewWeight(i, s);
        if (review) ({h, cx, feet} = reviewPose(fitStage, h, cx, feet, review, fw / fh));
        if (wiped && wipeMobile) ({h, cx, feet} = mobileSilkPose(fitStage, fw / fh));
        const w = h * fw / fh;
        const x = cx-w/2, y = feet-h*0.99;
        if (wiped && f instanceof HTMLImageElement) {
          writeWipeBox(stage, fitStage, x, y, w, h, s, it);
          publishedWipe = true;
        }
        if (i === motion.fitLook && motion.fitZoom > 0) writeFitBox(stage, fitStage, x, y, w, h, s, it);
        const depthFade = fitDepth(i, s);
        const alpha = sl.alpha * it * (1 - depthFade * 0.42) * reviewAlpha;
        const blur = ((1 - review) * sl.blur + (1-it) * 9 + depthFade * 11) * bs;
        const smear = motion.reduced ? 0 : (1 - review) * clamp(motion.vel * 8.5 * (sl.h / 0.845), -30, 30) * bs;

        ctx.save();
        ctx.globalAlpha = alpha * (1-sl.haze) * 0.52;
        ctx.translate(cx, feet);
        ctx.scale(Math.max(1,w*0.56), Math.max(3, h*0.022));
        const shadow = ctx.createRadialGradient(0,0,0,0,0,1);
        shadow.addColorStop(0,'rgba(51,38,25,0.9)');
        shadow.addColorStop(1,'rgba(51,38,25,0)');
        ctx.fillStyle=shadow;
        ctx.fillRect(-1,-1,2,2);
        ctx.restore();

        if (s < 3.5) {
          ctx.save();
          ctx.translate(x, y + h);
          ctx.scale(1,-1);
          ctx.globalAlpha = alpha * (1-sl.haze) * 0.075;
          ctx.filter = `blur(${Math.max(1,(blur+3*bs)).toFixed(2)}px)`;
          ctx.drawImage(f, 0, fh*0.8, fw, fh*0.2, 0, -h*0.2, w, h*0.2);
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = alpha * (1-sl.haze*0.69);
        if (blur+Math.abs(smear)*0.2 > 0.25) {
          ctx.filter = `blur(${(blur*0.63+Math.abs(smear)*0.24).toFixed(2)}px) saturate(${(1-sl.haze*0.35).toFixed(2)})`;
        }
        const palette = wiped && f instanceof HTMLImageElement ? silkPalettePhoto(f, motion.wipeColour) : null;
        if (palette) {
          const cut = w * clamp(motion.wipePos);
          // Two non-overlapping, figure-local clips preserve translucent edges.
          if (cut > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, x + cut, canvas.height);
            ctx.clip();
            ctx.drawImage(f,x,y,w,h);
            ctx.restore();
          }
          if (cut < w) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(x + cut, 0, canvas.width - x - cut, canvas.height);
            ctx.clip();
            ctx.drawImage(palette,x,y,w,h);
            ctx.restore();
          }
        } else ctx.drawImage(f,x,y,w,h);
        ctx.restore();
        if(s > -0.5 && s < 5.5 && alpha > 0.3) hits.push({i,s,x,y,w,h});
      }
      if (!publishedWipe) stage.style.setProperty('--wipe-frame-ready', '0');
      roomColour(p);
      glow.style.setProperty('--gx',`${ox+slot(0).x*W+(motion.reduced?0:motion.px*W*0.012)}px`);
      glow.style.setProperty('--gi',String(motion.intro));
      if (!hasPainted && sw > 1 && sh > 1 && hits.some(hit => hit.i === wrap(Math.round(motion.p)))) {
        hasPainted = true;
        onReady();
      }
    });

    const cleanInput = runwayInputs(canvas, stage, hits, () => sw);
    return () => {
      off();
      ro.disconnect();
      cleanInput();
    };
}

function runwayInputs(canvas: HTMLCanvasElement, stage: HTMLElement, hits: Hit[], stageWidth: () => number) {
    // ---- input --------------------------------------------------------
    let startX = 0;
    let startP = 0;
    let rawDragTarget = 0;
    let lastX = 0;
    let lastT = 0;
    let dragVel = 0;
    let moved = false;
    let pointerId = -1;
    const unit = () => Math.max(260, stageWidth() * 0.42);
    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return {x: e.clientX - r.left, y: e.clientY - r.top};
    };

    const down = (e: PointerEvent) => {
      if (runwayInputBlocked(e.target)) return;
      if (!e.isPrimary || e.defaultPrevented || e.button !== 0 || pointerId !== -1 ||
          (e.target instanceof Element && e.target.closest('a,button,input,select,textarea,[contenteditable]'))) return;
      stage.setPointerCapture(e.pointerId);
      pointerId = e.pointerId;
      stage.focus({preventScroll: true});
      startX = lastX = e.clientX;
      lastT = performance.now();
      startP = motion.p;
      rawDragTarget = startP;
      motion.target = motion.p;
      dragVel = 0;
      moved = false;
      motion.dragging = true;
      document.documentElement.classList.add('is-dragging');
    };
    const move = (e: PointerEvent) => {
      if (runwayInputBlocked(e.target)) return;
      motion.rawPx = (e.clientX / window.innerWidth) * 2 - 1;
      motion.rawPy = (e.clientY / window.innerHeight) * 2 - 1;
      if (e.pointerId !== pointerId || !motion.dragging) return;
      const now = performance.now();
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 5) moved = true;
      const tdt = Math.max(1, now - lastT) / 1000;
      const inst = (e.clientX - lastX) / unit() / tdt;
      dragVel = dragVel * 0.75 + inst * 0.25;
      lastX = e.clientX;
      lastT = now;
      // dragging left pulls the queue forward, toward the rail
      rawDragTarget = startP - dx / unit();
      setDragTarget(rawDragTarget);
    };
    const release = () => {
      const id = pointerId;
      pointerId = -1;
      motion.dragging = false;
      document.documentElement.classList.remove('is-dragging');
      if (id !== -1 && stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
    };
    const cancel = (event?: Event) => {
      if (pointerId === -1 || (event instanceof PointerEvent && event.pointerId !== pointerId)) return;
      const shouldReset = motion.dragging && !stageIsPinned() && !motion.wipeOpen;
      release();
      if (shouldReset) goTo(Math.round(startP));
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (e.defaultPrevented || !motion.dragging) {cancel(e); return;}
      release();
      if (runwayInputBlocked(e.target)) {
        if (!stageIsPinned() && !motion.wipeOpen) goTo(Math.round(startP));
        return;
      }
      if (!moved) {
        const {x, y} = local(e);
        const hit = [...hits].sort((a, b) => a.s - b.s).find((h) => x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h);
        if (hit) {
          if (Math.round(hit.s) === 0) step(1);
          else goTo(Math.round(motion.target) + Math.round(hit.s));
        } else goTo(Math.round(startP));
        return;
      }
      const raw = rawDragTarget;
      const base = Math.round(startP);
      if (performance.now() - lastT > 90) dragVel = 0;
      let proj = raw - clamp(dragVel, -6, 6) * 0.16;
      if (Math.abs(raw - base) > 0.14) proj += Math.sign(raw - base) * 0.34;
      goTo(clamp(Math.round(proj), base - 2, base + 2));
    };

    // wheel / trackpad: one look per gesture
    let acc = 0;
    let locked = false;
    let lastWheel = 0;
    let lockedAt = 0;
    const wheel = (e: WheelEvent) => {
      if (runwayInputBlocked(e.target) || e.defaultPrevented || hasModifier(e) || motion.dragging) return;
      if (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]')) return;
      const mode = e.deltaMode;
      const scale = mode === 1 ? 16 : mode === 2 ? Math.max(1, stage.clientHeight) : 1;
      const delta = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * scale;
      if (!delta) return;
      const now = performance.now();
      if (now - lastWheel > 200 || (locked && now - lockedAt > 900)) {locked = false; acc = 0;}
      lastWheel = now;
      if (locked) return;
      acc += delta;
      if (Math.abs(acc) > 34) {
        step(Math.sign(acc));
        acc = 0;
        locked = true;
        lockedAt = now;
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.target !== stage || runwayInputBlocked(e.target) || e.defaultPrevented || hasModifier(e) || motion.dragging) return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) step(1);
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) step(-1);
      else if (e.key === 'Home') goToLook(0);
      else if (e.key === 'End') goToLook(looks.length - 1);
      else return;
      e.preventDefault();
    };

    stage.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('blur', cancel);
    stage.addEventListener('lostpointercapture', cancel);
    stage.addEventListener('wheel', wheel, {passive: true});
    stage.addEventListener('keydown', key);

    return () => {
      cancel();
      stage.removeEventListener('pointerdown', down);
      stage.removeEventListener('lostpointercapture', cancel);
      stage.removeEventListener('wheel', wheel);
      stage.removeEventListener('keydown', key);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('blur', cancel);
    };
}


/** The narrow stage keeps photos and reflections between the text rows. */
function keepPaintInsideArea(canvas: HTMLCanvasElement, backing: DOMRect, area: DOMRect) {
  if (window.matchMedia('(min-width: 64rem)').matches) {
    canvas.style.clipPath = '';
    return;
  }
  const top = Math.max(0, area.top - backing.top);
  const bottom = Math.max(0, backing.bottom - area.bottom);
  canvas.style.clipPath = `inset(${top}px 0 ${bottom}px 0)`;
}


// Recheck geometry only on resize or a mode change. The Fit card's CSS
// container query owns its layout, so both renderers read that same choice.
function stageBox(stage: HTMLElement, backing: DOMRect) {
  const r = stage.getBoundingClientRect();
  const card = stage.querySelector('.fit-card');
  const compactFit = card ? getComputedStyle(card).getPropertyValue('--fit-compact').trim() === '1' : false;
  return {x: r.left - backing.left, y: r.top - backing.top, w: r.width, h: r.height, mobile: window.matchMedia('(width < 48rem)').matches, compactFit};
}

type StageBox = ReturnType<typeof stageBox>;

function mobileSilkPose(stage: StageBox, aspect: number) {
  const top = Math.min(85, stage.h * .19);
  const bottom = Math.min(145, stage.h * .34);
  const room = Math.max(1, stage.h - top - bottom);
  const h = Math.min(room, stage.w * .85 / Math.max(aspect, .1));
  return {h, cx: stage.x + stage.w / 2, feet: stage.y + top + (room + h) / 2};
}

function writeWipeBox(stage: HTMLElement, frame: StageBox, x: number, y: number, w: number, h: number, s: number, intro: number) {
  stage.style.setProperty('--wipe-model-x', (x - frame.x).toFixed(2) + 'px');
  stage.style.setProperty('--wipe-model-y', (y - frame.y).toFixed(2) + 'px');
  stage.style.setProperty('--wipe-model-w', w.toFixed(2) + 'px');
  stage.style.setProperty('--wipe-model-h', h.toFixed(2) + 'px');
  stage.style.setProperty('--wipe-frame-ready', String(clamp(1 - Math.abs(s) * 6) * intro));
}

function hasModifier(event: KeyboardEvent | WheelEvent) {
  return event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
}

function runwayInputBlocked(target: EventTarget | null) {
  return overlayHasInput() ||
    motion.wipeDragging ||
    motion.wipeOpen ||
    (target instanceof Element && target.closest('[data-silk-input]') !== null);
}

function focusWeight(index: number, slotOffset: number) {
  if (index !== motion.fitLook) return 0;
  return motion.fitZoom * clamp(1 - Math.abs(slotOffset) / 0.65);
}

function fitDepth(index: number, slotOffset: number) {
  return index === motion.fitLook ? 0 : motion.fitZoom * clamp(Math.abs(slotOffset) * 1.3);
}

function fitPose(stage: StageBox, h: number, cx: number, feet: number, weight: number) {
  const narrow = stage.compactFit;
  const height = narrow
    ? Math.min(stage.h * 0.48, stage.w * 1.12)
    : Math.min(h * 1.10, stage.h * 0.91, stage.w * 0.88);
  const center = stage.x + stage.w * (narrow ? .48 : .329);
  const foot = narrow ? stage.y + stage.h * .532 : Math.max(feet, stage.y + stage.h * .935);
  return {h: lerp(h, height, weight), cx: lerp(cx, center, weight), feet: lerp(feet, foot, weight)};
}

function reviewWeight(index: number, slotOffset: number) {
  return index === motion.reviewLook ? motion.reviewFocus * clamp(1 - Math.abs(slotOffset) / 0.7) : 0;
}

function reviewOpacity(index: number) {
  return index === motion.reviewLook ? 1 : 1 - motion.reviewFocus;
}

function reviewPose(stage: StageBox, h: number, cx: number, feet: number, weight: number, aspect: number) {
  if (stage.mobile) {
    const portrait = mobileReviewFrame(stage.w, stage.h, aspect);
    return {
      h: lerp(h, portrait.h, weight),
      cx: lerp(cx, stage.x + portrait.x, weight),
      feet: lerp(feet, stage.y + portrait.feet, weight),
    };
  }
  const narrow = stage.w < 760;
  const height = narrow
    ? Math.min(stage.h * .57, stage.w * 1.1)
    : Math.min(stage.h * .79, stage.w * .55);
  const foot = stage.y + stage.h * (narrow ? .66 : .93);
  return {h: lerp(h, height, weight), cx: lerp(cx, stage.x + stage.w / 2, weight), feet: lerp(feet, foot, weight)};
}

function writeFitBox(stage: HTMLElement, frame: StageBox, x: number, y: number, w: number, h: number, s: number, opacity: number) {
  stage.style.setProperty('--fit-x', `${(x - frame.x).toFixed(2)}px`);
  stage.style.setProperty('--fit-y', `${(y - frame.y).toFixed(2)}px`);
  stage.style.setProperty('--fit-w', `${w.toFixed(2)}px`);
  stage.style.setProperty('--fit-h', `${h.toFixed(2)}px`);
  stage.style.setProperty('--fit-diagram-ready', String(clamp(1 - Math.abs(s) * 3) * opacity));
}

// Both stage modes and the native dialogs pause the normal runway controls.
function stageIsPinned() {
  return document.body.dataset.fitAtelier === 'true' || document.body.dataset.realLife === 'true';
}

function overlayHasInput() {
  return stageIsPinned() || document.querySelector('[data-storefront-busy],dialog[data-bag-drawer][open],dialog[data-lookbook-overview][open],dialog[data-saved-drawer][open],dialog[data-shop-look-drawer][open],dialog[data-site-utility][open]') !== null;
}
