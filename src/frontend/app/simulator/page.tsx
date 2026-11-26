import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Breadcrumbs, PageHeader } from "../components/atlas/primitives";
import { ScenarioCatalog } from "./components/ScenarioCatalog";

export const metadata: Metadata = {
  title: "Incident Simulator",
  description:
    "Practice diagnosing real-world cloud outages in a deterministic branching simulator with evidence gathering, tradeoffs, and 6-dimension debriefs.",
  alternates: { canonical: "/simulator/" },
  openGraph: {
    title: "Incident Simulator | OpsAtlas",
    description: "Simulate real cloud architecture incidents, request telemetry, choose mitigations, and review a 6-dimension debrief.",
    url: "/simulator/",
  },
};

export default function SimulatorPage(): ReactNode {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Simulator" }]} />
      <PageHeader
        title="Incident Simulator"
        lead="Practice diagnosing real-world cloud outages. Every evidence request and mitigation costs simulated time and branches the live system state."
      />
      <ScenarioCatalog />
    </>
  );
}
