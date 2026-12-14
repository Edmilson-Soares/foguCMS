import { useState, type ReactNode } from "react";
import { Link, Outlet, useNavigate } from "@tanstack/react-router";
import { Button, Chip, Separator } from "@heroui/react";
import { api, setToken } from "../lib/api";
import { applyTheme, currentTheme, type Theme } from "../lib/theme";

interface NavItem {
  to?: string;
  label: string;
  soon?: string;
}

// menu do §11.1 da especificação; os módulos de fases seguintes ficam assinalados
const NAV: NavItem[] = [
  { to: "/", label: "Dashboard" },
  { to: "/content-manager", label: "Content Manager" },
  { to: "/content-types", label: "Content-Type Builder" },
  { label: "Media Library", soon: "fase 4" },
  { label: "Releases", soon: "fase 5" },
  { label: "Users", soon: "fase 3" },
  { label: "Roles & Permissions", soon: "fase 3" },
  { label: "Webhooks", soon: "fase 5" },
  { label: "Plugins", soon: "fase 6" },
  { label: "Settings", soon: "fase 2" },
];

export function Layout() {
  const navigate = useNavigate();
  const [theme, setTheme] = useState<Theme>(currentTheme());

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="flex w-64 shrink-0 flex-col gap-1 border-r border-default p-4">
        <div className="mb-4 px-2">
          <div className="text-lg font-semibold">FoguCMS</div>
          <div className="text-xs text-muted">{api.base}</div>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Menu principal">
          {NAV.map((item) =>
            item.to ? (
              <Link
                key={item.label}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                className="rounded-lg px-3 py-2 text-sm hover:bg-default"
                activeProps={{ className: "bg-default font-medium" }}
              >
                {item.label}
              </Link>
            ) : (
              <span key={item.label} className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-muted">
                {item.label}
                <Chip size="sm" variant="soft">
                  {item.soon}
                </Chip>
              </span>
            ),
          )}
        </nav>
        <Separator className="my-4" />
        <div className="mt-auto flex flex-col gap-2">
          <Button size="sm" variant="ghost" onPress={toggleTheme}>
            {theme === "dark" ? "Tema claro" : "Tema escuro"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onPress={() => {
              setToken(null);
              navigate({ to: "/login" });
            }}
          >
            Sair
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-8">
        <Outlet />
      </main>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
