import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

describe("App pages", () => {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

  it.each([
    ["/", "/"],
    ["/goals", "/goals/"],
    ["/goals/new", "/goals/new"],
    ["/goals/abc123", "/goals/$id"],
    ["/habits", "/habits"],
    ["/review", "/review"],
    ["/account", "/account"],
    ["/reset-password", "/reset-password"],
  ])("matches %s", (href, id) => {
    const last = router.matchRoutes(href).at(-1);
    expect(last?.routeId).not.toBe(rootRouteId);
    expect(last?.routeId).toBe(id);
  });
});
