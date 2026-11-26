import { Suspense, type ReactNode } from "react";
import { getStaticScenarioMeta, scenarioStaticParams } from "../../../../lib/scenario-files";
import { LoadingState } from "../../components/states";
import { RunClient } from "./RunClient";

export const dynamicParams = false;
export const generateStaticParams = scenarioStaticParams;

export default async function RunPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<ReactNode> {
  const { id } = await params;
  const meta = getStaticScenarioMeta(id);
  return (
    <Suspense fallback={<LoadingState>Loading session…</LoadingState>}>
      <RunClient
        scenarioId={id}
        {...(meta?.title ? { scenarioTitle: meta.title } : {})}
        {...(meta?.timeLimitMin !== undefined ? { timeLimitMin: meta.timeLimitMin } : {})}
      />
    </Suspense>
  );
}
