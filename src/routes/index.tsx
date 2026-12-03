import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "One Step" }] }),
  component: Index,
});

function Index() {
  return <main className="min-h-screen" />;
}
