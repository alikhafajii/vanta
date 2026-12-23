import Link from "next/link";
import { EclipseAscii } from "@/components/eclipse/EclipseAscii";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { hero, whatsapp } from "@/lib/data/site";

/**
 * Hero — the ASCII eclipse fills the stage; one line of display type and two
 * CTAs sit in the field above the mark.
 *
 * Layering: eclipse canvas (z-0) → navbar legibility fade (z-10) → copy (z-20).
 * The copy is server-rendered and never waits on the canvas, so LCP is text.
 * The copy layer ignores the pointer except on its buttons, so the eclipse
 * still reacts to the cursor and to taps around the words.
 */
export function Hero() {
  return (
    <section id="top" className="relative isolate h-svh min-h-[560px] overflow-hidden bg-black">
      <EclipseAscii
        label={hero.artLabel}
        className="absolute! inset-0 z-0"
        landscape={{ y: 0.7, width: 0.56, height: 0.36 }}
        portrait={{ y: 0.72, width: 0.94, height: 0.3 }}
      />

      {/* Ambient top fade keeps the fixed navbar legible over the dust */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-40 bg-linear-to-b from-black/85 via-black/35 to-transparent"
      />

      <div className="pointer-events-none absolute inset-x-0 top-17 bottom-[50%] z-20 flex flex-col items-center justify-center px-6 text-center">
        <h1 className="max-w-[22ch] text-[clamp(2.5rem,1.2rem+5.4vw,5.25rem)] leading-[1.02] font-medium tracking-[-0.035em] text-balance text-white">
          {hero.headlineLead} <span className="emphasis text-white/95">{hero.headlineEmphasis}</span>
        </h1>

        <p className="mt-6 max-w-[50ch] text-[0.95rem] leading-[1.65] tracking-[-0.005em] text-balance text-white/60 sm:text-base">
          {hero.body}
        </p>

        <div className="pointer-events-auto mt-9 flex flex-col items-center gap-3 sm:flex-row">
          <Link
            href="/start-project"
            className="group inline-flex items-center gap-2.5 rounded-full border border-white bg-white px-7 py-3.5 font-display text-sm font-medium tracking-[-0.01em] text-black transition-[background-color,box-shadow] duration-300 hover:shadow-[0_0_36px_-4px_rgba(255,255,255,0.45)]"
          >
            <span>{hero.primaryCta}</span>
            <ArrowIcon className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
          <a
            href={whatsapp.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${hero.whatsappCta} at ${whatsapp.number}`}
            className="group inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-black/40 px-7 py-3.5 font-display text-sm font-medium tracking-[-0.01em] text-white backdrop-blur-md transition-[background-color,border-color,color] duration-300 hover:border-white hover:bg-white hover:text-black"
          >
            <WhatsAppIcon className="h-4 w-4 text-white/70 transition-colors duration-300 group-hover:text-black" />
            <span>{hero.whatsappCta}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
