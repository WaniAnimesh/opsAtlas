import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import RootLayout from "../app/layout";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("RootLayout", () => {
  function renderBody(): void {
    // Render only the body content; <html> in a div triggers a DOM nesting warning.
    const tree = RootLayout({ children: <p>content</p> }) as React.ReactElement<{
      children: React.ReactElement<{ children: React.ReactNode }>;
    }>;
    const body = tree.props.children;
    render(<div>{body.props.children}</div>);
  }

  it("renders skip link, main landmark and structured footer without internal manifesto copy", () => {
    renderBody();
    expect(screen.getByRole("link", { name: /skip to main content/i })).toHaveAttribute("href", "#main");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("OpsAtlas — Decision-centric cloud architecture & postmortem intelligence.");
    expect(footer).not.toHaveTextContent(/users do not visit to learn technologies/i);
  });

  it("consolidates primary navigation into 5 top-level destinations with dropdown menus", () => {
    renderBody();
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(within(nav).getByRole("button", { name: /Decisions/ })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: /Knowledge Base/ })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Incidents" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/incidents\/?$/),
    );
    expect(within(nav).getByRole("link", { name: /Simulator/ })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/simulator\/?$/),
    );
    expect(within(nav).getByRole("link", { name: "Graph" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/graph\/?$/),
    );

    // Expanding Decisions dropdown reveals Architecture Decisions, Comparisons, Journeys, Frameworks.
    fireEvent.click(within(nav).getByRole("button", { name: /Decisions/ }));
    expect(within(nav).getByRole("link", { name: /Architecture Decisions/ })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/decisions\/?$/),
    );
    expect(within(nav).getByRole("link", { name: /Comparisons/ })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/comparisons\/?$/),
    );
  });

  it("opens the Cmd+K quick-search modal from the header search button", () => {
    renderBody();
    fireEvent.click(screen.getByRole("button", { name: /Search the Atlas/i }));
    const dialog = screen.getByRole("dialog", { name: "Quick search" });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole("combobox")).toBeInTheDocument();
  });
});
