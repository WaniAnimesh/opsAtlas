import type { Metadata } from "next";
import type { ReactNode } from "react";
import { entitiesInLayer, getAtlas } from "../../lib/atlas/load";
import { CrossFilterExplorer } from "../components/atlas/CrossFilterExplorer";
import { LayerGrid } from "../components/atlas/LayerGrid";
import { Breadcrumbs, PageHeader } from "../components/atlas/primitives";
import { GraphSpotlight } from "../components/home/GraphSpotlight";

export const metadata: Metadata = {
  title: "Domains & Knowledge Collections",
  description:
    "Browse the Decision Atlas by architectural domain, cross-cutting discipline, or artifact type — from Compute and Databases to AI Infrastructure and Failure Patterns.",
  alternates: { canonical: "/domains/" },
  openGraph: {
    title: "Domains & Knowledge Collections | OpsAtlas",
    description: "Browse OpsAtlas by architectural domain, cross-cutting discipline, or artifact type.",
    url: "/domains/",
  },
};

export default function DomainsIndex(): ReactNode {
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
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Domains" }]} />
      <PageHeader
        title="Domains"
        lead="Architectural domains separated cleanly from cross-cutting disciplines and decision artifacts. Filter across both axes below."
      />
      <LayerGrid layers={atlas.layers} counts={counts} />

      <section aria-labelledby="cross-filter-h" className="mt-14">
        <h2 id="cross-filter-h" className="m-0 text-xl font-semibold">
          Cross-Filter: Domain × Artifact Type
        </h2>
        <p className="mt-1 mb-0 text-sm text-muted">
          Combine any architectural domain with one or more artifact types (e.g., Failure Patterns and Case Studies in Databases).
        </p>
        <CrossFilterExplorer items={crossItems} domains={domainsOnly} />
      </section>

      <GraphSpotlight entityCount={atlas.entities.length} relationCount={atlas.graph.edges.length} />
    </>
  );
}
