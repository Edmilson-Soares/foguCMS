import { useState } from "react";
import { Link, Outlet, getRouteApi, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { Dropdown, Tooltip, toast } from "@heroui/react";
import {
  Blocks,
  ChevronsUpDown,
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
  UserRound,
  Users,
  Webhook,
  type LucideIcon,
} from "lucide-react";
import { api, setToken } from "../lib/api";
import { can, fullName, isSuperAdmin, roleMeta } from "../lib/session";
import { UPLOAD_SUBJECT } from "../lib/types";
import { applyTheme, currentTheme, type Theme } from "../lib/theme";
import { Logo } from "./ui";
import { UserAvatar } from "./ui-account";

type To = "/" | "/content-manager" | "/media" | "/content-types" | "/settings" | "/settings/end-users" | "/settings/roles";

interface NavItem {
  to?: To;
  label: string;
  icon: LucideIcon;
  phase?: number;
  superAdmin?: boolean;
  // só com permissão de leitura da Media Library
  media?: boolean;
  // caminhos que contam como esta secção (por omissão, `to` e o que está abaixo)
  match?: (path: string) => boolean;
}

const ACCESS_PATHS = ["/settings/end-users", "/settings/roles", "/settings/api-roles"];
const under = (path: string, base: string) => path === base || path.startsWith(base + "/");

const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Conteúdo",
    items: [
      { to: "/", label: "Visão geral", icon: LayoutDashboard },
      { to: "/content-manager", label: "Content Manager", icon: FileText },
      { to: "/media", label: "Media Library", icon: Image, media: true },
      { label: "Releases", icon: Rocket, phase: 5 },
    ],
  },
  {
    title: "Construir",
    items: [
      { to: "/content-types", label: "Content-Type Builder", icon: Blocks, superAdmin: true },
      { label: "Webhooks", icon: Webhook, phase: 5 },
      { label: "Plugins", icon: Puzzle, phase: 6 },
    ],
  },
  {
    title: "Administração",
    items: [
      { to: "/settings", label: "Definições", icon: Settings, match: (p) => under(p, "/settings") && !ACCESS_PATHS.some((a) => under(p, a)) },
      { to: "/settings/end-users", label: "Utilizadores da API", icon: Users, superAdmin: true },
      {
        to: "/settings/roles",
        label: "Papéis e permissões",
        icon: ShieldCheck,
        superAdmin: true,
        match: (p) => under(p, "/settings/roles") || under(p, "/settings/api-roles"),
      },
    ],
  },
];

const app = getRouteApi("/_app");

function NavLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  const path = useRouterState({ select: (s) => s.location.pathname });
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
  const active = item.match ? item.match(path) : item.to === "/" ? path === "/" : under(path, item.to);
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      className={`${base} ${active ? "bg-surface font-medium text-foreground shadow-surface [&>svg]:text-ember-500" : "text-foreground/70 hover:bg-default/70 hover:text-foreground"}`}
    >
      <Icon size={16} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function UserMenu() {
  const { me } = app.useRouteContext();
  const navigate = useNavigate();
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>(currentTheme());

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // a sessão pode já ter expirado: sair na mesma
    }
    setToken(null);
    toast.success("Sessão terminada");
    await router.invalidate();
    await navigate({ to: "/login" });
  };

  const onAction = (key: React.Key) => {
    if (key === "profile") void navigate({ to: "/settings/profile" });
    else if (key === "sessions") void navigate({ to: "/settings/sessions" });
    else if (key === "theme") {
      const next = theme === "dark" ? "light" : "dark";
      applyTheme(next);
      setTheme(next);
    } else if (key === "logout") void logout();
  };

  return (
    <Dropdown>
      <Dropdown.Trigger
        aria-label="Menu da conta"
        className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors outline-none hover:bg-default/70 focus-visible:ring-2 focus-visible:ring-focus/50"
      >
        <UserAvatar user={me} size={32} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-medium">{fullName(me) || "Administrador"}</span>
          <span className="block truncate text-[11.5px] font-normal text-muted">{me.service ? "Token de serviço" : roleMeta(me.role, me.roleName).label}</span>
        </span>
        <ChevronsUpDown size={14} className="text-muted" />
      </Dropdown.Trigger>
      <Dropdown.Popover placement="top start" className="min-w-[232px]">
        <div className="border-b border-separator px-3 py-2.5">
          <div className="truncate text-[13px] font-medium">{fullName(me)}</div>
          <div className="truncate text-[12px] text-muted">{me.email ?? "sem email"}</div>
        </div>
        <Dropdown.Menu onAction={onAction} aria-label="Conta">
          <Dropdown.Item id="profile" textValue="Perfil">
            <UserRound size={15} /> Perfil
          </Dropdown.Item>
          <Dropdown.Item id="sessions" textValue="Sessões">
            <ShieldCheck size={15} /> Sessões
          </Dropdown.Item>
          <Dropdown.Item id="theme" textValue="Tema">
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />} {theme === "dark" ? "Tema claro" : "Tema escuro"}
          </Dropdown.Item>
          <Dropdown.Item id="logout" textValue="Terminar sessão" variant="danger">
            <LogOut size={15} /> Terminar sessão
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

export function AppShell() {
  const { me, settings, permissions } = app.useRouteContext();
  const groups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => (!i.superAdmin || isSuperAdmin(me)) && (!i.media || can(permissions, "read", UPLOAD_SUBJECT))),
  }));

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <aside className="flex w-[260px] shrink-0 flex-col border-r border-separator bg-sidebar">
        <div className="flex h-16 items-center gap-3 px-5">
          <Logo size={30} />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-[15px] font-semibold tracking-[-0.01em]">{settings.projectName}</div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span className="truncate font-mono" title={api.base}>
                {api.base.replace(/^https?:\/\//, "")}
              </span>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pt-2 pb-4" aria-label="Menu principal">
          {groups.map((g) => (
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

        <div className="border-t border-separator p-2">
          <UserMenu />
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
