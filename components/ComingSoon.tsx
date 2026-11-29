import Image from "next/image";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { comingSoon, site, whatsapp } from "@/lib/data/site";

/**
 * Holding page. Pure server component + CSS keyframes (app/globals.css) —
 * no client JS. The mark loops: a slow breath on the base image, plus a band
 * of light that travels along its hairlines (a gradient masked by the logo).
 */
export function ComingSoon() {
  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-6 py-16 text-center">
      {/* Soft halo behind the mark */}
      <div aria-hidden="true" className="cs-halo pointer-events-none absolute top-[38%] left-1/2" />

      <p className="eyebrow cs-rise relative [animation-delay:0.1s]">
        <span className="text-white/80">{site.wordmark}</span>
        <span className="mx-3 text-white/25">—</span>
        {comingSoon.eyebrow}
      </p>

      <div className="cs-mark cs-rise relative mt-10 w-[min(82vw,560px)] [animation-delay:0.2s]">
        <div className="cs-float relative aspect-[768/360]">
          <Image
            src="/brand/newlg.webp"
            alt={`${site.name} logo`}
            fill
            loading="eager"
            fetchPriority="high"
            unoptimized
            sizes="(max-width: 683px) 82vw, 560px"
            className="cs-breathe object-cover"
          />
          <div aria-hidden="true" className="cs-sheen absolute inset-0">
            <div className="cs-sheen-band" />
          </div>
        </div>
      </div>

      <h1 className="cs-rise relative mt-6 font-display font-medium tracking-[-0.04em] text-white [animation-delay:0.35s]">
        <span className="block text-[clamp(4rem,2rem+8vw,9.5rem)] leading-[0.9]">{comingSoon.headline[0]}</span>
        <span className="mt-3 block text-[clamp(1.4rem,1rem+2vw,3rem)] leading-[1.1] font-light tracking-[-0.03em] text-white/50">
          {comingSoon.headline[1]}
        </span>
      </h1>

      <div className="cs-rise relative mt-14 flex flex-col items-center [animation-delay:0.5s]">
        <p className="eyebrow">{comingSoon.contactLabel}</p>
        <ul className="mt-5 flex flex-col items-center gap-3 sm:flex-row">
          {whatsapp.map((contact) => (
            <li key={contact.href}>
              <a
                href={contact.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Chat with ${site.name} on WhatsApp at ${contact.number}`}
                className="group inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/[0.04] px-6 py-3.5 font-display text-[0.95rem] font-medium tracking-[-0.005em] text-white tabular-nums transition-[background-color,border-color,color] duration-300 hover:border-white hover:bg-white hover:text-black"
              >
                <WhatsAppIcon className="h-4 w-4 text-white/60 transition-colors duration-300 group-hover:text-black" />
                {contact.number}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
