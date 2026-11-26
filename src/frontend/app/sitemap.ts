import type { MetadataRoute } from "next";
import { getAtlas } from "../lib/atlas/load";
import { entityHref, journeyHref, layerHref, TYPE_META, TYPE_ORDER } from "../lib/atlas/meta";
import { listIncidents } from "../lib/content";
import { readScenarioIds } from "../lib/scenario-files";

export const dynamic = "force-static";

/** Stable canonical URLs for every Atlas entity, domain, journey, and incident. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env["NEXT_PUBLIC_SITE_URL"] ?? "https://opsatlas-2pl.pages.dev").replace(/\/$/, "");
  const atlas = getAtlas();
  const paths = [
    "/",
    "/explore/",
    "/domains/",
    "/incidents/",
    "/simulator/",
    "/learning/",
    "/graph/",
    "/search/",
    ...TYPE_ORDER.map((t) => `/${TYPE_META[t].section}/`),
    ...atlas.layers.map((l) => layerHref(l.id)),
    ...atlas.journeys.map((j) => journeyHref(j.id)),
    ...listIncidents().map((i) => `/incidents/${i.slug}/`),
    ...readScenarioIds().map((id) => `/simulator/${id}/brief/`),
  ];
  const entityEntries = atlas.entities.map((e) => ({ url: `${base}${entityHref(e)}`, lastModified: e.lastReviewed }));
  return [...paths.map((p) => ({ url: `${base}${p}` })), ...entityEntries];
}
