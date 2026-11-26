import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getAtlas, getJourney } from "../../../lib/atlas/load";
import { entityHref, journeyHref } from "../../../lib/atlas/meta";
import type { JourneyStep } from "../../../lib/atlas/types";
import { Breadcrumbs, PageHeader, TypeBadge } from "../../components/atlas/primitives";
import { JourneySteps, type JourneyBranchView, type JourneyStepView } from "./JourneySteps";

export const dynamicParams = false;

type Params = Promise<{ slug: string }>;

export function generateStaticParams(): { slug: string }[] {
  return getAtlas().journeys.map((j) => ({ slug: j.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const j = getJourney(slug);
  if (!j) return { title: "Not found" };
  return {
    title: `${j.title} · Decision Journey`,
    description: j.summary,
    alternates: { canonical: journeyHref(j.id) },
    openGraph: {
      type: "article",
      title: `${j.title} | OpsAtlas Decision Journey`,
      description: j.summary,
      url: journeyHref(j.id),
    },
  };
}

export default async function JourneyPage({ params }: { params: Params }): Promise<ReactNode> {
  const { slug } = await params;
  const journey = getJourney(slug);
  if (!journey) notFound();
  const { graph } = getAtlas();

  const resolveStep = (s: JourneyStep): JourneyStepView | null => {
    const e = graph.nodes.get(s.entity);
    if (!e) return null;
    return {
      id: e.id,
      type: e.type,
      title: e.title,
      href: entityHref(e),
      blurb: e.question ?? e.description,
      why: s.why,
      ...(s.phase ? { phase: s.phase } : {}),
      ...(s.exitCondition ? { exitCondition: s.exitCondition } : {}),
    };
  };

  let sharedSteps: JourneyStepView[] = [];
  let branches: JourneyBranchView[] = [];
  if (journey.branchPoint) {
    const splitIdx = journey.steps.findIndex((s) => s.entity === journey.branchPoint?.afterStep);
    const sharedRaw = splitIdx >= 0 ? journey.steps.slice(0, splitIdx + 1) : journey.steps.slice(0, 2);
    sharedSteps = sharedRaw.map(resolveStep).filter((s): s is JourneyStepView => s !== null);
    branches = journey.branchPoint.branches.map((b) => ({
      id: b.id,
      label: b.label,
      condition: b.condition,
      recommendedFor: b.recommendedFor,
      ...(b.exitCondition ? { exitCondition: b.exitCondition } : {}),
      steps: b.steps.map(resolveStep).filter((s): s is JourneyStepView => s !== null),
    }));
  } else {
    sharedSteps = journey.steps.map(resolveStep).filter((s): s is JourneyStepView => s !== null);
  }

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Explore", href: "/explore/" }, { label: journey.title }]} />
      <PageHeader eyebrow={<TypeBadge type="journey" />} title={journey.title} lead={journey.summary} />
      <JourneySteps
        sharedSteps={sharedSteps}
        {...(journey.branchPoint?.prompt ? { branchPrompt: journey.branchPoint.prompt } : {})}
        branches={branches}
        exitCriteria={journey.exitCriteria ?? []}
      />
      <p className="mt-8">
        <Link href={`/graph/?focus=${journey.steps[0]?.entity ?? ""}`} className="text-accent underline-offset-4 hover:underline">
          Explore these connections in the knowledge graph →
        </Link>
      </p>
    </>
  );
}
