import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { blankDraft, replaceAll, type Habit } from "@/lib/store";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { component: () => React.ReactNode }) => ({
    options,
    useSearch: () => ({ step: 6 }),
  }),
  useNavigate: () => navigate,
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

import { Route } from "@/routes/goals/new";

describe("Down days continuation", () => {
  beforeEach(() => {
    navigate.mockClear();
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
});
