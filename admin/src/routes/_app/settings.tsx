import { Link, Outlet, createFileRoute } from "@tanstack/react-router";
import { MonitorSmartphone, SlidersHorizontal, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import { isSuperAdmin } from "../../lib/session";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsLayout,
});

type To = "/settings" | "/settings/profile" | "/settings/sessions" | "/settings/users";

function SettingsLayout() {
  const { me } = Route.useRouteContext();
  const sections: { title: string; items: { to: To; label: string; icon: LucideIcon; hint: string }[] }[] = [
    {
      title: "Projecto",
      items: [
        { to: "/settings", label: "Geral", icon: SlidersHorizontal, hint: "Nome e API" },
        ...(isSuperAdmin(me) ? [{ to: "/settings/users" as const, label: "Administradores", icon: UsersRound, hint: "Quem entra no painel" }] : []),
      ],
    },
    {
      title: "A minha conta",
      items: [
        { to: "/settings/profile", label: "Perfil", icon: UserRound, hint: "Nome, email e password" },
        { to: "/settings/sessions", label: "Sessões", icon: MonitorSmartphone, hint: "Dispositivos com acesso" },
      ],
    },
  ];
  return (
    <div className="flex h-full">
      <aside className="flex w-[248px] shrink-0 flex-col border-r border-separator">
        <div className="flex h-16 items-center px-4">
          <h2 className="text-[14px] font-semibold">Definições</h2>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-6">
          {sections.map((s) => (
            <div key={s.title} className="mb-4">
              <div className="mb-1 px-2 text-[11px] font-medium tracking-[0.06em] text-muted uppercase">{s.title}</div>
              {s.items.map((i) => (
                <Link
                  key={i.to}
                  to={i.to}
                  activeOptions={{ exact: true }}
                  className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-foreground/75 transition-colors hover:bg-default/70 hover:text-foreground"
                  activeProps={{ className: "!bg-surface !text-foreground shadow-surface [&_svg]:text-ember-500" }}
                >
                  <i.icon size={16} className="shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-medium">{i.label}</span>
                    <span className="block truncate text-[11.5px] text-muted">{i.hint}</span>
                  </span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
