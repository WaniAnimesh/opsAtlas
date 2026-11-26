import { Suspense, type ReactNode } from "react";
import { getEntity } from "../../../../lib/atlas/load";
import { entityHref } from "../../../../lib/atlas/meta";
import { getStaticScenarioMeta, scenarioStaticParams } from "../../../../lib/scenario-files";
import { LoadingState } from "../../components/states";
import { DebriefClient } from "./DebriefClient";

export const dynamicParams = false;
export const generateStaticParams = scenarioStaticParams;

export default async function DebriefPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<ReactNode> {
  const { id } = await params;
  const meta = getStaticScenarioMeta(id);
  const relatedDecisions = (meta?.relatedDecisionIds ?? [])
    .map((eid) => getEntity(eid))
    .filter((e): e is NonNullable<typeof e> => e !== null)
    .map((e) => ({ id: e.id, title: e.title, href: entityHref(e) }));

  return (
    <Suspense fallback={<LoadingState>Loading debrief…</LoadingState>}>
      <DebriefClient
        scenarioId={id}
        {...(meta?.title ? { scenarioTitle: meta.title } : {})}
        relatedDecisions={relatedDecisions}
      />
    </Suspense>
  );
}
