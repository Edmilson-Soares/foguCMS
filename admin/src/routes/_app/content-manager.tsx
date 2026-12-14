import { Outlet, createFileRoute } from "@tanstack/react-router";
import { ModelNav } from "../../components/ModelNav";
import { api } from "../../lib/api";

export const Route = createFileRoute("/_app/content-manager")({
  loader: async () => {
    const [types, dashboard] = await Promise.all([api.contentTypes(), api.dashboard()]);
    const counts: Record<string, number> = {};
    for (const t of dashboard.contentTypes) counts[t.uid] = t.counts.documents;
    return { types, counts };
  },
  component: ManagerLayout,
});

function ManagerLayout() {
  const { types, counts } = Route.useLoaderData();
  return (
    <div className="flex h-full">
      <ModelNav title="Content Manager" types={types} counts={counts} to="/content-manager/$uid" />
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
