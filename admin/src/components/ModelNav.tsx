// Barra secundária com a lista de modelos (Builder e Content Manager).
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import type { ContentType } from "../lib/types";

export function ModelNav({
  title,
  types,
  to,
  action,
  counts,
}: {
  title: string;
  types: ContentType[];
  to: "/content-types/$uid" | "/content-manager/$uid";
  action?: ReactNode;
  counts?: Record<string, number>;
}) {
  const [q, setQ] = useState("");
  const match = (t: ContentType) => t.definition.displayName.toLowerCase().includes(q.trim().toLowerCase());
  const groups = [
    { title: "Collection types", list: types.filter((t) => t.definition.kind === "collectionType" && match(t)) },
    { title: "Single types", list: types.filter((t) => t.definition.kind === "singleType" && match(t)) },
  ];
  return (
    <aside className="flex w-[248px] shrink-0 flex-col border-r border-separator">
      <div className="flex h-16 items-center justify-between gap-2 px-4">
        <h2 className="text-[14px] font-semibold">{title}</h2>
        {action}
      </div>
      <div className="px-3 pb-3">
        <label className="flex h-8 items-center gap-2 rounded-lg bg-surface px-2.5 shadow-field focus-within:ring-2 focus-within:ring-focus/40">
          <Search size={14} className="text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Procurar modelos"
            aria-label="Procurar modelos"
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted"
          />
        </label>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-6">
        {groups.map((g) => (
          <div key={g.title} className="mt-3">
            <div className="mb-1 flex items-center justify-between px-2 text-[11px] font-medium tracking-[0.06em] text-muted uppercase">
              {g.title}
              <span className="tabular-nums">{g.list.length}</span>
            </div>
            {g.list.length === 0 ? (
              <div className="px-2 py-1.5 text-[12.5px] text-muted/70">{q ? "Sem resultados" : "Nenhum"}</div>
            ) : (
              g.list.map((t) => (
                <Link
                  key={t.uid}
                  to={to}
                  params={{ uid: t.uid }}
                  className="flex h-8 items-center gap-2 rounded-lg px-2 text-[13.5px] text-foreground/75 transition-colors hover:bg-default/70 hover:text-foreground"
                  activeProps={{ className: "!bg-surface !text-foreground font-medium shadow-surface" }}
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-ember-500/70" />
                  <span className="flex-1 truncate">{t.definition.displayName}</span>
                  {counts ? <span className="text-[11.5px] text-muted tabular-nums">{counts[t.uid] ?? 0}</span> : null}
                </Link>
              ))
            )}
          </div>
        ))}
      </nav>
    </aside>
  );
}
