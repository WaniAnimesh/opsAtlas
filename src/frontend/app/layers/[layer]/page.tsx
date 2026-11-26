import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getAtlas } from "../../../lib/atlas/load";
import { layerHref } from "../../../lib/atlas/meta";
import DomainPage from "../../domains/[domain]/page";

export const dynamicParams = false;

type Params = Promise<{ layer: string }>;

export function generateStaticParams(): { layer: string }[] {
  return getAtlas().layers.map((l) => ({ layer: l.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { layer } = await params;
  const l = getAtlas().layerById.get(layer);
  if (!l) return { title: "Not found" };
  return {
    title: l.title,
    description: l.purpose,
    alternates: { canonical: layerHref(l.id) },
  };
}

export default async function LegacyLayerPage({ params }: { params: Params }): Promise<ReactNode> {
  const { layer } = await params;
  return <DomainPage params={Promise.resolve({ domain: layer })} />;
}
