import type { Dictionary } from "@/lib/content";
import { inProgress, liveProjects, SHOT } from "@/lib/data/projects";
import { DevelopPlate } from "@/components/darkroom/DevelopPlate";
import { wrap } from "./wrap";
import { cn } from "@/lib/utils";

export function Work({ t }: { t: Dictionary }) {
  return (
    <section id="work" aria-labelledby="work-title" className="py-24 sm:py-36">
      <div className={wrap}>
        <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
          <h2 id="work-title" className="text-h2 lg:col-span-7">
            {t.work.title}
          </h2>
          <p className="max-w-[44ch] text-small text-fixer lg:col-span-5">
            <span className="hint-hover">{t.work.hintHover}</span>
            <span className="hint-scroll">{t.work.hintScroll}</span>
          </p>
        </div>

        <div className="mt-14 space-y-20 sm:mt-20 sm:space-y-28">
          {liveProjects.map((project) => {
            const copy = t.projects[project.slug];
            return (
              <DevelopPlate
                key={project.slug}
                src={project.image}
                alt={`${t.work.shotAlt} ${copy.name}`}
                width={SHOT.width}
                height={SHOT.height}
                className="grid gap-7 lg:grid-cols-12 lg:gap-10"
                plateClassName="lg:col-span-8 rounded-[3px]"
              >
                <div className="flex flex-col lg:col-span-4 lg:justify-end">
                  <h3 className="text-h3">{copy.name}</h3>
                  <p className="mt-1 text-small text-fixer">{copy.sector}</p>
                  <p className="mt-5 max-w-[52ch]">{copy.summary}</p>
                  {copy.facts.length > 0 && (
                    <ul className="mt-5 border-t border-graphite text-small">
                      {copy.facts.map((fact) => (
                        <li key={fact} className="border-b border-graphite py-2.5 text-fixer">
                          {fact}
                        </li>
                      ))}
                    </ul>
                  )}
                  <a
                    href={project.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-underline mt-6 self-start py-1"
                  >
                    {t.work.visit} <span dir="ltr">{project.host}</span>
                  </a>
                </div>
              </DevelopPlate>
            );
          })}
        </div>

        <div className="mt-24 grid gap-6 border-t border-graphite pt-10 sm:mt-32 lg:grid-cols-12">
          <h3 className="text-h3 lg:col-span-4">{t.work.inProgressTitle}</h3>
          <ul className="grid gap-8 sm:grid-cols-2 lg:col-span-8">
            {inProgress.map((slug) => {
              const copy = t.projects[slug];
              return (
                <li key={slug}>
                  <p className="font-normal">{copy.name}</p>
                  <p className="text-small text-fixer">{copy.sector}</p>
                  <p className={cn("mt-3 max-w-[52ch] text-small")}>{copy.summary}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
