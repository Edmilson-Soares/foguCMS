import { Link, Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { ModelNav } from "../../components/ModelNav";
import { api } from "../../lib/api";
import { isSuperAdmin } from "../../lib/session";

export const Route = createFileRoute("/_app/content-types")({
  // o Builder altera a base de dados: só super admins
  beforeLoad: ({ context }) => {
    if (!isSuperAdmin(context.me)) throw redirect({ to: "/" });
  },
  loader: () => api.contentTypes(),
  component: BuilderLayout,
});

function BuilderLayout() {
  const types = Route.useLoaderData();
  return (
    <div className="flex h-full">
      <ModelNav
        title="Content-Type Builder"
        types={types}
        to="/content-types/$uid"
        action={
          <Link
            to="/content-types/$uid"
            params={{ uid: "new" }}
            aria-label="Novo modelo"
            title="Novo modelo"
            className="flex size-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-default hover:text-foreground"
          >
            <Plus size={16} />
          </Link>
        }
      />
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
