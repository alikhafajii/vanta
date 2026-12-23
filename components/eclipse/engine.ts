/**
 * Eclipse — the VANTA mark rendered as mono-white ASCII on a 2D canvas.
 *
 * Framework-free engine; `EclipseAscii.tsx` owns the React lifecycle.
 *
 * Pipeline
 *  1. layout()  (on resize only): rasterise the logo into the character grid
 *     at 4×8 samples per cell, then precompute everything that does not depend
 *     on time:
 *       - each stroke cell takes its glyph from the stroke's direction
 *         (structure tensor) and, for near-horizontal strokes, its vertical
 *         position in the cell (‾ - _), so arcs step smoothly; cells deep
 *         inside a thick band get a dim hatch;
 *       - per-quadrant coverage, so the glow hugs the strokes;
 *       - the void disc, polar coords around the ring, and the order in which
 *         the strokes draw themselves (BFS outward from the tip of the V).
 *  2. frame(t)  (every frame): cheap per-cell maths only, then one drawImage
 *     per lit cell from a pre-rendered glyph atlas. No fillText per frame.
 *  3. Glow: a light map at 2× the grid resolution that CSS stretches and blurs
 *     on the GPU (filter + mix-blend-mode: screen). Works in Safari, unlike
 *     CanvasRenderingContext2D.filter.
 */

/* ------------------------------------------------------------------ */
/* Source asset geometry — measured from /brand/newlg.webp (768×768).  */
/* ------------------------------------------------------------------ */
const CROP = { x: 58, y: 212, w: 646, h: 292 }; // mark bbox + small margin
const RING = { cx: 383 - CROP.x, cy: 341 - CROP.y, r: 118 }; // mid-band radius
const WING_Y = 370 - CROP.y;

const FONT_FAMILY = "EclipseMono";
const FONT_STACK = `"${FONT_FAMILY}", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

/* Glyph set. Index 0 is "empty" and never drawn. Must stay inside the font subset. */
const GLYPHS = " .,:;-=+*#%@|/\\~01<>_()'`^v\u203E";
const G = Object.fromEntries([...GLYPHS].map((c, i) => [c, i])) as Record<string, number>;
const ORIENTED = [G["-"], G["/"], G["|"], G["\\"]];
const SCRAMBLE = [G["0"], G["1"], G["<"], G[">"], G["/"], G["\\"], G["+"], G["*"]];
const LEVELS = 24;
const SX = 4; // samples per cell, horizontal
const SY = 8; // samples per cell, vertical (cells are ~1:1.8)
const NS = SX * SY;

/* Timeline (seconds). */
const T_SHOCK = 0.1; // dust reveal wave leaves the disc
const T_TRACE = 0.55; // strokes start drawing from the V tip
const D_TRACE = 1.7;
const T_IGNITE = T_TRACE + D_TRACE / 1.06; // trace completes: flash + corona
const T_SETTLED = T_IGNITE + 1.4; // travelling light band begins
const BAND_PERIOD = 3.6;

const KIND_STROKE = 1;
const KIND_VOID = 2;
const KIND_SPACE = 3;

const MAX_PULSES = 4;

export type EclipseOptions = {
  canvas: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  src: string;
  fontUrl: string;
  reducedMotion: boolean;
  placement?: { landscape?: MarkPlacement; portrait?: MarkPlacement };
};

/** Where the mark sits, as fractions of the canvas. Portrait/landscape differ. */
export type MarkPlacement = {
  /** Vertical centre of the mark (0 top .. 1 bottom). */
  y: number;
  /** Max mark width as a fraction of canvas width. */
  width: number;
  /** Max mark height as a fraction of canvas height. */
  height: number;
};

const DEFAULT_PLACEMENT = {
  landscape: { y: 0.56, width: 0.8, height: 0.5 },
  portrait: { y: 0.5, width: 0.94, height: 0.5 },
};

export type EclipseEngine = {
  ready: Promise<void>;
  resize(width: number, height: number, dpr: number): void;
  setPointer(x: number | null, y?: number): void;
  /** Send a pulse from a point (CSS px): a ripple, and light along the strokes. */
  pulse(x: number, y: number): void;
  /** 0 = hero fully in view, 1 = scrolled past. */
  setScroll(progress: number): void;
  setReducedMotion(reduced: boolean): void;
  /** Render one frame at time `t` (seconds). Returns ms spent. */
  frame(t: number): number;
  /** Coarsen the grid by `factor` (adaptive quality on slow devices). */
  coarsen(factor: number): void;
  destroy(): void;
};

type Pulse = { t0: number; x: number; y: number; dist: Int32Array | null };

/* ------------------------------------------------------------------ */
/* Small math helpers                                                  */
/* ------------------------------------------------------------------ */
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => v * v * (3 - 2 * v);
const easeOut = (v: number) => 1 - (1 - v) ** 3;

function hash(x: number, y: number) {
  let n = Math.imul(x + 374761393, 0x27d4eb2d) ^ Math.imul(y + 668265263, 0x165667b1);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca77);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae3d);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** 2D value noise, 0..1. */
function noise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Bin a direction (dx, dy in screen space, y down) to - / | \ . */
function orientationGlyph(dx: number, dy: number) {
  let phi = Math.atan2(-dy, dx); // y-up visual angle
  if (phi < 0) phi += Math.PI;
  const bin = Math.round(phi / (Math.PI / 4)) & 3;
  return ORIENTED[bin];
}

/**
 * Glyph for a stroke running along (dx, dy), screen space. Near-horizontal
 * strokes use their vertical position in the cell to pick ‾, - or _, so
 * arcs step smoothly (the classic _.-‾‾-._ curve); steeper ones bin
 * to / | \ .
 */
function strokeGlyph(dx: number, dy: number, centroid: number) {
  let phi = (Math.atan2(-dy, dx) * 180) / Math.PI; // y-up visual angle
  if (phi < 0) phi += 180;
  if (phi < 34 || phi > 146) return centroid < 0.36 ? G["‾"] : centroid > 0.64 ? G["_"] : G["-"];
  if (phi < 68) return G["/"];
  if (phi > 112) return G["\\"];
  return G["|"];
}

/** Pack white with alpha 0..255 into a little-endian RGBA pixel. */
const whiteAlpha = (a: number) => ((a << 24) | 0xffffff) >>> 0;

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */
export function createEclipse({
  canvas,
  glow,
  src,
  fontUrl,
  reducedMotion,
  placement,
}: EclipseOptions): EclipseEngine {
  const ctx = canvas.getContext("2d", { alpha: false });
  const glowCtx = glow.getContext("2d");
  if (!ctx || !glowCtx) throw new Error("2D canvas unavailable");

  const image = new Image();
  image.decoding = "async";
  image.src = src;

  // The font is a nicety: if it fails, the system monospace stack takes over.
  const fontReady =
    typeof FontFace === "undefined"
      ? Promise.resolve()
      : new FontFace(FONT_FAMILY, `url(${fontUrl})`).load().then(
          (face) => {
            document.fonts.add(face);
          },
          () => undefined,
        );

  let loaded = false;
  let destroyed = false;
  const ready = Promise.all([image.decode(), fontReady]).then(() => {
    loaded = true;
    if (!destroyed) layout();
  });

  let reduced = reducedMotion;
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let scale = 1; // grid coarsening factor

  // Grid
  let cols = 0;
  let rows = 0;
  let cw = 0; // device px per cell
  let ch = 0;
  let atlas: HTMLCanvasElement | null = null;
  let ringX = 0;
  let ringY = 0;
  let ringR = 1;

  // Per-cell static fields
  let kind = new Uint8Array(0);
  let cov = new Float32Array(0);
  let shape = new Uint8Array(0); // stroke glyph (matched or hatch)
  let fill = new Uint8Array(0); // 1 = deep inside a thick band
  let quad = new Float32Array(0); // 4 per cell: TL, TR, BL, BR coverage, max-normalised
  let radialGlyph = new Uint8Array(0);
  let trace = new Float32Array(0); // 0..1 draw order along strokes
  let rn = new Float32Array(0); // distance from ring centre / ring radius
  let ang = new Float32Array(0);
  let below = new Float32Array(0); // how far below the wing line, in ring radii
  let seed = new Float32Array(0); // per-cell random

  // Per-frame output
  let glyphOut = new Uint8Array(0);
  let levelOut = new Uint8Array(0);
  let glowImage: ImageData | null = null;
  let glowPixels = new Uint32Array(0);

  // Live state
  let pointerX: number | null = null; // device px
  let pointerY = 0;
  let pointerEase = 0;
  let scroll = 0;
  let scrollEase = 0;
  let lastT = 0;
  let drift = 0; // accumulated orbital rotation
  let inflow = 0; // accumulated inward flow (ring radii), driven by scroll
  let pulses: Pulse[] = [];

  const fontPx = () => Math.round(ch * 0.8);

  function buildAtlas() {
    atlas = document.createElement("canvas");
    atlas.width = GLYPHS.length * cw;
    atlas.height = LEVELS * ch;
    const a = atlas.getContext("2d");
    if (!a) return;
    a.font = `${fontPx()}px ${FONT_STACK}`;
    a.textAlign = "center";
    a.textBaseline = "middle";
    for (let l = 1; l < LEVELS; l++) {
      const v = l / (LEVELS - 1);
      // Mono white: dim levels sit slightly cool, peaks are pure white.
      const tone = Math.round(150 + 105 * v);
      a.fillStyle = `rgba(${tone},${tone},${Math.min(255, tone + 6)},${(0.12 + 0.88 * v).toFixed(3)})`;
      for (let g = 1; g < GLYPHS.length; g++) {
        a.fillText(GLYPHS[g], g * cw + cw / 2, l * ch + ch * 0.54);
      }
    }
  }

  function layout() {
    if (!loaded || cssW === 0 || cssH === 0) return;

    // Cell size: ~7 CSS px wide on desktop, never below 5 on phones.
    const cellW = Math.max(5, Math.min(8, cssW / 200)) * scale;
    cw = Math.max(4, Math.round(cellW * dpr));
    ch = Math.round(cw * 1.8);
    const devW = Math.round(cssW * dpr);
    const devH = Math.round(cssH * dpr);
    canvas.width = devW;
    canvas.height = devH;
    cols = Math.ceil(devW / cw);
    rows = Math.ceil(devH / ch);
    const n = cols * rows;

    glow.width = cols * 2;
    glow.height = rows * 2;
    glow.style.width = `${(cols * cw) / dpr}px`;
    glow.style.height = `${(rows * ch) / dpr}px`;
    glow.style.filter = `blur(${((cw / dpr) * 0.9).toFixed(1)}px)`;
    glowImage = glowCtx!.createImageData(cols * 2, rows * 2);
    glowPixels = new Uint32Array(glowImage.data.buffer);

    buildAtlas();

    // ---- Place the mark (device px). Leave headroom for the corona. ----
    const portrait = devW < devH;
    const place = portrait
      ? (placement?.portrait ?? DEFAULT_PLACEMENT.portrait)
      : (placement?.landscape ?? DEFAULT_PLACEMENT.landscape);
    const aspect = CROP.w / CROP.h;
    const markW = Math.min(devW * place.width, devH * place.height * aspect);
    const markH = markW / aspect;
    const markX = (devW - markW) / 2;
    const markY = devH * place.y - markH / 2;
    const k = markW / CROP.w; // device px per source px
    ringX = markX + RING.cx * k;
    ringY = markY + RING.cy * k;
    ringR = RING.r * k;
    const wingY = markY + WING_Y * k;

    // ---- Rasterise at SX×SY per cell ----
    const sw = cols * SX;
    const sh = rows * SY;
    const sample = document.createElement("canvas");
    sample.width = sw;
    sample.height = sh;
    const sctx = sample.getContext("2d", { willReadFrequently: true });
    if (!sctx) return;
    const sx = SX / cw;
    const sy = SY / ch;
    sctx.drawImage(image, CROP.x, CROP.y, CROP.w, CROP.h, markX * sx, markY * sy, markW * sx, markH * sy);
    const rgba = sctx.getImageData(0, 0, sw, sh).data;
    const alpha = new Float32Array(sw * sh);
    for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3] / 255;
    const A = (x: number, y: number) => (x < 0 || y < 0 || x >= sw || y >= sh ? 0 : alpha[y * sw + x]);

    kind = new Uint8Array(n);
    cov = new Float32Array(n);
    shape = new Uint8Array(n);
    fill = new Uint8Array(n);
    quad = new Float32Array(n * 4);
    radialGlyph = new Uint8Array(n);
    trace = new Float32Array(n);
    rn = new Float32Array(n);
    ang = new Float32Array(n);
    below = new Float32Array(n);
    seed = new Float32Array(n);
    glyphOut = new Uint8Array(n);
    levelOut = new Uint8Array(n);

    // Physical size of one sample, for isotropic gradients.
    const px = cw / SX;
    const py = ch / SY;
    const reachX = Math.round(SX * 1.5);
    const reachY = Math.round(SY * 1.5);
    const block = new Float32Array(NS);

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        let sum = 0;
        let max = 0;
        let q0 = 0;
        let q1 = 0;
        let q2 = 0;
        let q3 = 0;
        for (let v = 0; v < SY; v++) {
          for (let u = 0; u < SX; u++) {
            const a = alpha[(y * SY + v) * sw + x * SX + u];
            block[v * SX + u] = a;
            sum += a;
            if (a > max) max = a;
            const left = u < SX / 2;
            if (v < SY / 2) {
              if (left) q0 += a;
              else q1 += a;
            } else if (left) q2 += a;
            else q3 += a;
          }
        }
        const c = sum / NS;
        cov[i] = c;
        const qm = Math.max(q0, q1, q2, q3) || 1;
        quad[i * 4] = q0 / qm;
        quad[i * 4 + 1] = q1 / qm;
        quad[i * 4 + 2] = q2 / qm;
        quad[i * 4 + 3] = q3 / qm;

        if (max > 0.3) {
          kind[i] = KIND_STROKE;
          fill[i] = c > 0.85 ? 1 : 0; // deep inside a thick band: dim hatch
          // Stroke direction from a structure tensor over ~1.5 cells around the
          // cell, so even cells inside a thick band know the band's direction.
          let jxx = 0;
          let jyy = 0;
          let jxy = 0;
          const cx = x * SX + SX / 2;
          const cy = y * SY + SY / 2;
          for (let v = -reachY; v < reachY; v++) {
            const Y = Math.floor(cy + v);
            for (let u = -reachX; u < reachX; u++) {
              const X = Math.floor(cx + u);
              const w = Math.exp(-((u / SX) ** 2 + (v / SY) ** 2) * 1.4);
              const gx = (A(X + 1, Y) - A(X - 1, Y)) / (2 * px);
              const gy = (A(X, Y + 1) - A(X, Y - 1)) / (2 * py);
              jxx += w * gx * gx;
              jyy += w * gy * gy;
              jxy += w * gx * gy;
            }
          }
          let centroid = 0; // vertical ink position inside the cell, 0 top .. 1 bottom
          for (let v = 0; v < SY; v++) {
            let row = 0;
            for (let u = 0; u < SX; u++) row += block[v * SX + u];
            centroid += row * (v + 0.5);
          }
          centroid /= sum * SY || 1;
          if (jxx + jyy < 1e-9) {
            shape[i] = G["="];
          } else {
            const theta = 0.5 * Math.atan2(2 * jxy, jxx - jyy);
            shape[i] = strokeGlyph(-Math.sin(theta), Math.cos(theta), fill[i] ? 0.5 : centroid);
          }
        }

        const dx = (x + 0.5) * cw - ringX;
        const dy = (y + 0.5) * ch - ringY;
        rn[i] = Math.hypot(dx, dy) / ringR;
        ang[i] = Math.atan2(dy, dx);
        radialGlyph[i] = orientationGlyph(dx, dy);
        below[i] = Math.max(0, ((y + 0.5) * ch - wingY) / ringR);
        seed[i] = hash(x, y);
      }
    }

    // ---- Void: cells enclosed by the mark (4-connected flood from edges) ----
    const reached = new Uint8Array(n);
    const queue = new Int32Array(n);
    let head = 0;
    let tail = 0;
    const push = (i: number) => {
      if (reached[i] || kind[i] === KIND_STROKE) return;
      reached[i] = 1;
      queue[tail++] = i;
    };
    for (let x = 0; x < cols; x++) {
      push(x);
      push((rows - 1) * cols + x);
    }
    for (let y = 0; y < rows; y++) {
      push(y * cols);
      push(y * cols + cols - 1);
    }
    while (head < tail) {
      const i = queue[head++];
      const x = i % cols;
      if (x > 0) push(i - 1);
      if (x < cols - 1) push(i + 1);
      if (i >= cols) push(i - cols);
      if (i < n - cols) push(i + cols);
    }
    for (let i = 0; i < n; i++) {
      if (kind[i] !== KIND_STROKE) kind[i] = reached[i] ? KIND_SPACE : KIND_VOID;
    }

    // ---- Draw order: BFS along strokes from the tip of the V ----
    const ringCol = Math.floor(ringX / cw);
    let tip = -1;
    for (let y = rows - 1; y >= 0 && tip < 0; y--) {
      for (let x = ringCol - 2; x <= ringCol + 2; x++) {
        if (x >= 0 && x < cols && kind[y * cols + x] === KIND_STROKE) {
          tip = y * cols + x;
          break;
        }
      }
    }
    const dist = strokeDistances(tip);
    let maxDist = 1;
    for (let i = 0; i < n; i++) if (dist[i] > maxDist) maxDist = dist[i];
    for (let i = 0; i < n; i++) {
      if (kind[i] === KIND_STROKE) trace[i] = dist[i] >= 0 ? dist[i] / maxDist : 1;
    }

    // Pulses hold distance maps for the old grid.
    pulses = [];
  }

  /** Geodesic distance (in cells) along strokes from `start`; -1 where unreachable. */
  function strokeDistances(start: number) {
    const n = cols * rows;
    const dist = new Int32Array(n).fill(-1);
    if (start < 0) return dist;
    const queue = new Int32Array(n);
    let head = 0;
    let tail = 0;
    dist[start] = 0;
    queue[tail++] = start;
    while (head < tail) {
      const i = queue[head++];
      const x = i % cols;
      const y = (i - x) / cols;
      for (let v = -1; v <= 1; v++) {
        for (let u = -1; u <= 1; u++) {
          const X = x + u;
          const Y = y + v;
          if (X < 0 || Y < 0 || X >= cols || Y >= rows) continue;
          const j = Y * cols + X;
          if (dist[j] >= 0 || kind[j] !== KIND_STROKE) continue;
          dist[j] = dist[i] + 1;
          queue[tail++] = j;
        }
      }
    }
    return dist;
  }

  function frame(t: number) {
    const start = performance.now();
    if (!loaded || !atlas || cols === 0) return 0;
    const time = reduced ? T_SETTLED + 2.2 : t;
    const dt = reduced ? 0 : Math.max(0, Math.min(0.1, t - lastT));
    lastT = t;

    // Scroll: eased so wheel steps don't stutter.
    scrollEase += (scroll - scrollEase) * (reduced ? 1 : 0.12);
    const sp = reduced ? 0 : scrollEase;
    drift += dt * 0.055 * (1 + 6 * sp);
    inflow += dt * sp * 0.9;
    const dim = 1 - 0.7 * sp;

    const shock = easeOut(clamp01((time - T_SHOCK) / 1.5)) * 4.2; // in ring radii
    const traceHead = ((time - T_TRACE) / D_TRACE) * 1.06;

    // Ignition: the moment the strokes close. Flash, corona overshoot, pulse.
    const ig = time - T_IGNITE;
    const flash = ig > 0 && !reduced ? Math.exp(-ig * 3.2) : 0;
    const corona = ig > 0 ? smooth(clamp01(ig / 0.7)) * (1 + 0.7 * flash) : 0;
    const igRing = ig > 0 && ig < 1.8 && !reduced ? ig * 2.6 : -9; // ring radii
    const igRingFade = 1 - clamp01(ig / 1.8);
    const igBand = ig > 0 && ig < 1.2 && !reduced ? ig * 1.15 : -9;

    const settled = time >= T_SETTLED && !reduced;
    const bandPos = settled ? (((time - T_SETTLED) / BAND_PERIOD) % 1) * 1.3 - 0.15 : -9;
    const flicker = Math.floor(time * 7);

    // Pointer influence fades in/out so leaving the hero doesn't snap.
    pointerEase += ((pointerX === null || reduced ? 0 : 1) - pointerEase) * 0.12;
    const pr = 12 * cw;
    const pr2 = pr * pr;

    // Live pulses.
    if (pulses.length) pulses = pulses.filter((p) => t - p.t0 < 2.6);
    const pulseCount = reduced ? 0 : pulses.length;

    const n = cols * rows;
    const gw = cols * 2;
    for (let i = 0; i < n; i++) {
      let g = 0;
      let level = 0;
      let light = 0;
      const k = kind[i];
      const s = seed[i];
      const x = i % cols;
      const y = (i - x) / cols;
      const cxp = (x + 0.5) * cw;
      const cyp = (y + 0.5) * ch;

      let near = 0;
      let ptrDx = 0;
      let ptrDy = 0;
      if (pointerEase > 0.01 && pointerX !== null) {
        ptrDx = cxp - pointerX;
        ptrDy = cyp - pointerY;
        const d2 = ptrDx * ptrDx + ptrDy * ptrDy;
        if (d2 < pr2) near = (1 - Math.sqrt(d2) / pr) * pointerEase;
      }

      // Pulse ripples (all cells) and pulses running along the strokes.
      let ripple = 0;
      let strokePulse = 0;
      for (let p = 0; p < pulseCount; p++) {
        const pulse = pulses[p];
        const age = t - pulse.t0;
        const dx = (cxp - pulse.x) / cw;
        const dy = (cyp - pulse.y) / cw;
        const d = Math.sqrt(dx * dx + dy * dy);
        ripple += Math.exp(-(((d - age * 75) / 2.4) ** 2)) * Math.max(0, 1 - age / 1.6);
        if (k === KIND_STROKE && pulse.dist && pulse.dist[i] >= 0) {
          const front = age * 55; // cells per second along the stroke
          strokePulse += Math.exp(-(((pulse.dist[i] - front) / 3) ** 2)) * Math.exp(-age * 0.9);
        }
      }

      if (k === KIND_STROKE) {
        const age = traceHead - trace[i];
        if (age >= 0) {
          const c = cov[i];
          if (age < 0.045) {
            g = s < 0.5 ? G["@"] : G["#"];
            level = 1;
            light = 1;
          } else {
            const band = Math.exp(-(((trace[i] - bandPos) / 0.05) ** 2));
            const igb = Math.exp(-(((trace[i] - igBand) / 0.07) ** 2));
            const hot = Math.min(1, band + igb + strokePulse);
            const settle = clamp01(age * 6); // head cools into the line
            if (fill[i]) {
              // Band interior: subdued hatch so the edges carry the shape.
              g = hot > 0.55 ? G["="] : shape[i];
              level = 0.3 + 0.05 * Math.sin(time * 2.1 + s * 30) + hot * 0.6 + flash * 0.5 + (1 - settle) * 0.3;
              light = hot * 0.45 + flash * 0.6 + (1 - settle) * 0.4;
            } else {
              g = hot > 0.6 && shape[i] === G["-"] ? G["="] : shape[i];
              level = 0.62 + 0.3 * c + 0.06 * Math.sin(time * 2.1 + s * 30) + hot * 0.5 + flash * 0.6 + (1 - settle) * 0.3;
              light = hot * 0.85 + flash * 0.9 + (1 - settle) * 0.5;
            }
          }
          if (near > 0) {
            level += near * 0.35;
            light += near * 0.6;
          }
        }
      } else if (k === KIND_SPACE) {
        let r = rn[i];
        let a = ang[i];
        // Gravity lens around the pointer: sample the field from further out,
        // so dust appears drawn toward the cursor.
        if (near > 0 && pointerX !== null) {
          const pull = 1 + near * near * 0.9;
          const wx = pointerX + ptrDx * pull - ringX;
          const wy = pointerY + ptrDy * pull - ringY;
          r = Math.hypot(wx, wy) / ringR;
          a = Math.atan2(wy, wx);
        }

        const rr = rn[i];
        if (rr <= shock + 0.04) {
          // Shock fronts: the reveal wave, then the ignition ring.
          const front = shock < 4.1 ? Math.exp(-(((rr - shock) / 0.07) ** 2)) : 0;
          const igFront = igRing > 0 ? Math.exp(-(((rr - igRing) / 0.05) ** 2)) * igRingFade : 0;

          // Corona: streamers radiating from the ring, quiet below the wings.
          let co = 0;
          const reach = 1 + 0.8 * sp;
          if (corona > 0 && rr < 3 * reach) {
            const w1 = Math.sin(a * 17 + 2 * Math.sin(a * 3 + time * 0.3) + time * 0.15);
            const w2 = Math.sin(a * 9 - time * 0.25 + 1.3);
            const rays = Math.max(0, 0.6 * w1 + 0.4 * w2) ** 3;
            const length = (0.3 + 1.1 * rays) * reach;
            const fall = clamp01(1 - (rr - 1) / length) ** 2;
            const halo = 0.22 * Math.exp(-(rr - 1) * 9); // tight rim hugging the ring
            co = corona * ((0.2 + 0.8 * rays) * fall + halo) * Math.exp(-below[i] * 5);
            // Pulses travel outward along each streamer.
            co *= 0.6 + 0.4 * Math.sin(rr * 16 - time * 2.6 + a * 2);
          }

          if (co > 0.07) {
            // Particles, not bars: oriented glyphs only right at the rim, and
            // dithered so they scintillate rather than stand as columns.
            const lit = hash(i, Math.floor(time * 6 + s * 6)) < co * 1.6;
            g = co > 0.42 && rr < 1.35 && lit ? radialGlyph[i] : co > 0.3 && lit ? G["+"] : co > 0.15 ? G[":"] : G["."];
            level = 0.16 + co * 1.05;
            light = co > 0.5 ? (co - 0.5) * 0.8 : 0;
          } else {
            // Dust lanes orbiting the void: stretched along the orbit, thin
            // across it; inner lanes turn faster (Keplerian-ish). Scroll pours
            // them inward. Thins toward the edges so copy can sit on top.
            const rs = r + inflow;
            const orbit = a - drift / (r * Math.sqrt(r) + 0.2);
            const nz = noise(orbit * rs * 1.6 + 40, rs * 10);
            const fade = clamp01(1.25 - r / 3.6);
            if (nz > 0.86 - fade * 0.12) {
              g = nz > 0.88 ? G[":"] : s < 0.5 ? G["."] : G[","];
              level = (0.06 + (nz - 0.74) * 0.8) * (0.5 + 0.5 * fade) + near * 0.25;
            }
            // Rare twinkles.
            if (s > 0.993) {
              const tw = Math.sin(time * (1.2 + s) + s * 300);
              if (tw > 0.75) {
                g = tw > 0.95 ? G["*"] : G["+"];
                level = 0.35 + tw * 0.4;
                light = tw > 0.95 ? 0.5 : 0;
              }
            }
          }

          const wave = Math.max(front, igFront);
          if (wave > 0.05) {
            g = wave > 0.6 ? G["="] : G["-"];
            level = Math.max(level, 0.25 + wave * 0.65);
            light = Math.max(light, igFront * 0.5);
          }

          if (near > 0.05 && g && hash(i, flicker) < near * 0.45) {
            g = SCRAMBLE[(hash(flicker, i) * SCRAMBLE.length) | 0];
            level += near * 0.4;
          }
        }
      }
      // KIND_VOID stays empty: the disc is the void.

      if (ripple > 0.08 && k !== KIND_VOID) {
        if (k === KIND_SPACE) g = ripple > 0.5 ? radialGlyph[i] : G[":"];
        if (g) {
          level = Math.max(level, 0.2 + ripple * 0.7);
          light = Math.max(light, ripple * 0.35);
        }
      }

      level *= dim;
      glyphOut[i] = g;
      levelOut[i] = g ? Math.max(1, Math.min(LEVELS - 1, Math.round(clamp01(level) * (LEVELS - 1)))) : 0;

      // Glow at 2× grid resolution; strokes light only the quadrants they fill.
      const l = g ? clamp01(light * dim) * 255 : 0;
      const o = y * 2 * gw + x * 2;
      if (l < 1) {
        glowPixels[o] = glowPixels[o + 1] = glowPixels[o + gw] = glowPixels[o + gw + 1] = 0;
      } else if (k === KIND_STROKE) {
        const qi = i * 4;
        glowPixels[o] = whiteAlpha(l * quad[qi]);
        glowPixels[o + 1] = whiteAlpha(l * quad[qi + 1]);
        glowPixels[o + gw] = whiteAlpha(l * quad[qi + 2]);
        glowPixels[o + gw + 1] = whiteAlpha(l * quad[qi + 3]);
      } else {
        const px = whiteAlpha(l);
        glowPixels[o] = glowPixels[o + 1] = glowPixels[o + gw] = glowPixels[o + gw + 1] = px;
      }
    }

    // ---- Draw ----
    ctx!.fillStyle = "#000";
    ctx!.fillRect(0, 0, canvas.width, canvas.height);
    const src = atlas;
    for (let y = 0, i = 0; y < rows; y++) {
      const dy = y * ch;
      for (let x = 0; x < cols; x++, i++) {
        const g = glyphOut[i];
        if (!g) continue;
        ctx!.drawImage(src, g * cw, levelOut[i] * ch, cw, ch, x * cw, dy, cw, ch);
      }
    }
    glowCtx!.putImageData(glowImage!, 0, 0);
    return performance.now() - start;
  }

  return {
    ready,
    resize(width, height, ratio) {
      cssW = width;
      cssH = height;
      dpr = ratio;
      layout();
    },
    setPointer(x, y = 0) {
      if (x === null) {
        pointerX = null;
        return;
      }
      pointerX = x * dpr;
      pointerY = y * dpr;
    },
    pulse(x, y) {
      if (reduced || !loaded || cols === 0) return;
      const px = x * dpr;
      const py = y * dpr;
      // Nearest stroke cell within reach seeds a pulse that runs along the mark.
      const cx = Math.floor(px / cw);
      const cy = Math.floor(py / ch);
      let best = -1;
      let bestD = Infinity;
      const R = 14;
      for (let v = -R; v <= R; v++) {
        for (let u = -R; u <= R; u++) {
          const X = cx + u;
          const Y = cy + v;
          if (X < 0 || Y < 0 || X >= cols || Y >= rows) continue;
          const j = Y * cols + X;
          if (kind[j] !== KIND_STROKE) continue;
          const d = (u * cw) ** 2 + (v * ch) ** 2;
          if (d < bestD) {
            bestD = d;
            best = j;
          }
        }
      }
      if (pulses.length >= MAX_PULSES) pulses.shift();
      pulses.push({ t0: lastT, x: px, y: py, dist: best >= 0 ? strokeDistances(best) : null });
    },
    setScroll(progress) {
      scroll = clamp01(progress);
    },
    setReducedMotion(value) {
      reduced = value;
    },
    frame,
    coarsen(factor) {
      scale *= factor;
      layout();
    },
    destroy() {
      destroyed = true;
      atlas = null;
      pulses = [];
    },
  };
}
