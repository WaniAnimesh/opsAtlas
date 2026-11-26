import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { listIncidents, toIncidentSummary } from "../../lib/content";
import { AtlasBrowser } from "../atlas/components/AtlasBrowser";
import { Breadcrumbs, PageHeader } from "../components/atlas/primitives";

export const metadata: Metadata = {
  title: "Incident Library",
  description: "Source-cited real-world cloud incidents, postmortem timelines, causal factors, and linked architecture decisions.",
  alternates: { canonical: "/incidents/" },
  openGraph: {
    title: "Incident Library | OpsAtlas",
    description: "Source-cited real-world cloud incidents, postmortem timelines, and lessons learned.",
    url: "/incidents/",
  },
};

export default function IncidentsPage(): ReactNode {
  const incidents = listIncidents().map(toIncidentSummary);
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Incidents" }]} />
      <PageHeader
        title="Incident Library"
        lead="Source-cited postmortems of real production outages, tagged by failure domain and linked to the architecture decisions behind them."
      />
      <Suspense fallback={<p className="text-muted">Loading incidents…</p>}>
        <AtlasBrowser incidents={incidents} />
      </Suspense>
    </>
  );
}
