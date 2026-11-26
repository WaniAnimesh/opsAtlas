/** Consolidated top-level navigation (5 primary destinations + Cmd+K search). */

export interface NavChild {
  label: string;
  href: string;
  description: string;
}

export interface NavItem {
  id: string;
  label: string;
  href?: string;
  badge?: string;
  children?: ReadonlyArray<NavChild>;
}

export const PRIMARY_NAV_ITEMS: ReadonlyArray<NavItem> = [
  {
    id: "decisions",
    label: "Decisions",
    children: [
      {
        label: "Architecture Decisions",
        href: "/decisions/",
        description: "Tradeoff matrices, alternatives, and failure modes.",
      },
      {
        label: "Comparisons",
        href: "/comparisons/",
        description: "Side-by-side evaluations across shared criteria.",
      },
      {
        label: "Decision Journeys",
        href: "/explore/",
        description: "Branching problem-to-architecture walkthroughs.",
      },
      {
        label: "Decision Frameworks",
        href: "/frameworks/",
        description: "Reasoning models for evaluating architectural choices.",
      },
    ],
  },
  {
    id: "knowledge-base",
    label: "Knowledge Base",
    children: [
      {
        label: "Domains",
        href: "/domains/",
        description: "Core infrastructure and cross-cutting disciplines.",
      },
      {
        label: "Technologies",
        href: "/technologies/",
        description: "Tools and cloud services by architectural role.",
      },
      {
        label: "Failure Patterns",
        href: "/failure-patterns/",
        description: "How distributed systems fail and how to prevent it.",
      },
      {
        label: "Case Studies",
        href: "/case-studies/",
        description: "Public real-world systems paired with decisions.",
      },
      {
        label: "Architecture Reviews",
        href: "/reviews/",
        description: "Stage-based assessments from startup to enterprise.",
      },
    ],
  },
  {
    id: "incidents",
    label: "Incidents",
    href: "/incidents/",
  },
  {
    id: "simulator",
    label: "Simulator",
    href: "/simulator/",
    badge: "Interactive",
  },
  {
    id: "graph",
    label: "Graph",
    href: "/graph/",
  },
];

export const FOOTER_COLUMNS: ReadonlyArray<{
  heading: string;
  links: ReadonlyArray<{ label: string; href: string }>;
}> = [
  {
    heading: "Explore",
    links: [
      { label: "Architecture Decisions", href: "/decisions/" },
      { label: "Incident Library", href: "/incidents/" },
      { label: "Incident Simulator", href: "/simulator/" },
      { label: "Knowledge Graph", href: "/graph/" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "Decision Frameworks", href: "/frameworks/" },
      { label: "Case Studies", href: "/case-studies/" },
      { label: "Architecture Reviews", href: "/reviews/" },
      { label: "Failure Patterns", href: "/failure-patterns/" },
    ],
  },
  {
    heading: "Atlas & Project",
    links: [
      { label: "Domains Directory", href: "/domains/" },
      { label: "Explore by Problem", href: "/explore/" },
      { label: "Learning Progress", href: "/learning/" },
      { label: "Methodology & Graph Schema", href: "/domains/knowledge-graph/" },
    ],
  },
];
