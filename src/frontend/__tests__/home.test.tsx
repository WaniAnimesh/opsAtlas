import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "../app/page";
import { HEADLINE, PRIMARY_CTA, SECONDARY_CTA } from "../app/components/home/HomeView";
import { ENTRY_QUESTIONS } from "../lib/atlas/questions";
import { formatFailureDomain } from "../lib/failure-domains";
import { getFeaturedIncidents } from "../lib/featured";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("HomePage", () => {
  it("has a single h1 with clear 1 primary + 1 secondary CTA hierarchy and inline hero search", () => {
    render(<HomePage />);
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]?.textContent).toBe(HEADLINE);

    const hero = h1s[0]?.closest("section") as HTMLElement;
    expect(hero.querySelectorAll("p")).toHaveLength(1);
    expect(within(hero).getByRole("combobox")).toBeInTheDocument();
    expect(within(hero).getByRole("link", { name: new RegExp(PRIMARY_CTA.label) })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/decisions\/?$/),
    );
    expect(within(hero).getByRole("link", { name: SECONDARY_CTA.label })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/graph\/?$/),
    );
  });

  it("offers unified tabbed entry points for Specific Questions and System Symptoms without duplicate cloud-cost targets", () => {
    render(<HomePage />);
    const questionsList = screen.getByTestId("home-questions");
    const questionLinks = within(questionsList).getAllByRole("link");
    expect(questionLinks).toHaveLength(ENTRY_QUESTIONS.length);
    questionLinks.forEach((l) => expect(l.getAttribute("href")).toMatch(/^\/(decisions|comparisons)\//));

    // Switch to System Symptoms tab.
    fireEvent.click(screen.getByRole("tab", { name: /By System Symptom/i }));
    const symptomsList = screen.getByTestId("home-symptoms");
    expect(within(symptomsList).getByText("My services are tightly coupled and blocking each other")).toBeInTheDocument();
    expect(within(symptomsList).queryByText(/How should I handle asynchronous communication/i)).toBeNull();
  });

  it("renders the branching 'I Need to Scale My System' journey with proper casing and no hover-only title tooltips", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { name: /Decision Journey: “I Need to Scale My System”|Decision Journey: "I Need to Scale My System"/ })).toBeInTheDocument();
    const preview = screen.getByTestId("journey-preview");
    expect(preview.querySelectorAll("[title]")).toHaveLength(0);

    // Branch A (simpler scaling) is available alongside Branch B (multi-team microservices).
    expect(screen.getByRole("radio", { name: /Branch A: Traffic \/ Data Bottleneck/i })).toBeInTheDocument();
    const branchB = screen.getByRole("radio", { name: /Branch B: Org \/ Deployment Bottleneck/i });
    expect(branchB).toBeInTheDocument();
    fireEvent.click(branchB);
    expect(within(preview).getByRole("button", { name: "Service Discovery" })).toBeInTheDocument();
  });

  it("groups domains without leaked internal priority labels or a 0-page Knowledge Graph card", () => {
    render(<HomePage />);
    const grid = screen.getByTestId("layer-grid");
    // 18 catalog layers (Knowledge Graph is promoted to its dedicated interactive spotlight).
    expect(within(grid).getAllByRole("listitem")).toHaveLength(18);
    expect(grid.textContent).not.toMatch(/Extremely valuable priority|Highest strategic importance priority|\b0 (?:pages|topics)\b/i);
    expect(screen.getByRole("heading", { name: "Explore the Architecture Knowledge Graph" })).toBeInTheDocument();
  });

  it("features enriched real incidents with humanized failure-domain chips, dates, and US English copy", () => {
    const data = getFeaturedIncidents();
    render(<HomePage />);
    expect(screen.queryByText(/Practise/)).toBeNull();
    const items = screen.getAllByTestId("featured-item");
    expect(items).toHaveLength(data.length);
    data.forEach((d, i) => {
      const w = within(items[i] as HTMLElement);
      expect(w.getByRole("heading", { name: d.title })).toBeTruthy();
      expect(w.getByText(d.org)).toBeTruthy();
      expect(w.getByRole("link", { name: formatFailureDomain(d.failureDomain) })).toHaveAttribute(
        "href",
        expect.stringMatching(new RegExp(`^/incidents/?\\?domain=${encodeURIComponent(d.failureDomain)}$`)),
      );
    });
  });
});
