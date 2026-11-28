import Link from "next/link";
import type { ReactNode } from "react";
import type { QuestionLink } from "../../../lib/atlas/load";
import type { SearchDoc } from "../../../lib/atlas/search";
import type { Journey, Layer } from "../../../lib/atlas/types";
import { formatDuration, formatFailureDomain, formatIncidentDate } from "../../../lib/failure-domains";
import type { FeaturedIncident } from "../../../lib/featured";
import { LayerGrid } from "../atlas/LayerGrid";
import { buttonClass, cardClass } from "../ui";
import { BranchingJourneyWidget, type BranchingJourneyPreview } from "./BranchingJourneyWidget";
import { GraphSpotlight } from "./GraphSpotlight";
import { HeroSearch } from "./HeroSearch";
import { StartHereTabs } from "./StartHereTabs";

export const HEADLINE = "Navigate Architecture Decisions. Understand the Tradeoffs. Build Better Systems.";
export const HERO_SENTENCE =
  "A decision-centric knowledge platform for engineers and architects navigating cloud infrastructure, distributed systems, reliability, performance, security, and platform engineering.";

export const PRIMARY_CTA = { label: "Explore Architecture Decisions", href: "/decisions/" } as const;
export const SECONDARY_CTA = { label: "Open the Knowledge Graph", href: "/graph/" } as const;

export const HERO_INLINE_LINKS: ReadonlyArray<{ label: string; href: string }> = [
  { label: "Browse Technologies", href: "/technologies/" },
  { label: "Explore Failure Patterns", href: "/failure-patterns/" },
  { label: "Try the Incident Simulator", href: "/simulator/" },
];

export interface HomeStats {
  entities: number;
  decisions: number;
  failurePatterns: number;
  relations: number;
  domains: number;
}

export interface HomeViewProps {
  questions: QuestionLink[];
  journeys: Journey[];
  featuredJourney: BranchingJourneyPreview | null;
  layers: Layer[];
  layerCounts: Record<string, number>;
  featured: FeaturedIncident[];
  searchDocs: SearchDoc[];
  stats: HomeStats;
}

export function HomeView({
  questions,
  journeys,
  featuredJourney,
  layers,
  layerCounts,
  featured,
  searchDocs,
  stats,
}: HomeViewProps): ReactNode {
  return (
    <>
      <section aria-labelledby="hero-heading" className="hero-backdrop rounded-2xl border border-line px-5 py-8 sm:px-8 sm:py-10">
        <h1 id="hero-heading" className="m-0 max-w-4xl text-3xl font-bold tracking-tight sm:text-4xl">
          {HEADLINE}
        </h1>
        <p className="mt-3 mb-0 max-w-3xl text-base text-muted sm:text-lg">{HERO_SENTENCE}</p>

        <HeroSearch docs={searchDocs} />

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href={PRIMARY_CTA.href} className={buttonClass("primary", "px-5 py-2.5 text-sm sm:text-base")}>
            {PRIMARY_CTA.label}{ /*<span aria-hidden="true">→</span>*/}
          </Link>
          <Link href={SECONDARY_CTA.href} className={buttonClass("secondary", "px-5 py-2.5 text-sm sm:text-base")}>
            {SECONDARY_CTA.label}
          </Link>
        </div>

        <ul className="mt-4 m-0 flex list-none flex-wrap items-center gap-x-5 gap-y-1.5 p-0 text-sm">
          {HERO_INLINE_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="font-medium text-accent underline-offset-4 hover:underline">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <dl className="mt-7 mb-0 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm sm:flex sm:flex-wrap sm:gap-8">
          <div>
            <dt className="text-muted">Core Topics</dt>
            <dd className="m-0 font-mono text-lg font-semibold text-fg">{stats.entities}</dd>
          </div>
          <div>
            <dt className="text-muted">Decisions &amp; Comparisons</dt>
            <dd className="m-0 font-mono text-lg font-semibold text-fg">{stats.decisions}</dd>
          </div>
          <div>
            <dt className="text-muted">Failure Patterns</dt>
            <dd className="m-0 font-mono text-lg font-semibold text-fg">{stats.failurePatterns}</dd>
          </div>
          <div>
            <dt className="text-muted">Graph Edges</dt>
            <dd className="m-0 font-mono text-lg font-semibold text-fg">{stats.relations}</dd>
          </div>
        </dl>
      </section>

      <StartHereTabs questions={questions} journeys={journeys} />

      {featuredJourney ? <BranchingJourneyWidget preview={featuredJourney} /> : null}

      <section aria-labelledby="domains-heading" className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="domains-heading" className="m-0 text-2xl font-semibold tracking-tight">
              Explore by Domain
            </h2>
            <p className="mt-1 mb-0 text-sm text-muted">
              Architectural domains separated cleanly from cross-cutting disciplines and decision tools.
            </p>
          </div>
          <Link href="/domains/" className="text-sm font-medium text-accent underline-offset-4 hover:underline">
            View full domain directory →
          </Link>
        </div>
        <LayerGrid layers={layers} counts={layerCounts} />
      </section>

      <GraphSpotlight entityCount={stats.entities} relationCount={stats.relations} />

      {featured.length > 0 ? (
        <section aria-labelledby="featured-heading" className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="featured-heading" className="m-0 text-2xl font-semibold tracking-tight">
                Learn from real incidents
              </h2>
              <p className="mt-1 mb-0 text-sm text-muted">
                Source-cited postmortems from the OpsAtlas incident library. Practice the same decisions in the{" "}
                <Link href="/simulator/" className="text-accent">
                  simulator
                </Link>
                .
              </p>
            </div>
            <Link href="/incidents/" className="text-sm font-medium text-accent underline-offset-4 hover:underline">
              Browse all incidents →
            </Link>
          </div>

          <ul className="mt-5 m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((i) => {
              const dateLabel = formatIncidentDate(i.incidentDate);
              const impactLabel = i.impactSummary ?? formatDuration(i.durationMinutes);
              const domainLabel = formatFailureDomain(i.failureDomain);
              return (
                <li
                  key={i.slug}
                  data-testid="featured-item"
                  className={cardClass(false, "flex flex-col justify-between bg-surface")}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                      <span className="font-medium text-fg">
                        <span className="sr-only">Provider: </span>
                        {i.org}
                      </span>
                      <time dateTime={i.incidentDate} className="font-mono">
                        {dateLabel}
                      </time>
                    </div>

                    <h3 className="mt-2 mb-0 text-base font-semibold">
                      <Link
                        href={`/incidents/${i.slug}/`}
                        className="text-fg underline-offset-4 hover:text-accent hover:underline"
                      >
                        {i.title}
                      </Link>
                    </h3>

                    {impactLabel ? (
                      <p className="mt-2 mb-0 text-xs text-muted">{impactLabel}</p>
                    ) : null}

                    <div className="mt-3">
                      <span className="sr-only">Failure domain: </span>
                      <Link
                        href={`/incidents/?domain=${encodeURIComponent(i.failureDomain)}`}
                        className="inline-flex items-center rounded-full border border-border bg-bg px-2.5 py-0.5 text-xs font-medium text-fg no-underline transition hover:border-accent hover:bg-accent-soft hover:text-accent"
                      >
                        {domainLabel}
                      </Link>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-xs font-semibold">
                    <Link href={`/incidents/${i.slug}/`} className="text-accent underline-offset-4 hover:underline">
                      Read Postmortem →
                    </Link>
                    {i.simulatorScenarioId ? (
                      <Link
                        href={`/simulator/${i.simulatorScenarioId}/brief/`}
                        className="rounded-md bg-accent-soft px-2.5 py-1 text-accent no-underline hover:bg-accent hover:text-white"
                      >
                        Play in Simulator
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </>
  );
}
