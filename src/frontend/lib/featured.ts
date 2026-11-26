/** Build-time (server-only): the incidents featured on the home page. */
import { getIncidentsDir, listIncidents } from "./content";
import { findScenarioForIncident } from "./scenario-files";

export interface FeaturedIncident {
  slug: string;
  title: string;
  org: string;
  failureDomain: string;
  incidentDate: string;
  durationMinutes?: number;
  impactSummary?: string;
  simulatorScenarioId?: string;
}

export const MAX_FEATURED = 6;

/** Up to MAX_FEATURED valid incidents with a failure domain, newest first. */
export function getFeaturedIncidents(dir: string = getIncidentsDir()): FeaturedIncident[] {
  return listIncidents(dir)
    .filter((i) => i.failure_domain.length > 0)
    .slice(0, MAX_FEATURED)
    .map((i) => {
      const scenarioId = i.simulator_scenario_id ?? findScenarioForIncident(i.slug)?.id;
      return {
        slug: i.slug,
        title: i.title,
        org: i.org,
        failureDomain: i.failure_domain,
        incidentDate: i.incident_date,
        ...(i.duration_minutes !== undefined ? { durationMinutes: i.duration_minutes } : {}),
        ...(i.impact_summary ? { impactSummary: i.impact_summary } : {}),
        ...(scenarioId ? { simulatorScenarioId: scenarioId } : {}),
      };
    });
}
