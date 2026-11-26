import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { entitiesInLayer, entitiesOfType, entryQuestionLinks, getAtlas } from "../../lib/atlas/load";
import { TYPE_META, TYPE_ORDER } from "../../lib/atlas/meta";
import { CrossFilterExplorer } from "../components/atlas/CrossFilterExplorer";
import { JourneyList } from "../components/atlas/JourneyList";
import { LayerGrid } from "../components/atlas/LayerGrid";
import { Breadcrumbs, PageHeader, TypeBadge } from "../components/atlas/primitives";
import { QuestionList } from "../components/atlas/QuestionList";

export const metadata: Metadata = {
  title: "Explore",
  description: "Start from an engineering problem and follow the decisions, tradeoffs, and failure patterns it leads to.",
  alternates: { canonical: "/explore/" },
  openGraph: {
    title: "Explore | OpsAtlas Decision Atlas",
    description: "Start from an engineering problem and follow branching decision journeys or filter by domain and artifact type.",
    url: "/explore/",
  },
};

export default function ExplorePage(): ReactNode {
  const atlas = getAtlas();
  const counts = Object.fromEntries(atlas.layers.map((l) => [l.id, entitiesInLayer(l.id).length]));
  const domainsOnly = atlas.layers
    .filter((l) => l.axis === "domain")
    .map((l) => ({ id: l.id, title: l.title }));
  const crossItems = atlas.entities.map((e) => ({
    id: e.id,
    title: e.title,
    type: e.type,
    description: e.description,
    ...(e.question ? { question: e.question } : {}),
    domains: [e.layer, ...(e.secondaryLayers ?? [])],
  }));

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Explore" }]} />
      <PageHeader
        title="Explore"
        lead="Start from the problem you have. Each journey explains why one decision leads to the next — and when to stop before adding unnecessary complexity."
      />

      <section aria-labelledby="journeys-h" id="journeys">
        <h2 id="journeys-h" className="m-0 text-xl font-semibold">
          Start from a system symptom
        </h2>
        <JourneyList journeys={atlas.journeys} />
      </section>

      <section aria-labelledby="questions-h" className="mt-10">
        <h2 id="questions-h" className="m-0 text-xl font-semibold">
          Common architecture questions
        </h2>
        <QuestionList links={entryQuestionLinks()} />
      </section>

      <section aria-labelledby="cross-h" className="mt-10">
        <h2 id="cross-h" className="m-0 text-xl font-semibold">
          Filter by Domain × Artifact Type
        </h2>
        <CrossFilterExplorer items={crossItems} domains={domainsOnly} />
      </section>

      <section aria-labelledby="types-h" className="mt-10">
        <h2 id="types-h" className="m-0 text-xl font-semibold">
          Browse by artifact type
        </h2>
        <ul className="mt-3 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {TYPE_ORDER.map((t) => (
            <li key={t} className="rounded-xl border border-line bg-surface p-4">
              <TypeBadge type={t} />
              <h3 className="mt-2 mb-0 text-base font-semibold">
                <Link href={`/${TYPE_META[t].section}/`} className="text-accent underline-offset-4 hover:underline">
                  {TYPE_META[t].plural}
                </Link>{" "}
                <span className="text-sm font-normal text-muted">({entitiesOfType(t).length})</span>
              </h3>
              <p className="mt-1 mb-0 text-sm text-muted">{TYPE_META[t].blurb}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="layers-h" className="mt-10">
        <h2 id="layers-h" className="m-0 text-xl font-semibold">
          Browse by domain
        </h2>
        <LayerGrid layers={atlas.layers} counts={counts} />
      </section>
    </>
  );
}
