// Itens da Media Library (pastas e ficheiros) e arrastar-e-largar.
import { useRef, useState, type DragEvent } from "react";
import type { MediaFile, MediaFolder } from "../../lib/types";

export type Item = { kind: "folder"; key: string; folder: MediaFolder } | { kind: "file"; key: string; file: MediaFile };

export const folderKey = (id: number) => `d:${id}`;
export const fileKey = (id: number) => `f:${id}`;

export function folderItem(folder: MediaFolder): Item {
  return { kind: "folder", key: folderKey(folder.id), folder };
}

export function fileItem(file: MediaFile): Item {
  return { kind: "file", key: fileKey(file.id), file };
}

export function itemName(i: Item): string {
  return i.kind === "folder" ? i.folder.name : i.file.name;
}

export function split(items: Item[]): { files: number[]; folders: number[] } {
  return {
    files: items.flatMap((i) => (i.kind === "file" ? [i.file.id] : [])),
    folders: items.flatMap((i) => (i.kind === "folder" ? [i.folder.id] : [])),
  };
}

// "3 ficheiros e 1 pasta"
export function describeItems(items: Item[]): string {
  const { files, folders } = split(items);
  const parts: string[] = [];
  if (folders.length) parts.push(folders.length === 1 ? "1 pasta" : `${folders.length} pastas`);
  if (files.length) parts.push(files.length === 1 ? "1 ficheiro" : `${files.length} ficheiros`);
  return parts.join(" e ") || "nada";
}

// ---------------------------------------------------------------- arrastar

export const DRAG_TYPE = "application/x-fogucms-media";

// o que está a ser arrastado dentro da página (o dataTransfer só se lê no drop)
let dragging: Item[] | null = null;

export function startDrag(e: DragEvent, items: Item[]) {
  dragging = items;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData(DRAG_TYPE, items.map((i) => i.key).join(","));
  // imagem de arrasto: uma etiqueta compacta, como no Drive
  const ghost = document.createElement("div");
  ghost.textContent = items.length === 1 ? itemName(items[0]) : `${items.length} itens`;
  ghost.style.cssText =
    "position:fixed;top:-100px;left:-100px;padding:8px 14px;border-radius:10px;font:500 13px Inter Variable,system-ui,sans-serif;background:#1c1917;color:#fff;box-shadow:0 8px 24px rgb(0 0 0/.25);max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
  document.body.appendChild(ghost);
  e.dataTransfer.setDragImage(ghost, 16, 16);
  setTimeout(() => ghost.remove(), 0);
}

export function endDrag() {
  dragging = null;
}

export function draggedItems(): Item[] | null {
  return dragging;
}

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
const hasItems = (e: DragEvent) => Array.from(e.dataTransfer.types).includes(DRAG_TYPE);

// alvo de largar: ficheiros do computador (carregar) ou itens da página (mover)
export function useDropTarget(
  folderId: number | null,
  handlers: {
    onFiles?: (files: File[], folderId: number | null) => void;
    onItems?: (items: Item[], folderId: number | null) => void;
  },
) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);

  // não se larga uma pasta nela mesma nem um item onde já está
  const accepts = (e: DragEvent) => {
    if (hasFiles(e)) return !!handlers.onFiles;
    if (!hasItems(e) || !handlers.onItems) return false;
    const items = dragging ?? [];
    if (items.some((i) => i.kind === "folder" && i.folder.id === folderId)) return false;
    return !items.every((i) => (i.kind === "folder" ? i.folder.parentId : i.file.folderId) === folderId);
  };

  return {
    over,
    props: {
      onDragEnter: (e: DragEvent) => {
        if (!accepts(e)) return;
        e.preventDefault();
        e.stopPropagation();
        depth.current += 1;
        setOver(true);
      },
      onDragOver: (e: DragEvent) => {
        if (!accepts(e)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = hasFiles(e) ? "copy" : "move";
      },
      onDragLeave: (e: DragEvent) => {
        if (!over) return;
        e.stopPropagation();
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setOver(false);
      },
      onDrop: (e: DragEvent) => {
        depth.current = 0;
        setOver(false);
        if (!accepts(e)) return;
        e.preventDefault();
        e.stopPropagation();
        if (hasFiles(e)) {
          const files = Array.from(e.dataTransfer.files);
          if (files.length) handlers.onFiles?.(files, folderId);
        } else if (dragging) {
          const items = dragging;
          dragging = null;
          handlers.onItems?.(items, folderId);
        }
      },
    },
  };
}
