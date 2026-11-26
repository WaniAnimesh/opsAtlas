import type { ReactNode } from "react";
import { buildQuickSearchDocs, entitiesInLayer, entryQuestionLinks, getAtlas } from "../lib/atlas/load";
import { getFeaturedIncidents } from "../lib/featured";
import type { BranchingJourneyPreview, JourneyPreviewStep } from "./components/home/BranchingJourneyWidget";
import { HomeView } from "./components/home/HomeView";

const FEATURED_JOURNEY = "scale-my-system";

export default function HomePage(): ReactNode {
  const atlas = getAtlas();
  const questions = entryQuestionLinks();

  const resolveSteps = (
    steps: { entity: string; why: string; phase?: string; exitCondition?: string }[],
  ): JourneyPreviewStep[] =>
    steps.flatMap<JourneyPreviewStep>((s) => {
      const e = atlas.graph.nodes.get(s.entity);
      return e
        ? [
            {
              id: e.id,
              type: e.type,
              title: e.title,
              why: s.why,
              ...(s.phase ? { phase: s.phase } : {}),
              ...(s.exitCondition ? { exitCondition: s.exitCondition } : {}),
            },
          ]
        : [];
    });

  const journey = atlas.journeys.find((j) => j.id === FEATURED_JOURNEY) ?? null;
  let featuredJourney: BranchingJourneyPreview | null = null;
  if (journey) {
    const bp = journey.branchPoint;
    if (bp) {
      const splitIdx = journey.steps.findIndex((s) => s.entity === bp.afterStep);
      const sharedRaw = splitIdx >= 0 ? journey.steps.slice(0, splitIdx + 1) : journey.steps.slice(0, 2);
      featuredJourney = {
        journey,
        sharedSteps: resolveSteps(sharedRaw),
        branchPrompt: bp.prompt,
        branches: bp.branches.map((b) => ({
          id: b.id,
          label: b.label,
          condition: b.condition,
          recommendedFor: b.recommendedFor,
          ...(b.exitCondition ? { exitCondition: b.exitCondition } : {}),
          steps: resolveSteps(b.steps),
        })),
      };
    } else {
      featuredJourney = {
        journey,
        sharedSteps: resolveSteps(journey.steps),
        branches: [],
      };
    }
  }

  const decisionsCount = atlas.entities.filter((e) => e.type === "decision" || e.type === "comparison").length;
  const failurePatternsCount = atlas.entities.filter((e) => e.type === "failure-pattern").length;
  const domainsCount = atlas.layers.filter((l) => l.axis === "domain").length;

  return (
    <HomeView
      questions={questions}
      journeys={atlas.journeys}
      featuredJourney={featuredJourney}
      layers={atlas.layers}
      layerCounts={Object.fromEntries(atlas.layers.map((l) => [l.id, entitiesInLayer(l.id).length]))}
      featured={getFeaturedIncidents()}
      searchDocs={buildQuickSearchDocs()}
      stats={{
        entities: atlas.entities.length,
        decisions: decisionsCount,
        failurePatterns: failurePatternsCount,
        relations: atlas.graph.edges.length,
        domains: domainsCount,
      }}
    />
  );
}
