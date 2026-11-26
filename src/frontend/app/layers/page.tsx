import type { Metadata } from "next";
import type { ReactNode } from "react";
import DomainsIndex from "../domains/page";

export const metadata: Metadata = {
  title: "Domains & Knowledge Collections",
  description: "Browse the Decision Atlas by architectural domain, cross-cutting discipline, or artifact type.",
  alternates: { canonical: "/domains/" },
};

export default function LayersIndex(): ReactNode {
  return <DomainsIndex />;
}
