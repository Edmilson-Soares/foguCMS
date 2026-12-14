// Pastas e ficheiros em grelha ou lista.
import { useState, type DragEvent, type MouseEvent } from "react";
import { Check, ChevronDown, ChevronUp, Folder, MoreVertical, Play } from "lucide-react";
import { relativeTime } from "../../lib/format";
import { extLabel, fileIcon, fileTone, formatKb, isPreviewable, kindOf, previewUrl } from "../../lib/media";
import { fullName } from "../../lib/session";
import type { MediaFile, MediaFolder, MediaSort } from "../../lib/types";
import { endDrag, startDrag, useDropTarget, type Item } from "./model";

// miniatura de um ficheiro: a imagem (variante pequena) ou o ícone do tipo
export function FileThumb({ file, size = 245, className = "", iconSize = 34 }: { file: MediaFile; size?: number; className?: string; iconSize?: number }) {
  const [failed, setFailed] = useState(false);
  const Icon = fileIcon(file);
  if (isPreviewable(file) && !failed) {
    return (
      <img
        src={previewUrl(file, size)}
        alt={file.alternativeText ?? ""}
        loading="lazy"
        draggable={false}
        onError={() => setFailed(true)}
        className={`size-full object-cover ${className}`}
      />
    );
  }
  return (
    <span className={`flex size-full flex-col items-center justify-center gap-1.5 ${className}`}>
      <Icon size={iconSize} strokeWidth={1.5} className={fileTone(file)} />
      {iconSize >= 28 ? <span className="font-mono text-[10.5px] font-medium tracking-wide text-muted">{extLabel(file)}</span> : null}
    </span>
  );
}

export interface ItemHandlers {
  selected: Set<string>;
  focused: string | null;
  onSelect: (item: Item, e: MouseEvent) => void;
  onOpen: (item: Item) => void;
  onContext: (item: Item, e: MouseEvent) => void;
  onToggle: (item: Item) => void;
  dragItems: (item: Item) => Item[];
  onFilesTo: (files: File[], folderId: number | null) => void;
  onItemsTo: (items: Item[], folderId: number | null) => void;
  canMove: boolean;
  canUpload: boolean;
}

function SelectDot({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      className={`flex size-5 items-center justify-center rounded-full border-[1.5px] transition-all ${
        on
          ? "border-ember-500 bg-ember-500 text-white"
          : "border-white/90 bg-black/25 text-transparent opacity-0 shadow-sm backdrop-blur-sm group-hover:opacity-100 hover:bg-black/40"
      }`}
    >
      <Check size={12} strokeWidth={3} />
    </button>
  );
}

function dragProps(item: Item, h: ItemHandlers) {
  return {
    draggable: h.canMove,
    onDragStart: (e: DragEvent) => startDrag(e, h.dragItems(item)),
    onDragEnd: () => endDrag(),
  };
}

function FolderTile({ folder, item, h }: { folder: MediaFolder; item: Item; h: ItemHandlers }) {
  const drop = useDropTarget(folder.id, {
    onFiles: h.canUpload ? h.onFilesTo : undefined,
    onItems: h.canMove ? h.onItemsTo : undefined,
  });
  const on = h.selected.has(item.key);
  const n = folder.fileCount + folder.folderCount;
  return (
    <div
      data-key={item.key}
      role="option"
      aria-selected={on}
      tabIndex={-1}
      {...dragProps(item, h)}
      {...drop.props}
      onClick={(e) => h.onSelect(item, e)}
      onDoubleClick={() => h.onOpen(item)}
      onContextMenu={(e) => h.onContext(item, e)}
      className={`group relative flex h-14 cursor-default items-center gap-3 rounded-xl px-3.5 transition-[background-color,box-shadow] select-none ${
        drop.over
          ? "bg-ember-500/12 ring-2 ring-ember-500"
          : on
            ? "bg-ember-500/10 ring-1 ring-ember-500/60"
            : "bg-surface shadow-surface hover:bg-surface-secondary"
      } ${h.focused === item.key ? "outline-2 outline-offset-2 outline-focus/40" : ""}`}
    >
      <Folder size={20} className={on || drop.over ? "fill-ember-500/25 text-ember-500" : "fill-muted/15 text-muted"} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-medium">{folder.name}</div>
        <div className="truncate text-[11.5px] text-muted">{n === 0 ? "Vazia" : n === 1 ? "1 item" : `${n} itens`}</div>
      </div>
      <button
        type="button"
        aria-label={`Acções de ${folder.name}`}
        onClick={(e) => {
          e.stopPropagation();
          h.onContext(item, e);
        }}
        className="rounded-md p-1 text-muted opacity-0 group-hover:opacity-100 hover:bg-default hover:text-foreground focus-visible:opacity-100"
      >
        <MoreVertical size={15} />
      </button>
    </div>
  );
}

function FileCard({ file, item, h }: { file: MediaFile; item: Item; h: ItemHandlers }) {
  const on = h.selected.has(item.key);
  const kind = kindOf(file.mime);
  return (
    <div
      data-key={item.key}
      role="option"
      aria-selected={on}
      tabIndex={-1}
      {...dragProps(item, h)}
      onClick={(e) => h.onSelect(item, e)}
      onDoubleClick={() => h.onOpen(item)}
      onContextMenu={(e) => h.onContext(item, e)}
      className={`group relative flex cursor-default flex-col overflow-hidden rounded-xl transition-[background-color,box-shadow] select-none ${
        on
          ? "bg-ember-500/10 ring-2 ring-ember-500/70"
          : "bg-surface shadow-surface hover:shadow-[var(--surface-shadow),0_6px_16px_-8px_oklch(0.2_0.01_60/0.25)]"
      } ${h.focused === item.key ? "outline-2 outline-offset-2 outline-focus/40" : ""}`}
    >
      <div className={`relative m-1.5 mb-0 aspect-[4/3] overflow-hidden rounded-[9px] ${on ? "bg-ember-500/5" : "bg-surface-secondary"}`}>
        <FileThumb file={file} className="transition-transform duration-300 group-hover:scale-[1.02]" />
        {kind === "videos" ? (
          <span className="absolute right-2 bottom-2 flex size-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
            <Play size={13} className="ml-0.5 fill-white" />
          </span>
        ) : null}
        <span className="absolute top-2 left-2">
          <SelectDot on={on} onToggle={() => h.onToggle(item)} label={`Seleccionar ${file.name}`} />
        </span>
      </div>
      <div className="flex items-center gap-2 px-3 py-2.5">
        {(() => {
          const Icon = fileIcon(file);
          return <Icon size={15} className={`shrink-0 ${fileTone(file)}`} />;
        })()}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium" title={file.name}>
            {file.name}
          </div>
          <div className="truncate text-[11.5px] text-muted">
            {file.width && file.height ? `${file.width}×${file.height} · ` : ""}
            {formatKb(file.size)}
          </div>
        </div>
        <button
          type="button"
          aria-label={`Acções de ${file.name}`}
          onClick={(e) => {
            e.stopPropagation();
            h.onContext(item, e);
          }}
          className="-mr-1 rounded-md p-1 text-muted opacity-0 group-hover:opacity-100 hover:bg-default hover:text-foreground focus-visible:opacity-100"
        >
          <MoreVertical size={15} />
        </button>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-[12px] font-medium tracking-[0.04em] text-muted uppercase">{children}</h2>;
}

export function ItemGrid({ folders, files, h }: { folders: Item[]; files: Item[]; h: ItemHandlers }) {
  return (
    <div className="flex flex-col gap-8">
      {folders.length > 0 ? (
        <section>
          <SectionTitle>Pastas</SectionTitle>
          <div role="listbox" aria-multiselectable aria-label="Pastas" className="grid grid-cols-[repeat(auto-fill,minmax(208px,1fr))] gap-3">
            {folders.map((i) => (i.kind === "folder" ? <FolderTile key={i.key} folder={i.folder} item={i} h={h} /> : null))}
          </div>
        </section>
      ) : null}
      {files.length > 0 ? (
        <section>
          <SectionTitle>Ficheiros</SectionTitle>
          <div role="listbox" aria-multiselectable aria-label="Ficheiros" className="grid grid-cols-[repeat(auto-fill,minmax(188px,1fr))] gap-3">
            {files.map((i) => (i.kind === "file" ? <FileCard key={i.key} file={i.file} item={i} h={h} /> : null))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- lista

function SortHeader({
  label,
  field,
  sort,
  onSort,
  className = "",
}: {
  label: string;
  field: "name" | "updatedAt" | "size";
  sort: MediaSort;
  onSort: (s: MediaSort) => void;
  className?: string;
}) {
  const [f, dir] = sort.split(":");
  const active = f === field;
  const next: MediaSort =
    active && dir === "asc"
      ? (`${field}:desc` as MediaSort)
      : active
        ? (`${field}:asc` as MediaSort)
        : field === "name"
          ? "name:asc"
          : (`${field}:desc` as MediaSort);
  return (
    <th className={`px-3 py-2 text-left font-medium ${className}`} aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(next)}
        className={`inline-flex items-center gap-1 rounded hover:text-foreground ${active ? "text-foreground" : ""}`}
      >
        {label}
        {active ? dir === "asc" ? <ChevronUp size={13} /> : <ChevronDown size={13} /> : null}
      </button>
    </th>
  );
}

function FolderRow({ folder, item, h }: { folder: MediaFolder; item: Item; h: ItemHandlers }) {
  const drop = useDropTarget(folder.id, {
    onFiles: h.canUpload ? h.onFilesTo : undefined,
    onItems: h.canMove ? h.onItemsTo : undefined,
  });
  const on = h.selected.has(item.key);
  const n = folder.fileCount + folder.folderCount;
  return (
    <tr
      data-key={item.key}
      aria-selected={on}
      {...dragProps(item, h)}
      {...drop.props}
      onClick={(e) => h.onSelect(item, e)}
      onDoubleClick={() => h.onOpen(item)}
      onContextMenu={(e) => h.onContext(item, e)}
      className={`group cursor-default select-none ${drop.over ? "bg-ember-500/12 outline-2 -outline-offset-2 outline-ember-500" : on ? "bg-ember-500/10" : "hover:bg-surface-secondary"}`}
    >
      <td className="py-2 pr-3 pl-4">
        <div className="flex items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center">
            <Folder size={19} className={on ? "fill-ember-500/25 text-ember-500" : "fill-muted/15 text-muted"} />
          </span>
          <span className="truncate font-medium">{folder.name}</span>
        </div>
      </td>
      <td className="truncate px-3 py-2 whitespace-nowrap text-muted">—</td>
      <td className="truncate px-3 py-2 whitespace-nowrap text-muted">{relativeTime(folder.updatedAt)}</td>
      <td className="truncate px-3 py-2 text-right whitespace-nowrap text-muted tabular-nums">{n === 0 ? "Vazia" : n === 1 ? "1 item" : `${n} itens`}</td>
      <RowMenu label={folder.name} item={item} h={h} />
    </tr>
  );
}

function RowMenu({ label, item, h }: { label: string; item: Item; h: ItemHandlers }) {
  return (
    <td className="w-10 py-2 pr-3">
      <button
        type="button"
        aria-label={`Acções de ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          h.onContext(item, e);
        }}
        className="rounded-md p-1 text-muted opacity-0 group-hover:opacity-100 hover:bg-default hover:text-foreground focus-visible:opacity-100"
      >
        <MoreVertical size={15} />
      </button>
    </td>
  );
}

function FileRow({ file, item, h }: { file: MediaFile; item: Item; h: ItemHandlers }) {
  const on = h.selected.has(item.key);
  return (
    <tr
      data-key={item.key}
      aria-selected={on}
      {...dragProps(item, h)}
      onClick={(e) => h.onSelect(item, e)}
      onDoubleClick={() => h.onOpen(item)}
      onContextMenu={(e) => h.onContext(item, e)}
      className={`group cursor-default select-none ${on ? "bg-ember-500/10" : "hover:bg-surface-secondary"}`}
    >
      <td className="py-2 pr-3 pl-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-secondary">
            <FileThumb file={file} size={64} iconSize={16} />
          </span>
          <span className="truncate font-medium" title={file.name}>
            {file.name}
          </span>
        </div>
      </td>
      <td className="truncate px-3 py-2 whitespace-nowrap text-muted">{file.createdBy ? fullName(file.createdBy) : "—"}</td>
      <td className="truncate px-3 py-2 whitespace-nowrap text-muted">{relativeTime(file.updatedAt)}</td>
      <td className="truncate px-3 py-2 text-right whitespace-nowrap text-muted tabular-nums">{formatKb(file.size)}</td>
      <RowMenu label={file.name} item={item} h={h} />
    </tr>
  );
}

export function ItemList({
  folders,
  files,
  h,
  sort,
  onSort,
}: {
  folders: Item[];
  files: Item[];
  h: ItemHandlers;
  sort: MediaSort;
  onSort: (s: MediaSort) => void;
}) {
  return (
    <div className="overflow-hidden rounded-[14px] bg-surface shadow-surface">
      <table className="w-full table-fixed text-[13px]">
        <colgroup>
          <col />
          <col className="w-[150px]" />
          <col className="w-[130px]" />
          <col className="w-[96px]" />
          <col className="w-10" />
        </colgroup>
        <thead className="border-b border-separator text-[12px] text-muted">
          <tr>
            <SortHeader label="Nome" field="name" sort={sort} onSort={onSort} className="pl-4" />
            <th className="px-3 py-2 text-left font-medium">Dono</th>
            <SortHeader label="Modificado" field="updatedAt" sort={sort} onSort={onSort} />
            <SortHeader label="Tamanho" field="size" sort={sort} onSort={onSort} className="text-right [&>button]:ml-auto [&>button]:flex" />
            <th />
          </tr>
        </thead>
        <tbody className="divide-y divide-separator">
          {folders.map((i) => (i.kind === "folder" ? <FolderRow key={i.key} folder={i.folder} item={i} h={h} /> : null))}
          {files.map((i) => (i.kind === "file" ? <FileRow key={i.key} file={i.file} item={i} h={h} /> : null))}
        </tbody>
      </table>
    </div>
  );
}
