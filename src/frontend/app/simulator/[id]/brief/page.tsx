import type { ReactNode } from "react";
import { getEntity } from "../../../../lib/atlas/load";
import { entityHref } from "../../../../lib/atlas/meta";
import { getStaticScenarioMeta, scenarioStaticParams } from "../../../../lib/scenario-files";
import { BriefClient, type BriefStaticEnrichment } from "./BriefClient";

export const dynamicParams = false;
export const generateStaticParams = scenarioStaticParams;

export default async function BriefPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<ReactNode> {
  const { id } = await params;
  const meta = getStaticScenarioMeta(id);
  const enrichment: BriefStaticEnrichment | undefined = meta
    ? {
        ...(meta.timeLimitMin !== undefined ? { timeLimitMin: meta.timeLimitMin } : {}),
        ...(meta.incidentSlug ? { incidentSlug: meta.incidentSlug } : {}),
        ...(meta.failureDomain ? { failureDomain: meta.failureDomain } : {}),
        initialAlerts: meta.initialAlerts,
        ...(meta.initialImpact ? { initialImpact: meta.initialImpact } : {}),
        relatedDecisions: meta.relatedDecisionIds
          .map((eid) => getEntity(eid))
          .filter((e): e is NonNullable<typeof e> => e !== null)
          .map((e) => ({ id: e.id, title: e.title, href: entityHref(e) })),
      }
    : undefined;

  return <BriefClient scenarioId={id} {...(enrichment ? { enrichment } : {})} />;
}
