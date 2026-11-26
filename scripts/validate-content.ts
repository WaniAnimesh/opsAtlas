// validate-content.ts
// Content validation script -- validates all incident and scenario JSON files
// against their AJV JSON schemas.
//
// Usage:  ts-node --project tsconfig.scripts.json scripts/validate-content.ts
//
// Exit 0 -- all files valid (or no files found)
// Exit 1 -- one or more validation errors

import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import * as fs from 'fs';
import * as path from 'path';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function readJson(filePath: string): unknown {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as unknown;
}

function listJsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => path.join(dir, f));
}

// ---------------------------------------------------------------------------
// Bootstrap AJV
// ---------------------------------------------------------------------------

const ajv = new Ajv({ allErrors: true });
addFormats(ajv);

// ---------------------------------------------------------------------------
// Load schemas
// ---------------------------------------------------------------------------

const schemaDir = path.join(__dirname, '..', 'content', 'schema');
const incidentSchemaPath = path.join(schemaDir, 'incident.schema.json');
const scenarioSchemaPath = path.join(schemaDir, 'scenario.schema.json');
const rubricSchemaPath = path.join(schemaDir, 'rubric.schema.json');

const incidentSchema = readJson(incidentSchemaPath);
const scenarioSchema = readJson(scenarioSchemaPath);

const validateIncident = ajv.compile(incidentSchema as object);
const validateScenario = ajv.compile(scenarioSchema as object);
const validateRubric = ajv.compile(readJson(rubricSchemaPath) as object);

// ---------------------------------------------------------------------------
// Validate files
// ---------------------------------------------------------------------------

const root = path.join(__dirname, '..');
const incidentsDir = path.join(root, 'content', 'incidents');
const scenariosDir = path.join(root, 'content', 'scenarios');
const rubricsDir = path.join(root, 'content', 'rubrics');

let hasError = false;

function validateFiles(
  files: string[],
  validateFn: ReturnType<typeof ajv.compile>,
): void {
  for (const filePath of files) {
    const rel = path.relative(root, filePath);
    let data: unknown;
    try {
      data = readJson(filePath);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('\u2717 ' + rel + ': failed to parse JSON -- ' + message);
      hasError = true;
      continue;
    }

    const valid = validateFn(data);
    if (valid) {
      console.log('\u2713 ' + rel);
    } else {
      const errors = (validateFn.errors ?? [])
        .map((e) => (e.instancePath || '(root)') + ' ' + (e.message ?? 'unknown error'))
        .join('; ');
      console.error('\u2717 ' + rel + ': ' + errors);
      hasError = true;
    }
  }
}

const incidentFiles = listJsonFiles(incidentsDir).filter(
  (f) => !f.endsWith('.gitkeep'),
);
const scenarioFiles = listJsonFiles(scenariosDir).filter(
  (f) => !f.endsWith('.gitkeep'),
);

if (incidentFiles.length === 0) {
  console.log('(no incident files found -- skipping incident validation)');
} else {
  validateFiles(incidentFiles, validateIncident);
}

if (scenarioFiles.length === 0) {
  console.log('(no scenario files found -- skipping scenario validation)');
} else {
  validateFiles(scenarioFiles, validateScenario);
}

const rubricFiles = listJsonFiles(rubricsDir);
if (rubricFiles.length === 0) {
  console.log('(no rubric files found -- skipping rubric validation)');
} else {
  validateFiles(rubricFiles, validateRubric);
}

// ---------------------------------------------------------------------------
// Scenario state-machine integrity & rubric coverage validation
// ---------------------------------------------------------------------------
if (scenarioFiles.length > 0 && rubricFiles.length > 0) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { validateScenarioDefinition } = require('../src/modules/scenario-validator/validator') as typeof import('../src/modules/scenario-validator/validator');
  const rubricsByVersion = new Map<string, { terminalStates: Record<string, unknown> }>();
  for (const rf of rubricFiles) {
    try {
      const r = readJson(rf) as { version?: string; terminalStates?: Record<string, unknown> };
      if (typeof r.version === 'string' && r.terminalStates) {
        rubricsByVersion.set(r.version, { terminalStates: r.terminalStates });
      }
    } catch {
      /* schema errors already reported above */
    }
  }
  const knownIncidents = new Set(
    incidentFiles
      .map((f) => {
        try {
          return (readJson(f) as { slug?: unknown }).slug;
        } catch {
          return undefined;
        }
      })
      .filter((s): s is string => typeof s === 'string'),
  );
  for (const sf of scenarioFiles) {
    const rel = path.relative(root, sf);
    try {
      const sc = readJson(sf) as {
        id: string;
        incident_slug: string;
        rubric_version: string;
        definition: Parameters<typeof validateScenarioDefinition>[0];
      };
      const rubric = rubricsByVersion.get(sc.rubric_version);
      if (!rubric) {
        console.error('\u2717 ' + rel + ': unknown rubric_version "' + sc.rubric_version + '"');
        hasError = true;
        continue;
      }
      if (sc.incident_slug && !knownIncidents.has(sc.incident_slug)) {
        console.error('\u2717 ' + rel + ': unknown incident_slug "' + sc.incident_slug + '"');
        hasError = true;
      }
      const res = validateScenarioDefinition(
        sc.definition,
        rubric as Parameters<typeof validateScenarioDefinition>[1],
      );
      if (res.valid) {
        console.log(
          '\u2713 ' +
            rel +
            ': state graph valid (' +
            Object.keys(sc.definition.states).length +
            ' states, ' +
            Object.keys(sc.definition.actions).length +
            ' actions, ' +
            Object.keys(sc.definition.evidence).length +
            ' evidence)',
        );
      } else {
        for (const v of res.violations) {
          console.error('\u2717 ' + rel + ' [' + v.category + ']: ' + v.description);
        }
        hasError = true;
      }
    } catch {
      /* JSON errors already reported above */
    }
  }
}

// ---------------------------------------------------------------------------
// Decision Atlas: schema validation, then cross-file referential integrity
// (broken relations, orphans, per-type content contracts).
// ---------------------------------------------------------------------------
const atlasDir = path.join(root, 'content', 'atlas');
if (!fs.existsSync(atlasDir)) {
  console.log('(no content/atlas directory -- skipping Decision Atlas validation)');
} else {
  const validateAtlasEntities = ajv.compile(
    readJson(path.join(schemaDir, 'atlas-entity.schema.json')) as object,
  );
  const validateAtlasLayers = ajv.compile(
    readJson(path.join(schemaDir, 'atlas-layers.schema.json')) as object,
  );
  const validateAtlasJourneys = ajv.compile(
    readJson(path.join(schemaDir, 'atlas-journeys.schema.json')) as object,
  );
  const entityFiles = listJsonFiles(path.join(atlasDir, 'entities'));
  const errorsBefore = hasError;
  hasError = false;
  validateFiles([path.join(atlasDir, 'layers.json')], validateAtlasLayers);
  validateFiles([path.join(atlasDir, 'journeys.json')], validateAtlasJourneys);
  validateFiles(entityFiles, validateAtlasEntities);
  const schemaOk = !hasError;
  hasError = errorsBefore || hasError;

  if (schemaOk) {
    // Loaded lazily so a schema failure reports cleanly first.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { auditGraphSparsity, validateAtlas } = require('../src/frontend/lib/atlas/validate') as typeof import('../src/frontend/lib/atlas/validate');
    const content = {
      layers: readJson(path.join(atlasDir, 'layers.json')),
      journeys: readJson(path.join(atlasDir, 'journeys.json')),
      entities: entityFiles.flatMap((f) => readJson(f) as unknown[]),
    } as Parameters<typeof validateAtlas>[0];
    const incidentSlugs = new Set(
      incidentFiles
        .map((f) => (readJson(f) as { slug?: unknown }).slug)
        .filter((s): s is string => typeof s === 'string'),
    );
    const entityIds = new Set(content.entities.map((e) => e.id));
    for (const filePath of incidentFiles) {
      const rel = path.relative(root, filePath);
      const inc = readJson(filePath) as { related_decisions?: unknown };
      if (Array.isArray(inc.related_decisions)) {
        for (const id of inc.related_decisions) {
          if (typeof id === 'string' && !entityIds.has(id)) {
            console.error('\u2717 ' + rel + ': related_decisions links missing Atlas entity "' + id + '"');
            hasError = true;
          }
        }
      }
    }
    const integrity = validateAtlas(content, incidentSlugs);
    if (integrity.length === 0) {
      const edgeCount = content.entities.reduce((n, e) => n + e.relations.length, 0);
      const sparse = auditGraphSparsity(content, 3);
      console.log(
        '\u2713 content/atlas: ' +
          content.entities.length +
          ' entities, ' +
          edgeCount +
          ' relations (avg ' +
          (edgeCount / content.entities.length).toFixed(2) +
          ' out / ' +
          ((edgeCount * 2) / content.entities.length).toFixed(2) +
          ' total degree), ' +
          content.journeys.length +
          ' journeys -- integrity OK',
      );
      if (sparse.length > 0) {
        console.warn(
          '\u26A0 graph sparsity audit: ' +
            sparse.length +
            ' node(s) have fewer than 3 typed relationships: ' +
            sparse.map((n) => n.id + '(' + n.degree + ')').join(', '),
        );
      } else {
        console.log('\u2713 graph sparsity audit: every published node has >= 3 typed relationships');
      }
    } else {
      for (const msg of integrity) console.error('\u2717 content/atlas: ' + msg);
      hasError = true;
    }
  }
}

process.exit(hasError ? 1 : 0);