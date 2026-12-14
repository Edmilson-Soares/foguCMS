// Pré-visualização em ecrã inteiro, com setas para o ficheiro anterior e o seguinte.
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button } from "@heroui/react";
import { ChevronLeft, ChevronRight, Download, ExternalLink, Info, X } from "lucide-react";
import { fileUrl } from "../../lib/api";
import { downloadFile, extLabel, fileIcon, fileTone, formatKb, isPreviewable, kindOf, previewUrl } from "../../lib/media";
import type { MediaFile } from "../../lib/types";

function Tool({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-9 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
    >
      {children}
    </button>
  );
}

export function Lightbox({
  files,
  index,
  onIndex,
  onClose,
  onDetails,
}: {
  files: MediaFile[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  onDetails: (f: MediaFile) => void;
}) {
  const f = files[index];
  const prev = index > 0 ? () => onIndex(index - 1) : null;
  const next = index < files.length - 1 ? () => onIndex(index + 1) : null;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && prev) prev();
      else if (e.key === "ArrowRight" && next) next();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });

  if (!f) return null;
  const kind = kindOf(f.mime);
  const url = fileUrl(f.url);
  const Icon = fileIcon(f);

  return createPortal(
    <div
      role="dialog"
      aria-modal
      aria-label={`Pré-visualização de ${f.name}`}
      className="fixed inset-0 z-50 flex flex-col bg-[oklch(0.13_0.004_60/0.96)] text-white backdrop-blur-sm"
    >
      <header className="flex h-14 shrink-0 items-center gap-3 px-4">
        <Tool label="Fechar" onClick={onClose}>
          <X size={18} />
        </Tool>
        <Icon size={17} className={fileTone(f)} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-medium">{f.name}</div>
          <div className="truncate text-[11.5px] text-white/55">
            {index + 1} de {files.length} · {formatKb(f.size)}
            {f.width && f.height ? ` · ${f.width}×${f.height}` : ""}
          </div>
        </div>
        <Tool label="Descarregar" onClick={() => void downloadFile(f)}>
          <Download size={17} />
        </Tool>
        <Tool label="Abrir num novo separador" onClick={() => window.open(url, "_blank", "noopener")}>
          <ExternalLink size={17} />
        </Tool>
        <Tool label="Detalhes" onClick={() => onDetails(f)}>
          <Info size={17} />
        </Tool>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-20 pb-10" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {kind === "images" && isPreviewable(f) ? (
          <img
            key={f.id}
            src={previewUrl(f, 1000)}
            alt={f.alternativeText ?? ""}
            className="animate-rise max-h-full max-w-full rounded-md object-contain shadow-2xl"
          />
        ) : kind === "videos" ? (
          <video key={f.id} src={url} controls autoPlay className="max-h-full max-w-full rounded-md shadow-2xl" />
        ) : kind === "audios" ? (
          <div className="flex w-[420px] flex-col items-center gap-6 rounded-2xl bg-white/5 p-8">
            <Icon size={56} strokeWidth={1.3} className={fileTone(f)} />
            <audio key={f.id} src={url} controls autoPlay className="w-full" />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 rounded-2xl bg-white/5 px-14 py-12 text-center">
            <Icon size={64} strokeWidth={1.2} className={fileTone(f)} />
            <div>
              <div className="font-mono text-[12px] tracking-wide text-white/50">{extLabel(f)}</div>
              <p className="mt-1 text-[14px] text-white/80">Não há pré-visualização para este tipo de ficheiro.</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onPress={() => void downloadFile(f)}>
                <Download size={14} /> Descarregar
              </Button>
              <Button size="sm" variant="secondary" onPress={() => window.open(url, "_blank", "noopener")}>
                <ExternalLink size={14} /> Abrir
              </Button>
            </div>
          </div>
        )}

        {prev ? (
          <button
            type="button"
            aria-label="Anterior"
            onClick={prev}
            className="absolute top-1/2 left-4 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <ChevronLeft size={22} />
          </button>
        ) : null}
        {next ? (
          <button
            type="button"
            aria-label="Seguinte"
            onClick={next}
            className="absolute top-1/2 right-4 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <ChevronRight size={22} />
          </button>
        ) : null}
      </div>
      {f.caption ? <p className="pb-5 text-center text-[13px] text-white/70">{f.caption}</p> : null}
    </div>,
    document.body,
  );
}
