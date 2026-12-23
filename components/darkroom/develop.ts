/*
 * Darkroom: a screenshot shown as an ASCII negative that develops, cell by
 * cell, into the real print underneath.
 *
 * The canvas sits over a plain <img>. Where a cell has developed the canvas
 * is cleared and the browser's own image shows through, so the developed
 * print is pixel-exact and the canvas does no work once it's done.
 *
 * The negative is built from structure, not brightness: each cell's glyph
 * weight comes from edge strength plus local contrast, so flat fields (a white
 * page, a navy band) drop out to black whatever the site's colours, and text,
 * buttons and photo detail glow. Like a real print, shadows develop first:
 * each cell's start time follows the darkness of the positive under it.
 */

const RAMP = ".:-=+*#%@";
const EDGE = { h: "-", v: "|", up: "/", down: "\\" } as const;
const GLYPHS = " " + RAMP + EDGE.h + EDGE.v + EDGE.up + EDGE.down;
const LEVELS = 12;
/** Samples per cell, x and y. */
const SX = 3;
const SY = 5;
const FONT_FAMILY = "vanta-mono";
const FONT_STACK = `${FONT_FAMILY}, ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
/** Seconds for a full develop, and for washing back to the negative. */
const DEVELOP_S = 1.5;
const WASH_S = 0.8;
/** How long one cell takes to come up once its turn starts (fraction of p). */
const CELL_SPAN = 0.28;

let fontPromise: Promise<void> | null = null;

/** Loads the glyph font once per page. A failure falls back to system mono. */
export function loadMonoFont(url: string): Promise<void> {
  if (!fontPromise) {
    fontPromise =
      typeof FontFace === "undefined"
        ? Promise.resolve()
        : new FontFace(FONT_FAMILY, `url(${url})`)
            .load()
            .then((face) => {
              document.fonts.add(face);
            })
            .catch(() => {});
  }
  return fontPromise;
}

export type Develop = {
  ready: Promise<void>;
  resize: () => void;
  /** 0 = negative, 1 = developed print. */
  setTarget: (target: 0 | 1) => void;
  setInstant: (instant: boolean) => void;
  destroy: () => void;
};

type Cell = { glyph: number; level: number; start: number };

export function createDevelop(opts: {
  canvas: HTMLCanvasElement;
  src: string;
  fontUrl: string;
  instant: boolean;
}): Develop {
  const { canvas, src, fontUrl } = opts;
  const ctx = canvas.getContext("2d");
  let instant = opts.instant;
  let destroyed = false;

  const image = new Image();
  image.decoding = "async";
  image.src = src;

  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let cw = 0;
  let ch = 0;
  let cols = 0;
  let rows = 0;
  let cells: Cell[] = [];
  let atlas: HTMLCanvasElement | null = null;

  let p = 0;
  let target: 0 | 1 = 0;
  let raf = 0;
  let last = 0;

  /* ── analysis ─────────────────────────────────────────────────────────── */

  function analyse() {
    const w = cols * SX;
    const h = rows * SY;
    const scratch = document.createElement("canvas");
    scratch.width = w;
    scratch.height = h;
    const s = scratch.getContext("2d", { willReadFrequently: true });
    if (!s) return;
    s.drawImage(image, 0, 0, w, h);
    const px = s.getImageData(0, 0, w, h).data;

    const lum = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      lum[i] =
        (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) /
        255;
    }

    // Integral image for a fast local mean (window about 2 x 1.2 cells).
    const integ = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += lum[y * w + x];
        integ[(y + 1) * (w + 1) + x + 1] = integ[y * (w + 1) + x + 1] + row;
      }
    }
    const rx = SX * 2;
    const ry = Math.round(SY * 1.2);
    const mean = (x: number, y: number) => {
      const x0 = Math.max(0, x - rx);
      const x1 = Math.min(w, x + rx + 1);
      const y0 = Math.max(0, y - ry);
      const y1 = Math.min(h, y + ry + 1);
      const sum =
        integ[y1 * (w + 1) + x1] -
        integ[y0 * (w + 1) + x1] -
        integ[y1 * (w + 1) + x0] +
        integ[y0 * (w + 1) + x0];
      return sum / ((x1 - x0) * (y1 - y0));
    };
    const at = (x: number, y: number) =>
      lum[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];

    const strength = new Float32Array(cols * rows);
    const dirs = new Float32Array(cols * rows * 3);
    const dark = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let edge = 0;
        let contrast = 0;
        let l = 0;
        let jxx = 0;
        let jyy = 0;
        let jxy = 0;
        for (let sy = 0; sy < SY; sy++) {
          for (let sx = 0; sx < SX; sx++) {
            const x = c * SX + sx;
            const y = r * SY + sy;
            // Samples are SX/SY apart in source space; scale y so a
            // gradient reads the same in both axes.
            const gx = (at(x + 1, y) - at(x - 1, y)) * (SY / SX);
            const gy = at(x, y + 1) - at(x, y - 1);
            edge += Math.hypot(gx, gy);
            jxx += gx * gx;
            jyy += gy * gy;
            jxy += gx * gy;
            const v = lum[y * w + x];
            contrast += Math.abs(v - mean(x, y));
            l += v;
          }
        }
        const n = SX * SY;
        const i = r * cols + c;
        strength[i] = (edge / n) * 0.7 + (contrast / n) * 0.9;
        dirs[i * 3] = jxx;
        dirs[i * 3 + 1] = jyy;
        dirs[i * 3 + 2] = jxy;
        dark[i] = 1 - l / n;
      }
    }

    // Normalise per image so a quiet page and a busy one both fill the range.
    const sorted = Array.from(strength).sort((a, b) => a - b);
    const ceiling = Math.max(1e-3, sorted[Math.floor(sorted.length * 0.985)]);

    cells = new Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      const v = Math.min(1, strength[i] / ceiling);
      const shaped = Math.pow(v, 1.15);
      let glyph = 0;
      if (shaped > 0.07) {
        const jxx = dirs[i * 3];
        const jyy = dirs[i * 3 + 1];
        const jxy = dirs[i * 3 + 2];
        const trace = jxx + jyy;
        const coherence =
          trace > 0 ? Math.sqrt((jxx - jyy) ** 2 + 4 * jxy * jxy) / trace : 0;
        if (shaped > 0.4 && coherence > 0.75) {
          // Stroke runs perpendicular to the gradient.
          const angle = (Math.atan2(2 * jxy, jxx - jyy) / 2) * (180 / Math.PI);
          const stroke = (angle + 90 + 180) % 180;
          const ch2 =
            stroke < 25 || stroke > 155
              ? EDGE.h
              : stroke < 65
                ? EDGE.down
                : stroke < 115
                  ? EDGE.v
                  : EDGE.up;
          glyph = GLYPHS.indexOf(ch2);
        } else {
          glyph =
            1 + Math.min(RAMP.length - 1, Math.floor(shaped * RAMP.length));
        }
      }
      const noise = hash(i) * 0.22;
      cells[i] = {
        glyph,
        level: Math.min(LEVELS - 1, Math.floor((0.35 + shaped * 0.65) * LEVELS)),
        // Shadows first, highlights last; noise breaks up hard bands.
        start: (1 - dark[i]) * 0.78 + noise,
      };
    }
  }

  function hash(i: number) {
    const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function buildAtlas() {
    atlas = document.createElement("canvas");
    atlas.width = GLYPHS.length * cw;
    atlas.height = LEVELS * ch;
    const a = atlas.getContext("2d");
    if (!a) return;
    a.font = `${Math.round(ch * 0.78)}px ${FONT_STACK}`;
    a.textAlign = "center";
    a.textBaseline = "middle";
    for (let lv = 0; lv < LEVELS; lv++) {
      const k = (lv + 1) / LEVELS;
      a.fillStyle = `rgba(241,240,235,${(0.18 + k * 0.82).toFixed(3)})`;
      for (let g = 1; g < GLYPHS.length; g++) {
        a.fillText(GLYPHS[g], g * cw + cw / 2, lv * ch + ch / 2);
      }
    }
  }

  /* ── layout ───────────────────────────────────────────────────────────── */

  let loaded = false;

  function layout() {
    const rect = canvas.getBoundingClientRect();
    cssW = rect.width;
    cssH = rect.height;
    if (cssW < 2 || cssH < 2) return false;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const cellCss = Math.max(4.5, Math.min(7, cssW / 150));
    cols = Math.max(20, Math.round(cssW / cellCss));
    rows = Math.max(10, Math.round(cssH / (cellCss * 1.8)));
    cw = canvas.width / cols;
    ch = canvas.height / rows;
    analyse();
    buildAtlas();
    return true;
  }

  /* ── render ───────────────────────────────────────────────────────────── */

  function draw() {
    if (!ctx || !atlas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (p >= 1) return;

    const span = CELL_SPAN;
    const scaled = p * (1 + span);
    const ALPHA_STEPS = 8;
    // Bucket cells by their develop amount so fill state changes 8 times a
    // frame, not once per cell.
    const buckets: number[][] = Array.from({ length: ALPHA_STEPS + 1 }, () => []);
    for (let i = 0; i < cells.length; i++) {
      const t = Math.min(1, Math.max(0, (scaled - cells[i].start) / span));
      if (t >= 1) continue;
      buckets[Math.round(t * ALPHA_STEPS)].push(i);
    }

    const cwR = Math.ceil(cw);
    const chR = Math.ceil(ch);
    for (let b = 0; b < ALPHA_STEPS; b++) {
      const list = buckets[b];
      if (list.length === 0) continue;
      const t = b / ALPHA_STEPS;
      // The emulsion clears first, then the glyph fades off it.
      ctx.globalAlpha = 1 - t * t;
      ctx.fillStyle = "#000";
      for (const i of list) {
        const x = Math.floor((i % cols) * cw);
        const y = Math.floor(Math.floor(i / cols) * ch);
        ctx.fillRect(x, y, cwR, chR);
      }
      ctx.globalAlpha = Math.max(0, 1 - t * 1.6);
      if (ctx.globalAlpha <= 0) continue;
      for (const i of list) {
        const cell = cells[i];
        if (cell.glyph === 0) continue;
        const x = (i % cols) * cw;
        const y = Math.floor(i / cols) * ch;
        ctx.drawImage(
          atlas,
          cell.glyph * cw,
          cell.level * ch,
          cw,
          ch,
          x,
          y,
          cw,
          ch,
        );
      }
    }
    ctx.globalAlpha = 1;
  }

  function tick(now: number) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (instant) {
      p = target;
    } else if (target > p) {
      p = Math.min(1, p + dt / DEVELOP_S);
    } else {
      p = Math.max(0, p - dt / WASH_S);
    }
    draw();
    if (p !== target) raf = requestAnimationFrame(tick);
    else last = 0;
  }

  function kick() {
    if (destroyed || !loaded) return;
    if (!raf) raf = requestAnimationFrame(tick);
  }

  const ready = Promise.all([image.decode(), loadMonoFont(fontUrl)]).then(
    () => {
      if (destroyed) return;
      loaded = true;
      if (layout()) draw();
      // The canvas starts as opaque black (CSS) so the print never flashes
      // before the negative is drawn; from here the drawing owns it.
      canvas.style.background = "transparent";
      kick();
    },
  );
  // A broken image leaves the canvas blank; the <img> underneath still shows.
  ready.catch(() => {
    canvas.style.display = "none";
  });

  return {
    ready,
    resize() {
      if (!loaded) return;
      const rect = canvas.getBoundingClientRect();
      if (Math.abs(rect.width - cssW) < 1 && Math.abs(rect.height - cssH) < 1) {
        return;
      }
      if (layout()) draw();
    },
    setTarget(next) {
      target = next;
      kick();
    },
    setInstant(value) {
      instant = value;
      kick();
    },
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      atlas = null;
      cells = [];
    },
  };
}
