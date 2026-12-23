import type { Dictionary } from "@/lib/content";
import { site } from "@/lib/data/site";
import { Wordmark } from "@/components/ui/Wordmark";
import { wrap } from "./wrap";
import { cn } from "@/lib/utils";

export function Footer({ t }: { t: Dictionary }) {
  return (
    <footer className="border-t border-graphite">
      <div className={cn(wrap, "flex flex-wrap items-center gap-x-8 gap-y-4 py-10 text-small text-fixer")}>
        <Wordmark className="h-3 text-print" strokeWidth={3} title="Vanta" />
        <p className="me-auto">
          © {new Date().getFullYear()} {t.footer.rights}, {t.footer.location}
        </p>
        <a href={site.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-print">
          {t.footer.instagram}
        </a>
        <a href={`mailto:${site.email}`} className="hover:text-print">
          {site.email}
        </a>
      </div>
    </footer>
  );
}
