import type { Dictionary } from "@/lib/content";
import { whatsapp } from "@/lib/data/site";
import { EclipseAscii } from "@/components/eclipse/EclipseAscii";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { wrap } from "./wrap";
import { cn } from "@/lib/utils";

export function Hero({ t }: { t: Dictionary }) {
  return (
    <section className="relative flex min-h-[38rem] h-svh flex-col justify-end overflow-hidden">
      <EclipseAscii
        label={t.hero.artLabel}
        className="absolute! inset-0 z-0"
        landscape={{ y: 0.34, width: 0.46, height: 0.3 }}
        portrait={{ y: 0.33, width: 0.94, height: 0.28 }}
      />
      {/* Keeps the copy legible over drifting dust. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-1/2 bg-linear-to-t from-void via-void/80 to-transparent"
      />
      <div className={cn(wrap, "pointer-events-none relative z-10 pb-14 sm:pb-20")}>
        <h1 className="max-w-[22ch] text-h1">{t.hero.title}</h1>
        <p className="mt-6 max-w-[46ch] text-lead text-fixer">{t.hero.body}</p>
        <div className="pointer-events-auto mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
          <a
            href={whatsapp.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center gap-2.5 rounded-full bg-print px-6 font-normal text-void transition-opacity hover:opacity-85"
          >
            <WhatsAppIcon className="size-5" />
            {t.hero.whatsapp}
          </a>
          <a href="#contact" className="link-underline py-2">
            {t.hero.write}
          </a>
        </div>
      </div>
    </section>
  );
}
