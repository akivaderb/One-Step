import { fireEvent, render, screen, cleanup, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { blankDraft, replaceAll, type Habit } from "@/lib/store";

const { navigate, search } = vi.hoisted(() => ({ navigate: vi.fn(), search: { step: 6 } }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { component: () => React.ReactNode }) => ({
    options,
    useSearch: () => search,
  }),
  useNavigate: () => navigate,
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

const { hardNavigate } = vi.hoisted(() => ({ hardNavigate: vi.fn() }));
vi.mock("@/lib/hard-navigate", () => ({ hardNavigate }));

import { Route } from "@/routes/goals/new";

describe("Down days continuation", () => {
  beforeEach(() => {
    navigate.mockClear();
    search.step = 6;
    Element.prototype.scrollIntoView = vi.fn();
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
    expect(navigate).not.toHaveBeenCalled();
  });

  it("continues to review after the missing answer is entered", () => {
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing wizard page");
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const input = document.getElementById("down-second");
    if (!input) throw new Error("Missing down-day field");
    fireEvent.change(input, { target: { value: "One page" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(navigate).toHaveBeenCalledWith({ to: "/goals/new", search: { step: 7 } });
  });

  it("loads the next step directly when switching steps stalls", async () => {
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing wizard page");
    render(<Page />);
    const input = document.getElementById("down-second");
    if (!input) throw new Error("Missing down-day field");
    fireEvent.change(input, { target: { value: "One page" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(navigate).toHaveBeenCalledWith({ to: "/goals/new", search: { step: 7 } });
    // The mocked router never changes the step, like a navigation that silently failed.
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledTimes(1), { timeout: 2000 });
    expect(new URL(String(hardNavigate.mock.calls[0]?.[0])).searchParams.get("step")).toBe("7");
    expect(await screen.findByRole("alert")).toHaveTextContent("Opening the next step");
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
    search.step = step;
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
      },
    });
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing wizard page");
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus());
    expect(navigate).not.toHaveBeenCalled();
  });
});
