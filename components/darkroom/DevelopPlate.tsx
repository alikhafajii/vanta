"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createDevelop, type Develop } from "./develop";
import { cn } from "@/lib/utils";

const FINE_POINTER = "(hover: hover) and (pointer: fine)";
const REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * One piece of work. The screenshot starts as an ASCII negative and develops
 * into the real image: on hover or keyboard focus anywhere in the row with a
 * mouse, or once it reaches the middle of the screen on touch devices.
 *
 * Without JS the canvas never draws and stays hidden (see the noscript rule
 * in the root layout), so the plain screenshot shows.
 */
export function DevelopPlate({
  src,
  alt,
  width,
  height,
  className,
  plateClassName,
  children,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  plateClassName?: string;
  children: ReactNode;
}) {
  const rowRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const row = rowRef.current;
    const canvas = canvasRef.current;
    if (!row || !canvas) return;

    const reduced = window.matchMedia(REDUCED);
    const fine = window.matchMedia(FINE_POINTER);
    let engine: Develop | null = null;
    let hovering = false;
    let focused = false;
    let developedByScroll = false;

    const sync = () => {
      if (!engine) return;
      const on = fine.matches ? hovering || focused : developedByScroll || focused;
      engine.setTarget(on ? 1 : 0);
    };

    // Build the engine only when the plate is near the viewport.
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || engine) return;
        engine = createDevelop({
          canvas,
          src,
          fontUrl: "/fonts/eclipse-mono.woff2",
          instant: reduced.matches,
        });
        near.disconnect();
        sync();
      },
      { rootMargin: "50% 0px" },
    );
    near.observe(canvas);

    // Touch: develop once the plate crosses the middle band of the screen.
    // A developed print stays developed.
    const middle = new IntersectionObserver(
      (entries) => {
        if (fine.matches) return;
        if (entries.some((e) => e.isIntersecting)) {
          developedByScroll = true;
          middle.disconnect();
          sync();
        }
      },
      { rootMargin: "-38% 0px -38% 0px" },
    );
    middle.observe(canvas);

    const enter = () => {
      hovering = true;
      sync();
    };
    const leave = () => {
      hovering = false;
      sync();
    };
    const focusIn = () => {
      focused = true;
      sync();
    };
    const focusOut = (e: FocusEvent) => {
      if (row.contains(e.relatedTarget as Node | null)) return;
      focused = false;
      sync();
    };
    const onReduced = () => engine?.setInstant(reduced.matches);
    const resize = new ResizeObserver(() => engine?.resize());

    row.addEventListener("pointerenter", enter);
    row.addEventListener("pointerleave", leave);
    row.addEventListener("focusin", focusIn);
    row.addEventListener("focusout", focusOut);
    reduced.addEventListener("change", onReduced);
    fine.addEventListener("change", sync);
    resize.observe(canvas);

    return () => {
      near.disconnect();
      middle.disconnect();
      resize.disconnect();
      row.removeEventListener("pointerenter", enter);
      row.removeEventListener("pointerleave", leave);
      row.removeEventListener("focusin", focusIn);
      row.removeEventListener("focusout", focusOut);
      reduced.removeEventListener("change", onReduced);
      fine.removeEventListener("change", sync);
      engine?.destroy();
    };
  }, [src]);

  return (
    <article ref={rowRef} className={className}>
      <div
        className={cn("relative overflow-hidden bg-black", plateClassName)}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the canvas reveals this exact bitmap; next/image would swap in a different one */}
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="darkroom-canvas pointer-events-none absolute inset-0 size-full"
        />
      </div>
      {children}
    </article>
  );
}
