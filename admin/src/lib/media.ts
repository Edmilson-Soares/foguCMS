// Apoio à Media Library: tamanhos, tipos, URLs de pré-visualização.
import { File, FileArchive, FileAudio, FileCode, FileImage, FileSpreadsheet, FileText, FileVideo, Presentation, type LucideIcon } from "lucide-react";
import { fileUrl } from "./api";
import type { MediaFile, MediaKind } from "./types";

export const KIND_META: Record<MediaKind, { label: string; plural: string }> = {
  images: { label: "Imagem", plural: "Imagens" },
  videos: { label: "Vídeo", plural: "Vídeos" },
  audios: { label: "Áudio", plural: "Áudios" },
  files: { label: "Ficheiro", plural: "Ficheiros" },
};

export function kindOf(mime: string): MediaKind {
  if (mime.startsWith("image/")) return "images";
  if (mime.startsWith("video/")) return "videos";
  if (mime.startsWith("audio/")) return "audios";
  return "files";
}

// `accept` de um <input type=file> para os tipos permitidos de um campo
export function acceptOf(kinds: MediaKind[] | undefined): string | undefined {
  if (!kinds || kinds.includes("files")) return undefined;
  return kinds
    .map(
      (k) =>
        ({
          images: "image/*",
          videos: "video/*",
          audios: "audio/*",
          files: "",
        })[k],
    )
    .join(",");
}

// tamanho em KB (como a API o dá) → "1,2 MB"
export function formatKb(kb: number): string {
  return formatBytes(kb * 1000);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1000;
  let i = 0;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000;
    i++;
  }
  return `${v.toLocaleString("pt-PT", { maximumFractionDigits: v < 10 ? 1 : 0 })} ${units[i]}`;
}

// a imagem é mostrável no browser? (as SVG servem-se com CSP sandbox: num <img> são seguras)
export function isPreviewable(f: Pick<MediaFile, "mime">): boolean {
  return f.mime.startsWith("image/") && !["image/tiff", "image/x-icon"].includes(f.mime);
}

// URL da melhor variante para uma caixa de `px` de largura
export function previewUrl(f: MediaFile, px = 245): string {
  const fm = f.formats;
  if (fm) {
    const order =
      px <= 245 ? ["thumbnail", "small", "medium", "large"] : px <= 500 ? ["small", "medium", "large"] : px <= 750 ? ["medium", "large"] : ["large"];
    for (const k of order) {
      const v = fm[k as keyof typeof fm];
      if (v) return fileUrl(v.url);
    }
  }
  return fileUrl(f.url);
}

const BY_EXT: Record<string, LucideIcon> = {
  ".pdf": FileText,
  ".doc": FileText,
  ".docx": FileText,
  ".txt": FileText,
  ".md": FileText,
  ".csv": FileSpreadsheet,
  ".xls": FileSpreadsheet,
  ".xlsx": FileSpreadsheet,
  ".ppt": Presentation,
  ".pptx": Presentation,
  ".zip": FileArchive,
  ".json": FileCode,
  ".svg": FileImage,
};

export function fileIcon(f: Pick<MediaFile, "mime" | "ext">): LucideIcon {
  const k = kindOf(f.mime);
  if (k === "images") return FileImage;
  if (k === "videos") return FileVideo;
  if (k === "audios") return FileAudio;
  return BY_EXT[f.ext] ?? File;
}

// cor do ícone por tipo (como no Drive: PDF vermelho, folha verde…)
export function fileTone(f: Pick<MediaFile, "mime" | "ext">): string {
  const k = kindOf(f.mime);
  if (k === "images") return "text-pink-500";
  if (k === "videos") return "text-violet-500";
  if (k === "audios") return "text-amber-500";
  if (f.ext === ".pdf") return "text-red-500";
  if ([".csv", ".xls", ".xlsx"].includes(f.ext)) return "text-emerald-600";
  if ([".doc", ".docx", ".txt", ".md"].includes(f.ext)) return "text-sky-600";
  if ([".ppt", ".pptx"].includes(f.ext)) return "text-orange-500";
  return "text-muted";
}

export function extLabel(f: Pick<MediaFile, "ext" | "mime">): string {
  return (f.ext || "." + (f.mime.split("/")[1] ?? "")).slice(1).toUpperCase();
}

// ---------------------------------------------------------------- Media Library (página)

// descarrega um ficheiro com o nome original (fetch + blob; se falhar, abre noutro separador)
export async function downloadFile(f: Pick<MediaFile, "url" | "name">): Promise<void> {
  const href = fileUrl(f.url);
  try {
    const res = await fetch(href);
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch {
    window.open(href, "_blank", "noopener");
  }
}

// nome sem a extensão (para seleccionar ao renomear, como no Drive)
export function baseName(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(0, i) : name;
}

// comparação sem acentos nem maiúsculas
export function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
