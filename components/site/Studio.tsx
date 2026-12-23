import type { Dictionary } from "@/lib/content";
import { founders } from "@/lib/data/site";
import { wrap } from "./wrap";
import { cn } from "@/lib/utils";

export function Studio({ t }: { t: Dictionary }) {
  return (
    <section id="studio" aria-labelledby="studio-title" className="py-24 sm:py-36">
      <div className={cn(wrap, "grid gap-12 lg:grid-cols-12 lg:gap-10")}>
        <div className="lg:col-span-6">
          <h2 id="studio-title" className="text-h2">
            {t.studio.title}
          </h2>
          <p className="mt-7 max-w-[52ch] text-lead text-fixer">{t.studio.body}</p>
        </div>
        <ul className="border-t border-graphite lg:col-span-5 lg:col-start-8 lg:self-end">
          {founders.map((founder) => {
            const person = t.studio.founders[founder.id];
            return (
              <li key={founder.id} className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b border-graphite py-6">
                <div className="me-auto">
                  <p className="text-h3">{person.name}</p>
                  <p className="text-small text-fixer">{person.role}</p>
                </div>
                <a
                  href={founder.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-underline text-small"
                >
                  {t.studio.portfolio}
                  <span className="sr-only">, {person.name}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
