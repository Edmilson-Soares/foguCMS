// Peças partilhadas do painel.
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button, Skeleton, Tooltip } from "@heroui/react";
import { Check, ChevronRight, Copy, Flame, type LucideIcon } from "lucide-react";
import type { EntryStatus } from "../lib/types";

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-ember-400 to-ember-600 text-white shadow-[0_1px_2px_rgb(0_0_0/0.2),inset_0_1px_0_rgb(255_255_255/0.25)]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Flame size={size * 0.56} strokeWidth={2.25} />
    </span>
  );
}

export interface Crumb {
  label: string;
  to?: string;
  params?: Record<string, string>;
}

export function PageHeader({
  title,
  description,
  crumbs,
  actions,
  badge,
}: {
  title: ReactNode;
  description?: ReactNode;
  crumbs?: Crumb[];
  actions?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-3">
      {crumbs && crumbs.length > 0 ? (
        <nav aria-label="Caminho" className="flex items-center gap-1 text-[13px] text-muted">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 ? <ChevronRight size={14} className="opacity-50" /> : null}
              {c.to ? (
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                <Link to={c.to as any} params={c.params as any} className="rounded transition-colors hover:text-foreground">
                  {c.label}
                </Link>
              ) : (
                <span className="text-foreground/80">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="truncate text-[26px] leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
            {badge}
          </div>
          {description ? <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
      <div className="relative mb-5">
        <div className="absolute inset-0 scale-150 rounded-full bg-[var(--app-glow)] blur-2xl" />
        <div className="relative flex size-12 items-center justify-center rounded-2xl bg-surface shadow-surface">
          <Icon size={22} className="text-ember-500" />
        </div>
      </div>
      <h3 className="text-[15px] font-semibold">{title}</h3>
      {description ? <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function IconButton({
  label,
  icon: Icon,
  onPress,
  variant = "ghost",
  isDisabled,
}: {
  label: string;
  icon: LucideIcon;
  onPress?: () => void;
  variant?: "ghost" | "tertiary" | "danger-soft" | "secondary";
  isDisabled?: boolean;
}) {
  return (
    <Tooltip delay={400} closeDelay={0}>
      <Button isIconOnly size="sm" variant={variant} aria-label={label} onPress={onPress} isDisabled={isDisabled}>
        <Icon size={16} />
      </Button>
      <Tooltip.Content>{label}</Tooltip.Content>
    </Tooltip>
  );
}

const STATUS = {
  published: { label: "Publicado", dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-500/10" },
  modified: { label: "Modificado", dot: "bg-amber-500", text: "text-amber-700 dark:text-amber-400", bg: "bg-amber-500/12" },
  draft: { label: "Rascunho", dot: "bg-zinc-400", text: "text-zinc-600 dark:text-zinc-300", bg: "bg-zinc-500/10" },
};

export function StatusBadge({ status }: { status?: EntryStatus }) {
  if (!status) return null;
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}>
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function Pill({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "accent" }) {
  const cls = tone === "accent" ? "bg-ember-500/10 text-ember-600 dark:text-ember-400" : "bg-default text-foreground/70";
  return <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>;
}

export function CopyButton({ value, label = "Copiar" }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <IconButton
      label={done ? "Copiado" : label}
      icon={done ? Check : Copy}
      onPress={() => {
        void navigator.clipboard.writeText(value);
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
    />
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3 rounded-[14px] bg-surface p-5 shadow-surface">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-4 w-1/3 rounded-md" />
          <Skeleton className="h-4 w-1/6 rounded-md" />
          <Skeleton className="ml-auto h-4 w-20 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function Section({ title, description, children, aside }: { title: string; description?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-[14px] bg-surface shadow-surface">
      <div className="flex items-start justify-between gap-4 border-b border-separator px-5 py-4">
        <div>
          <h2 className="text-[14px] font-semibold">{title}</h2>
          {description ? <p className="mt-0.5 text-[13px] text-muted">{description}</p> : null}
        </div>
        {aside}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
