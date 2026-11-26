import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getEntity } from "../../../lib/atlas/load";
import { entityHref } from "../../../lib/atlas/meta";
import { getIncidentBySlug, listIncidents } from "../../../lib/content";
import { formatFailureDomain } from "../../../lib/failure-domains";
import { findScenarioForIncident } from "../../../lib/scenario-files";
import { IncidentDetail } from "../../atlas/incidents/[slug]/IncidentDetail";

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
    openGraph: {
      type: "article",
      title: `${incident.title} | OpsAtlas`,
      description: incident.summary,
      url: `/incidents/${incident.slug}/`,
      publishedTime: incident.incident_date,
    },
    twitter: {
      card: "summary_large_image",
      title: incident.title,
      description: incident.summary,
    },
  };
}

export default async function IncidentCanonicalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<ReactNode> {
  const { slug } = await params;
  const incident = getIncidentBySlug(slug);
  if (!incident) notFound();

  const relatedDecisions = (incident.related_decisions ?? [])
    .map((id) => getEntity(id))
    .filter((e): e is NonNullable<typeof e> => e !== null)
    .map((e) => ({ id: e.id, title: e.title, href: entityHref(e) }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: incident.title,
    description: incident.summary,
    datePublished: incident.incident_date,
    about: formatFailureDomain(incident.failure_domain),
    publisher: { "@type": "Organization", name: "OpsAtlas" },
    citation: incident.primary_source_url ?? incident.sources[0]?.url,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <IncidentDetail
        incident={incident}
        scenario={findScenarioForIncident(incident.slug)}
        relatedDecisions={relatedDecisions}
      />
    </>
  );
}
