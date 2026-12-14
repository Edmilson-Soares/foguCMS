import { Outlet, createFileRoute } from "@tanstack/react-router";
import { ModelNav } from "../../components/ModelNav";
import { api } from "../../lib/api";
import { can } from "../../lib/session";

export const Route = createFileRoute("/_app/content-manager")({
  loader: async ({ context }) => {
    const [all, dashboard] = await Promise.all([api.contentTypes(), api.dashboard()]);
    const counts: Record<string, number> = {};
    for (const t of dashboard.contentTypes) counts[t.uid] = t.counts.documents;
    // só os modelos que o papel do administrador pode ler
    const types = all.filter((t) => can(context.permissions, "read", t.uid));
    return { types, counts, total: all.length };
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
