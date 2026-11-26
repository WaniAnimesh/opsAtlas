import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getIncidentBySlug, listIncidents } from "../../../../lib/content";
import IncidentCanonicalPage from "../../../incidents/[slug]/page";

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return listIncidents().map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const incident = getIncidentBySlug(slug);
  if (!incident) return { title: "Incident not found" };
  return {
    title: incident.title,
    description: incident.summary,
    alternates: { canonical: `/incidents/${incident.slug}/` },
  };
}

export default async function LegacyIncidentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<ReactNode> {
  return <IncidentCanonicalPage params={params} />;
}
