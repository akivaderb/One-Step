import { fireEvent, render, screen, cleanup, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { blankDraft, replaceAll, type Habit } from "@/lib/store";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { component: () => React.ReactNode }) => ({ options }),
  useNavigate: () => navigate,
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

import { Route } from "@/routes/goals/new";

describe("Down days continuation", () => {
  beforeEach(() => {
    navigate.mockClear();
    Element.prototype.scrollIntoView = vi.fn();
    window.scrollTo = vi.fn();
    const habits: Habit[] = [
      { id: "first", name: "Walk", small: "One minute", active: true, created: "2026-12-04" },
      { id: "second", name: "Read", small: "", active: true, created: "2026-12-04" },
    ];
    replaceAll({
      draft: {
        ...blankDraft(),
        category: "personal",
        title: "Stay healthy",
        difficulty: "hard",
        why: "Feel well",
        meaning: "Pride",
        target: "Walk daily",
        risks: [{ id: "risk", text: "Tired", habitIds: ["first", "second"] }],
        newHabits: habits,
        step: 6,
      },
    });
  });
  afterEach(cleanup);

  it("focuses the missing answer rather than silently staying on the step", () => {
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing wizard page");
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(document.getElementById("down-second")).toHaveFocus();
    expect(screen.queryByRole("heading", { name: "Ready to begin" })).toBeNull();
  });

  it("continues to Ready to begin after the missing answer is entered", async () => {
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing wizard page");
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const input = document.getElementById("down-second");
    if (!input) throw new Error("Missing down-day field");
    fireEvent.change(input, { target: { value: "One page" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("heading", { name: "Ready to begin" })).toBeInTheDocument();
  });

  it("keeps the step it reached without relying on the address", async () => {
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing wizard page");
    const input = () => document.getElementById("down-second");
    const first = render(<Page />);
    const field = input();
    if (!field) throw new Error("Missing down-day field");
    fireEvent.change(field, { target: { value: "One page" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "Ready to begin" });
    first.unmount();
    // A fresh page load (whatever the address says) opens the saved step.
    render(<Page />);
    expect(await screen.findByRole("heading", { name: "Ready to begin" })).toBeInTheDocument();
  });

  it("stays on a step after it is filled in until Continue is clicked", async () => {
    const legacy = { ...blankDraft(), category: "personal" as const, difficulty: "hard" as const };
    delete legacy.step;
    replaceAll({ draft: legacy });
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing wizard page");
    render(<Page />);
    expect(await screen.findByRole("heading", { name: "What do you want?" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Your goal"), { target: { value: "Run" } });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("What do you want?");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("heading", { name: "Why does it matter?" })).toBeInTheDocument();
  });

  it("reports the missing answer on every blocked click", () => {
    const report = vi.spyOn(HTMLInputElement.prototype, "reportValidity");
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing wizard page");
    render(<Page />);
    const button = screen.getByRole("button", { name: "Continue" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(report).toHaveBeenCalledTimes(2);
    expect(document.getElementById("down-second")).toHaveFocus();
    report.mockRestore();
  });

  it("clears browser validation after editing the missing answer", () => {
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing wizard page");
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const input = document.getElementById("down-second");
    if (!(input instanceof HTMLInputElement)) throw new Error("Missing down-day field");
    expect(input.validity.customError).toBe(true);
    fireEvent.change(input, { target: { value: "One page" } });
    expect(input.validity.customError).toBe(false);
    expect(input.checkValidity()).toBe(true);
  });

  it.each([1, 2, 3, 4, 5])("brings blocked step %s feedback into focus", async (step) => {
    replaceAll({
      draft: {
        ...blankDraft(),
        category: step === 1 ? "" : "personal",
        title: "Stay healthy",
        difficulty: "hard",
        why: step === 2 ? "" : "Feel well",
        meaning: "Pride",
        target: step === 3 ? "" : "Walk daily",
        risks: step === 4 ? [] : [{ id: "risk", text: "Tired", habitIds: [] }],
        step,
      },
    });
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing wizard page");
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus());
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveTextContent("Ready to begin");
  });
});
