import { useState } from "react";
import { Link, Outlet, useNavigate, useRouter } from "@tanstack/react-router";
import { Tooltip } from "@heroui/react";
import {
  Blocks,
  FileText,
  Image,
  LayoutDashboard,
  LogOut,
  Moon,
  Puzzle,
  Rocket,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Webhook,
  type LucideIcon,
} from "lucide-react";
import { api, setToken } from "../lib/api";
import { applyTheme, currentTheme, type Theme } from "../lib/theme";
import { Logo } from "./ui";

interface NavItem {
  to?: "/" | "/content-manager" | "/content-types";
  label: string;
  icon: LucideIcon;
  phase?: number;
}

const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Conteúdo",
    items: [
      { to: "/", label: "Visão geral", icon: LayoutDashboard },
      { to: "/content-manager", label: "Content Manager", icon: FileText },
      { label: "Media Library", icon: Image, phase: 4 },
      { label: "Releases", icon: Rocket, phase: 5 },
    ],
  },
  {
    title: "Construir",
    items: [
      { to: "/content-types", label: "Content-Type Builder", icon: Blocks },
      { label: "Webhooks", icon: Webhook, phase: 5 },
      { label: "Plugins", icon: Puzzle, phase: 6 },
    ],
  },
  {
    title: "Administração",
    items: [
      { label: "Utilizadores", icon: Users, phase: 3 },
      { label: "Papéis e permissões", icon: ShieldCheck, phase: 3 },
      { label: "Definições", icon: Settings, phase: 2 },
    ],
  },
];

const host = api.base.replace(/^https?:\/\//, "");

function NavLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  const base = "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors";
  if (!item.to) {
    return (
      <Tooltip delay={300} closeDelay={0}>
        <Tooltip.Trigger>
          <span className={`${base} cursor-default text-muted/70`} aria-disabled>
            <Icon size={16} className="opacity-60" />
            <span className="flex-1 truncate">{item.label}</span>
            <span className="rounded-md border border-border px-1.5 text-[10px] leading-4 font-medium tracking-wide uppercase">F{item.phase}</span>
          </span>
        </Tooltip.Trigger>
        <Tooltip.Content placement="right">Disponível na fase {item.phase}</Tooltip.Content>
      </Tooltip>
    );
  }
  return (
    <Link
      to={item.to}
      activeOptions={{ exact: item.to === "/" }}
      className={`${base} text-foreground/70 hover:bg-default/70 hover:text-foreground`}
      activeProps={{ className: "!bg-surface !text-foreground font-medium shadow-surface [&>svg]:text-ember-500" }}
    >
      <Icon size={16} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export function AppShell() {
  const navigate = useNavigate();
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>(currentTheme());

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  };

  const logout = () => {
    setToken(null);
    router.invalidate();
    navigate({ to: "/login" });
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <aside className="flex w-[260px] shrink-0 flex-col border-r border-separator bg-sidebar">
        <div className="flex h-16 items-center gap-3 px-5">
          <Logo size={30} />
          <div className="leading-tight">
            <div className="text-[15px] font-semibold tracking-[-0.01em]">FoguCMS</div>
            <div className="text-[11px] text-muted">Headless CMS · fase 1</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pt-2 pb-4" aria-label="Menu principal">
          {GROUPS.map((g) => (
            <div key={g.title} className="mb-5">
              <div className="mb-1.5 px-2.5 text-[11px] font-medium tracking-[0.06em] text-muted uppercase">{g.title}</div>
              <div className="flex flex-col gap-0.5">
                {g.items.map((item) => (
                  <NavLink key={item.label} item={item} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-separator p-3">
          <div className="flex items-center gap-2 rounded-lg px-2.5 py-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-muted" title={api.base}>
              {host}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex size-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-default hover:text-foreground"
              aria-label={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
              title={theme === "dark" ? "Tema claro" : "Tema escuro"}
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex size-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-default hover:text-foreground"
              aria-label="Sair"
              title="Sair"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}

// página com scroll próprio e largura confortável
export function Page({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="h-full overflow-y-auto">
      <div className={`animate-rise mx-auto px-10 py-10 ${wide ? "max-w-[1400px]" : "max-w-6xl"}`}>{children}</div>
    </div>
  );
}
