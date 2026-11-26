import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { listIncidents, toIncidentSummary } from "../../lib/content";
import { AtlasBrowser } from "./components/AtlasBrowser";

export const metadata: Metadata = {
  title: "Incident Library",
  description: "Browse real-world incidents and the lessons they teach.",
  alternates: { canonical: "/incidents/" },
};

export default function AtlasPage(): ReactNode {
  // Runs at build time (static export); content is read from disk.
  const incidents = listIncidents().map(toIncidentSummary);
  return (
    <>
      <h1 className="mt-0 text-3xl font-semibold">Incident Library</h1>
      <Suspense fallback={<p className="text-muted">Loading incidents…</p>}>
        <AtlasBrowser incidents={incidents} />
      </Suspense>
    </>
  );
}
