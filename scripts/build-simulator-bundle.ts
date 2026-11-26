// build-simulator-bundle.ts
// Generates src/frontend/public/scenarios-bundle.json from content/scenarios,
// content/rubrics, and content/incidents so the static Cloudflare Pages site
// can run deterministic simulations in-browser without requiring a live API.

import * as fs from 'fs';
import * as path from 'path';
import type { IncidentContentFile, ScenarioContentFile } from '../src/types';
import { latestPerId } from '../src/modules/scenario-catalog/guards';
import type { RubricDefinition } from '../src/modules/scoring-debrief/rubric';

const root = path.join(__dirname, '..');
const scenariosDir = path.join(root, 'content', 'scenarios');
const rubricsDir = path.join(root, 'content', 'rubrics');
const incidentsDir = path.join(root, 'content', 'incidents');
const outPath = path.join(root, 'src', 'frontend', 'public', 'scenarios-bundle.json');

function readJsonDir<T>(dir: string): T[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')) as T);
}

const allScenarios = readJsonDir<ScenarioContentFile>(scenariosDir);
const publishedScenarios = latestPerId(allScenarios);
const rubrics = readJsonDir<RubricDefinition>(rubricsDir);
const incidents = readJsonDir<IncidentContentFile>(incidentsDir);

const incidentMeta = Object.fromEntries(
  incidents.map((i) => [
    i.slug,
    {
      failure_domain: i.failure_domain,
      org: i.org,
      incident_date: i.incident_date,
      related_decisions: i.related_decisions ?? [],
    },
  ]),
);

const bundle = {
  scenarios: publishedScenarios,
  rubrics: Object.fromEntries(rubrics.map((r) => [r.version, r])),
  incidentMeta,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(bundle, null, 2) + '\n', 'utf-8');
console.log(
  `Wrote ${publishedScenarios.length} scenario(s) and ${rubrics.length} rubric(s) to ${path.relative(root, outPath)}`,
);
