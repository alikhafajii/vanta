"use client";

import { useEffect, useRef } from "react";
import { createEclipse, type MarkPlacement } from "./engine";

type EclipseAsciiProps = {
  /** Accessible description of the artwork. */
  label: string;
  className?: string;
  /** White-on-transparent mark to rasterise. */
  src?: string;
  /** Monospace font for the glyphs (falls back to the system stack). */
  fontUrl?: string;
  /** Mark placement for wide and tall containers. Omit for the centred default. */
  landscape?: MarkPlacement;
  portrait?: MarkPlacement;
};

/** Frame budget before the grid is coarsened once (ms of engine work). */
const SLOW_FRAME_MS = 9;

/**
 * The VANTA mark as a living ASCII eclipse. Fills its parent; give the parent
 * a size. Pauses off-screen, honours prefers-reduced-motion (renders one
 * settled frame), and coarsens its grid once if a device can't keep up.
 * Click or tap sends a pulse; scrolling the hero away pours the dust inward.
 */
export function EclipseAscii({
  label,
  className = "",
  src = "/brand/newlg.webp",
  fontUrl = "/fonts/eclipse-mono.woff2",
  landscape,
  portrait,
}: EclipseAsciiProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);

  // Placement arrives as fresh objects; key it by value so the engine isn't rebuilt needlessly.
  const placementKey = JSON.stringify({ landscape, portrait });

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const glow = glowRef.current;
    if (!wrap || !canvas || !glow) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const placement = JSON.parse(placementKey) as { landscape?: MarkPlacement; portrait?: MarkPlacement };
    const engine = createEclipse({ canvas, glow, src, fontUrl, placement, reducedMotion: motion.matches });

    let raf = 0;
    let visible = true;
    let ready = false;
    let elapsed = 0;
    let last = 0;
    let slowFrames = 0;
    let sampled = 0;
    let coarsened = false;

    const tick = (now: number) => {
      raf = 0;
      // Accumulate clamped deltas so a paused intro resumes where it was.
      elapsed += last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const cost = engine.frame(elapsed);

      if (!coarsened && sampled < 90) {
        sampled++;
        if (cost > SLOW_FRAME_MS) slowFrames++;
        if (sampled === 90 && slowFrames > 45) {
          coarsened = true;
          engine.coarsen(1.3);
        }
      }
      schedule();
    };

    function schedule() {
      if (raf || !ready || !visible) return;
      if (motion.matches) {
        engine.frame(0);
        return;
      }
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }

    const resize = () => {
      const { width, height } = wrap.getBoundingClientRect();
      engine.resize(width, height, Math.min(window.devicePixelRatio || 1, 2));
      if (ready && (motion.matches || !raf)) engine.frame(elapsed);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else stop();
    });
    io.observe(wrap);

    const onMove = (event: PointerEvent) => {
      const rect = wrap.getBoundingClientRect();
      engine.setPointer(event.clientX - rect.left, event.clientY - rect.top);
    };
    const onLeave = () => engine.setPointer(null);
    const onDown = (event: PointerEvent) => {
      const rect = wrap.getBoundingClientRect();
      engine.pulse(event.clientX - rect.left, event.clientY - rect.top);
    };
    const onScroll = () => {
      const rect = wrap.getBoundingClientRect();
      engine.setScroll(rect.height ? -rect.top / rect.height : 0);
    };
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerleave", onLeave);
    wrap.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const onMotionChange = () => {
      engine.setReducedMotion(motion.matches);
      stop();
      schedule();
    };
    motion.addEventListener("change", onMotionChange);

    engine.ready.then(
      () => {
        ready = true;
        resize();
        schedule();
      },
      () => {
        // Mark failed to decode: leave the black field; nothing else depends on it.
      },
    );

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onScroll);
      motion.removeEventListener("change", onMotionChange);
      engine.destroy();
    };
  }, [src, fontUrl, placementKey]);

  return (
    <div ref={wrapRef} role="img" aria-label={label} className={`relative overflow-hidden bg-black ${className}`}>
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />
      <canvas
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 block opacity-50 mix-blend-screen"
      />
    </div>
  );
}
