// Painel lateral da Media Library: árvore de pastas e espaço ocupado.
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Folder, FolderOpen, HardDrive } from "lucide-react";
import { formatKb } from "../../lib/media";
import type { MediaFolder, MediaStats } from "../../lib/types";
import { useDropTarget, type Item } from "./model";

interface TreeProps {
  tree: MediaFolder[];
  current: number | null;
  // pastas do caminho actual (abrem-se sozinhas)
  path: number[];
  onOpen: (id: number | null) => void;
  onFilesTo?: (files: File[], folderId: number | null) => void;
  onItemsTo?: (items: Item[], folderId: number | null) => void;
  onContext?: (folder: MediaFolder, e: React.MouseEvent) => void;
}

function Node({
  folder,
  depth,
  byParent,
  open,
  toggle,
  props,
}: {
  folder: MediaFolder;
  depth: number;
  byParent: Map<number | null, MediaFolder[]>;
  open: Set<number>;
  toggle: (id: number) => void;
  props: TreeProps;
}) {
  const children = byParent.get(folder.id) ?? [];
  const expanded = open.has(folder.id);
  const active = props.current === folder.id;
  const drop = useDropTarget(folder.id, {
    onFiles: props.onFilesTo,
    onItems: props.onItemsTo,
  });
  const Icon = active || expanded ? FolderOpen : Folder;
  return (
    <li role="treeitem" aria-expanded={children.length ? expanded : undefined} aria-selected={active}>
      <div
        {...drop.props}
        onClick={() => props.onOpen(folder.id)}
        onContextMenu={(e) => props.onContext?.(folder, e)}
        className={`group flex h-8 cursor-default items-center gap-1 rounded-lg pr-2 text-[13px] transition-colors select-none ${
          drop.over
            ? "bg-ember-500/15 ring-1 ring-ember-500"
            : active
              ? "bg-ember-500/10 font-medium text-ember-700 dark:text-ember-400"
              : "text-foreground/80 hover:bg-default/70"
        }`}
        style={{ paddingLeft: 4 + depth * 14 }}
      >
        <button
          type="button"
          aria-label={expanded ? `Fechar ${folder.name}` : `Abrir ${folder.name}`}
          onClick={(e) => {
            e.stopPropagation();
            toggle(folder.id);
          }}
          className={`flex size-5 shrink-0 items-center justify-center rounded text-muted hover:text-foreground ${children.length ? "" : "invisible"}`}
        >
          <ChevronRight size={13} className={`transition-transform ${expanded ? "rotate-90" : ""}`} />
        </button>
        <Icon size={15} className={`shrink-0 ${active ? "fill-ember-500/20 text-ember-500" : "text-muted"}`} />
        <span className="ml-1 truncate">{folder.name}</span>
      </div>
      {expanded && children.length ? (
        <ul role="group">
          {children.map((c) => (
            <Node key={c.id} folder={c} depth={depth + 1} byParent={byParent} open={open} toggle={toggle} props={props} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function FolderTree(props: TreeProps) {
  const { tree, path, current, onOpen } = props;
  const byParent = useMemo(() => {
    const m = new Map<number | null, MediaFolder[]>();
    for (const f of tree) {
      const list = m.get(f.parentId) ?? [];
      list.push(f);
      m.set(f.parentId, list);
    }
    return m;
  }, [tree]);
  const [open, setOpen] = useState<Set<number>>(() => new Set(path));
  const pathKey = path.join(",");
  useEffect(() => {
    if (pathKey === "") return;
    setOpen((o) => {
      const n = new Set(o);
      for (const id of pathKey.split(",")) n.add(Number(id));
      return n;
    });
  }, [pathKey]);
  const toggle = (id: number) =>
    setOpen((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const rootDrop = useDropTarget(null, {
    onFiles: props.onFilesTo,
    onItems: props.onItemsTo,
  });
  const roots = byParent.get(null) ?? [];

  return (
    <ul role="tree" aria-label="Pastas" className="flex flex-col gap-px">
      <li role="treeitem" aria-selected={current === null} aria-expanded>
        <div
          {...rootDrop.props}
          onClick={() => onOpen(null)}
          className={`flex h-8 cursor-default items-center gap-2 rounded-lg px-2 text-[13px] transition-colors select-none ${
            rootDrop.over
              ? "bg-ember-500/15 ring-1 ring-ember-500"
              : current === null
                ? "bg-ember-500/10 font-medium text-ember-700 dark:text-ember-400"
                : "text-foreground/80 hover:bg-default/70"
          }`}
        >
          <HardDrive size={15} className={current === null ? "text-ember-500" : "text-muted"} />
          <span className="truncate">A minha biblioteca</span>
        </div>
        {roots.length ? (
          <ul role="group" className="flex flex-col gap-px">
            {roots.map((f) => (
              <Node key={f.id} folder={f} depth={1} byParent={byParent} open={open} toggle={toggle} props={props} />
            ))}
          </ul>
        ) : null}
      </li>
    </ul>
  );
}

const SEGMENTS: { key: keyof MediaStats; label: string; color: string }[] = [
  { key: "images", label: "Imagens", color: "bg-pink-500" },
  { key: "videos", label: "Vídeos", color: "bg-violet-500" },
  { key: "audios", label: "Áudios", color: "bg-amber-500" },
  { key: "others", label: "Outros", color: "bg-sky-500" },
];

export function StatsCard({ stats }: { stats: MediaStats | null }) {
  if (!stats) return <div className="h-[104px] animate-pulse rounded-xl bg-default/50" />;
  const total = stats.files || 1;
  return (
    <div className="rounded-xl bg-surface p-3.5 shadow-surface">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-medium text-muted">Espaço ocupado</span>
        <span className="text-[13px] font-semibold tabular-nums">{formatKb(stats.size)}</span>
      </div>
      <div className="mt-2.5 flex h-1.5 gap-px overflow-hidden rounded-full bg-default" aria-hidden>
        {SEGMENTS.map((s) =>
          stats[s.key] > 0 ? <span key={s.key} className={`${s.color} h-full`} style={{ width: `${((stats[s.key] as number) / total) * 100}%` }} /> : null,
        )}
      </div>
      <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11.5px] text-muted">
        {SEGMENTS.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className={`size-1.5 rounded-full ${s.color}`} />
            <span className="flex-1 truncate">{s.label}</span>
            <span className="tabular-nums">{stats[s.key]}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2.5 border-t border-separator pt-2 text-[11.5px] text-muted">
        {stats.files === 1 ? "1 ficheiro" : `${stats.files} ficheiros`} · {stats.folders === 1 ? "1 pasta" : `${stats.folders} pastas`}
      </div>
    </div>
  );
}
