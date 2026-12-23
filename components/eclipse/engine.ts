/**
 * Eclipse — the VANTA mark rendered as mono-white ASCII on a 2D canvas.
 *
 * Framework-free engine; `EclipseAscii.tsx` owns the React lifecycle.
 *
 * Pipeline
 *  1. layout()  (on resize only): rasterise the logo into the character grid at
 *     4×4 supersampling, then precompute everything per cell that does not
 *     depend on time — coverage, stroke orientation glyph, which cells are the
 *     void disc, polar coords around the ring, and the order in which the
 *     strokes draw themselves (a BFS outward from the tip of the V).
 *  2. frame(t)  (every frame): cheap per-cell maths only, then one drawImage
 *     per lit cell from a pre-rendered glyph atlas. No fillText per frame.
 *  3. Glow: one pixel per cell into a cols×rows canvas that CSS stretches and
 *     blurs on the GPU (filter + mix-blend-mode: screen). Works in Safari,
 *     unlike CanvasRenderingContext2D.filter.
 */

/* ------------------------------------------------------------------ */
/* Source asset geometry — measured from /brand/newlg.webp (768×768).  */
/* ------------------------------------------------------------------ */
const CROP = { x: 58, y: 212, w: 646, h: 292 }; // mark bbox + small margin
const RING = { cx: 383 - CROP.x, cy: 341 - CROP.y, r: 118 }; // mid-band radius

/* Glyph set. Index 0 is "empty" and never drawn. */
const GLYPHS = " .,:;-=+*#%@|/\\~01<>";
const G = Object.fromEntries([...GLYPHS].map((c, i) => [c, i])) as Record<string, number>;
const ORIENTED = [G["-"], G["/"], G["|"], G["\\"]];
const DENSE = [G["="], G["+"], G["*"], G["#"], G["%"], G["@"]];
const SCRAMBLE = [G["0"], G["1"], G["<"], G[">"], G["/"], G["\\"], G["+"], G["*"]];
const LEVELS = 24;
const SUPER = 4;

/* Timeline (seconds). */
const T_SHOCK = 0.1; // dust reveal wave leaves the disc
const T_TRACE = 0.55; // strokes start drawing from the V tip
const D_TRACE = 1.7;
const T_CORONA = 1.9;
const D_CORONA = 1.2;
const T_SETTLED = 3.4; // intro done; travelling light band begins
const BAND_PERIOD = 3.6;

// Cell kinds (0 = unset during layout).
const KIND_STROKE = 1;
const KIND_VOID = 2;
const KIND_SPACE = 3;

export type EclipseOptions = {
  canvas: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  src: string;
  reducedMotion: boolean;
};

export type EclipseEngine = {
  ready: Promise<void>;
  resize(width: number, height: number, dpr: number): void;
  setPointer(x: number | null, y?: number): void;
  setReducedMotion(reduced: boolean): void;
  /** Render one frame at time `t` (seconds). Returns ms spent. */
  frame(t: number): number;
  /** Coarsen the grid by `factor` (adaptive quality on slow devices). */
  coarsen(factor: number): void;
  destroy(): void;
};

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

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */
export function createEclipse({ canvas, glow, src, reducedMotion }: EclipseOptions): EclipseEngine {
  const ctx = canvas.getContext("2d", { alpha: false });
  const glowCtx = glow.getContext("2d");
  if (!ctx || !glowCtx) throw new Error("2D canvas unavailable");

  const image = new Image();
  image.decoding = "async";
  image.src = src;
  let loaded = false;
  let destroyed = false;
  const ready = image.decode().then(() => {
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

  // Per-cell static fields
  let kind = new Uint8Array(0);
  let cov = new Float32Array(0);
  let edgeGlyph = new Uint8Array(0); // 0 = no stable orientation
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

  let pointerX: number | null = null; // device px
  let pointerY = 0;
  let pointerEase = 0;

  function buildAtlas() {
    atlas = document.createElement("canvas");
    atlas.width = GLYPHS.length * cw;
    atlas.height = LEVELS * ch;
    const a = atlas.getContext("2d");
    if (!a) return;
    a.font = `${Math.round(ch * 0.8)}px ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace`;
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

    // Cell size: ~8.5 CSS px wide on desktop, never below 6 on phones.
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

    glow.width = cols;
    glow.height = rows;
    glow.style.width = `${(cols * cw) / dpr}px`;
    glow.style.height = `${(rows * ch) / dpr}px`;
    glow.style.filter = `blur(${((cw / dpr) * 1.4).toFixed(1)}px)`;
    glowImage = glowCtx!.createImageData(cols, rows);
    glowPixels = new Uint32Array(glowImage.data.buffer);

    buildAtlas();

    // ---- Place the mark (device px). Leave headroom for the corona. ----
    const aspect = CROP.w / CROP.h;
    const markW = Math.min(devW * (devW < devH ? 0.94 : 0.8), devH * 0.5 * aspect);
    const markH = markW / aspect;
    const markX = (devW - markW) / 2;
    const markY = devH * 0.56 - markH / 2;
    const k = markW / CROP.w; // device px per source px
    const ringX = markX + RING.cx * k;
    const ringY = markY + RING.cy * k;
    const ringR = RING.r * k;
    const wingY = markY + (370 - CROP.y) * k;

    // ---- Rasterise at SUPER×SUPER per cell ----
    const sw = cols * SUPER;
    const sh = rows * SUPER;
    const sample = document.createElement("canvas");
    sample.width = sw;
    sample.height = sh;
    const sctx = sample.getContext("2d", { willReadFrequently: true });
    if (!sctx) return;
    const sx = SUPER / cw;
    const sy = SUPER / ch;
    sctx.drawImage(image, CROP.x, CROP.y, CROP.w, CROP.h, markX * sx, markY * sy, markW * sx, markH * sy);
    const rgba = sctx.getImageData(0, 0, sw, sh).data;
    const alpha = new Float32Array(sw * sh);
    for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3] / 255;
    const A = (x: number, y: number) =>
      x < 0 || y < 0 || x >= sw || y >= sh ? 0 : alpha[y * sw + x];

    kind = new Uint8Array(n);
    cov = new Float32Array(n);
    edgeGlyph = new Uint8Array(n);
    radialGlyph = new Uint8Array(n);
    trace = new Float32Array(n);
    rn = new Float32Array(n);
    ang = new Float32Array(n);
    below = new Float32Array(n);
    seed = new Float32Array(n);
    glyphOut = new Uint8Array(n);
    levelOut = new Uint8Array(n);

    // Physical size of one supersample pixel, for isotropic gradients.
    const px = cw / SUPER;
    const py = ch / SUPER;

    // Gradients once over the whole supersampled image (physical units).
    const gxs = new Float32Array(sw * sh);
    const gys = new Float32Array(sw * sh);
    for (let Y = 0; Y < sh; Y++) {
      for (let X = 0; X < sw; X++) {
        gxs[Y * sw + X] = (A(X + 1, Y) - A(X - 1, Y)) / (2 * px);
        gys[Y * sw + X] = (A(X, Y + 1) - A(X, Y - 1)) / (2 * py);
      }
    }
    // Tensor window reaches ~1.5 cells out, so cells deep inside a thick band
    // still "see" both of its edges and get the band's direction.
    const reach = Math.round(SUPER * 1.5);
    const sigma2 = 2 * (reach * 0.6) ** 2;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        let sum = 0;
        let max = 0;
        for (let v = 0; v < SUPER; v++) {
          for (let u = 0; u < SUPER; u++) {
            const a = alpha[(y * SUPER + v) * sw + x * SUPER + u];
            sum += a;
            if (a > max) max = a;
          }
        }
        const c = sum / (SUPER * SUPER);
        cov[i] = c;

        if (max > 0.3) {
          kind[i] = KIND_STROKE;
          const cx = x * SUPER + SUPER / 2;
          const cy = y * SUPER + SUPER / 2;
          let jxx = 0;
          let jyy = 0;
          let jxy = 0;
          for (let v = -reach; v < reach; v++) {
            const Y = Math.floor(cy + v);
            if (Y < 0 || Y >= sh) continue;
            for (let u = -reach; u < reach; u++) {
              const X = Math.floor(cx + u);
              if (X < 0 || X >= sw) continue;
              const w = Math.exp(-(u * u + v * v) / sigma2);
              const gx = gxs[Y * sw + X];
              const gy = gys[Y * sw + X];
              jxx += w * gx * gx;
              jyy += w * gy * gy;
              jxy += w * gx * gy;
            }
          }
          const tr = jxx + jyy;
          if (tr > 1e-9) {
            const coherence = Math.sqrt((jxx - jyy) ** 2 + 4 * jxy * jxy) / tr;
            if (coherence > 0.3) {
              // Dominant gradient direction; the stroke runs perpendicular to it.
              const theta = 0.5 * Math.atan2(2 * jxy, jxx - jyy);
              edgeGlyph[i] = orientationGlyph(-Math.sin(theta), Math.cos(theta));
            }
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
    const dist = new Int32Array(n).fill(-1);
    let maxDist = 1;
    if (tip >= 0) {
      head = 0;
      tail = 0;
      dist[tip] = 0;
      queue[tail++] = tip;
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
            if (dist[j] > maxDist) maxDist = dist[j];
            queue[tail++] = j;
          }
        }
      }
    }
    for (let i = 0; i < n; i++) {
      if (kind[i] === KIND_STROKE) trace[i] = dist[i] >= 0 ? dist[i] / maxDist : 1;
    }
  }

  function frame(t: number) {
    const start = performance.now();
    if (!loaded || !atlas || cols === 0) return 0;
    const time = reduced ? T_SETTLED + 2.2 : t;

    const shock = easeOut(clamp01((time - T_SHOCK) / 1.5)) * 4.2; // in ring radii
    const traceHead = ((time - T_TRACE) / D_TRACE) * 1.06;
    const corona = smooth(clamp01((time - T_CORONA) / D_CORONA));
    const settled = time >= T_SETTLED && !reduced;
    const bandPos = settled ? (((time - T_SETTLED) / BAND_PERIOD) % 1) * 1.3 - 0.15 : -9;
    const drift = time * 0.055;
    const flicker = Math.floor(time * 7);

    // Pointer influence fades in/out so leaving the hero doesn't snap.
    pointerEase += ((pointerX === null || reduced ? 0 : 1) - pointerEase) * 0.12;
    const pr = 10 * cw;
    const pr2 = pr * pr;

    const n = cols * rows;
    for (let i = 0; i < n; i++) {
      let g = 0;
      let level = 0;
      let light = 0;
      const k = kind[i];
      const s = seed[i];

      let near = 0;
      if (pointerEase > 0.01 && pointerX !== null) {
        const x = i % cols;
        const dx = (x + 0.5) * cw - pointerX;
        const dy = ((i - x) / cols + 0.5) * ch - pointerY;
        const d2 = dx * dx + dy * dy;
        if (d2 < pr2) near = (1 - Math.sqrt(d2) / pr) * pointerEase;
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
            const e = edgeGlyph[i];
            const band = Math.exp(-(((trace[i] - bandPos) / 0.05) ** 2));
            // Line art: the stroke's own direction. Only orientation-less
            // blobs (joints, the V tip) fall back to density glyphs.
            g = e ? (band > 0.55 && e === G["-"] ? G["="] : e) : DENSE[Math.min(5, (c * 5) | 0)];
            const settle = clamp01(age * 6); // head cools into the line
            level = 0.5 + 0.45 * c + 0.06 * Math.sin(time * 2.1 + s * 30) + band * 0.5 + (1 - settle) * 0.3;
            light = band * 0.7 + (1 - settle) * 0.5;
          }
          if (near > 0) {
            level += near * 0.4;
            light += near * 0.5;
          }
        }
      } else if (k === KIND_SPACE) {
        const r = rn[i];
        if (r <= shock + 0.04) {
          // Shock front: a thin bright ring passing outward.
          const front = shock < 4.1 ? Math.exp(-(((r - shock) / 0.07) ** 2)) : 0;

          // Corona: streamers radiating from the ring, quiet below the wings.
          let co = 0;
          if (corona > 0 && r < 3) {
            const a = ang[i];
            // Streamers: sharp angular peaks whose length varies with angle.
            const w1 = Math.sin(a * 17 + 2 * Math.sin(a * 3 + time * 0.3) + time * 0.15);
            const w2 = Math.sin(a * 9 - time * 0.25 + 1.3);
            const rays = Math.max(0, 0.6 * w1 + 0.4 * w2) ** 3;
            const length = 0.3 + 1.1 * rays;
            const fall = clamp01(1 - (r - 1) / length) ** 2;
            const halo = 0.22 * Math.exp(-(r - 1) * 9); // tight rim hugging the ring
            co = corona * ((0.2 + 0.8 * rays) * fall + halo) * Math.exp(-below[i] * 5);
            // Pulses travel outward along each streamer.
            co *= 0.6 + 0.4 * Math.sin(r * 16 - time * 2.6 + a * 2);
          }

          if (co > 0.07) {
            // Particles, not bars: oriented glyphs only right at the rim, and
            // dithered so they scintillate rather than stand as columns.
            const lit = hash(i, Math.floor(time * 6 + s * 6)) < co * 1.6;
            g = co > 0.42 && r < 1.35 && lit ? radialGlyph[i] : co > 0.3 && lit ? G["+"] : co > 0.15 ? G[":"] : G["."];
            level = 0.16 + co * 1.05;
            light = co > 0.5 ? (co - 0.5) * 0.8 : 0;
          } else {
            // Dust lanes orbiting the void: stretched along the orbit, thin
            // across it; inner lanes turn faster (Keplerian-ish). Thins out
            // toward the edges so copy can sit on top.
            const orbit = ang[i] - drift / (r * Math.sqrt(r) + 0.2);
            const nz = noise(orbit * r * 1.6 + 40, r * 10);
            const fade = clamp01(1.25 - r / 3.6);
            if (nz > 0.86 - fade * 0.12) {
              g = nz > 0.88 ? G[":"] : s < 0.5 ? G["."] : G[","];
              level = (0.06 + (nz - 0.74) * 0.8) * (0.5 + 0.5 * fade);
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

          if (front > 0.05) {
            g = front > 0.6 ? G["="] : G["-"];
            level = Math.max(level, 0.25 + front * 0.6);
          }

          if (near > 0.05) {
            if (hash(i, flicker) < near * 0.9) g = SCRAMBLE[(hash(flicker, i) * SCRAMBLE.length) | 0];
            if (g) level += near * 0.55;
          }
        }
      }
      // KIND_VOID stays empty: the disc is the void.

      glyphOut[i] = g;
      levelOut[i] = g ? Math.max(1, Math.min(LEVELS - 1, Math.round(clamp01(level) * (LEVELS - 1)))) : 0;
      const la = Math.round(clamp01(light) * 255);
      glowPixels[i] = la ? ((la << 24) | 0xffffff) >>> 0 : 0;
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
    },
  };
}
