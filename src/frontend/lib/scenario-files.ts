/**
 * Build-time (server-only) readers for content/scenarios/*.json. Uses node:fs,
 * so import it only from server components and static-param generators.
 *
 * Scenarios are identified by the `id` embedded in each file, never by file
 * name. A scenario id may appear in several files (one per published version).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { getIncidentBySlug } from "./content";

export const SCENARIO_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

export function getScenariosDir(): string {
  return path.resolve(process.cwd(), "../../content/scenarios");
}

/** Raw fields read from a scenario file; everything is unvalidated except `id`. */
interface ScenarioFile {
  id: string;
  title?: unknown;
  objective?: unknown;
  difficulty?: unknown;
  est_duration_min?: unknown;
  time_limit_min?: unknown;
  incident_slug?: unknown;
  skill_tags?: unknown;
  version?: unknown;
  definition?: {
    initial_state_id?: string;
    states?: Record<string, { active_alerts?: string[]; customer_impact?: string }>;
  };
}

/** Parses every *.json in `dir` (sorted by file name), skipping unreadable files and invalid ids. */
function readScenarioFiles(dir: string): ScenarioFile[] {
  let names: string[];
  try {
    names = readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return [];
  }
  const files: ScenarioFile[] = [];
  for (const name of names) {
    try {
      const parsed = JSON.parse(readFileSync(path.join(dir, name), "utf8")) as Partial<ScenarioFile> | null;
      if (typeof parsed?.id === "string" && SCENARIO_ID_PATTERN.test(parsed.id)) {
        files.push(parsed as ScenarioFile);
      }
    } catch {
      // Malformed files are reported by `npm run validate-content`; skip them here.
    }
  }
  return files;
}

/** Distinct embedded scenario ids, in file-name order. */
export function readScenarioIds(dir: string = getScenariosDir()): string[] {
  return [...new Set(readScenarioFiles(dir).map((f) => f.id))];
}

/** `generateStaticParams` for every /simulator/[id]/... route. */
export function scenarioStaticParams(): { id: string }[] {
  return readScenarioIds().map((id) => ({ id }));
}

export interface LinkedScenario {
  id: string;
  title: string;
}

/** The first scenario that practices the given incident, if any. */
export function findScenarioForIncident(slug: string, dir: string = getScenariosDir()): LinkedScenario | null {
  const match = readScenarioFiles(dir).find((f) => f.incident_slug === slug);
  if (!match) return null;
  return { id: match.id, title: typeof match.title === "string" ? match.title : match.id };
}

/** Union of skill tags across all published versions of each scenario. */
export function readScenarioSkillTags(dir: string = getScenariosDir()): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const f of readScenarioFiles(dir)) {
    if (!Array.isArray(f.skill_tags)) continue;
    const tags = f.skill_tags.filter((t): t is string => typeof t === "string" && t !== "");
    out[f.id] = [...new Set([...(out[f.id] ?? []), ...tags])];
  }
  return out;
}

export interface StaticScenarioMeta {
  id: string;
  title: string;
  timeLimitMin?: number;
  incidentSlug?: string;
  failureDomain?: string;
  initialAlerts: string[];
  initialImpact?: string;
  relatedDecisionIds: string[];
}

/** Build-time enrichment metadata for a scenario id (safe for server components). */
export function getStaticScenarioMeta(
  scenarioId: string,
  dir: string = getScenariosDir(),
): StaticScenarioMeta | null {
  const f = readScenarioFiles(dir).find((x) => x.id === scenarioId);
  if (!f) return null;
  const incidentSlug = typeof f.incident_slug === "string" ? f.incident_slug : undefined;
  const incident = incidentSlug ? getIncidentBySlug(incidentSlug) : null;
  const initId = f.definition?.initial_state_id;
  const initState = initId ? f.definition?.states?.[initId] : undefined;
  return {
    id: f.id,
    title: typeof f.title === "string" ? f.title : f.id,
    ...(typeof f.time_limit_min === "number" ? { timeLimitMin: f.time_limit_min } : {}),
    ...(incidentSlug ? { incidentSlug } : {}),
    ...(incident?.failure_domain ? { failureDomain: incident.failure_domain } : {}),
    initialAlerts: Array.isArray(initState?.active_alerts) ? initState.active_alerts : [],
    ...(typeof initState?.customer_impact === "string" ? { initialImpact: initState.customer_impact } : {}),
    relatedDecisionIds: incident?.related_decisions ?? [],
  };
}
