// Campo media no editor de entradas: um ficheiro (cartão grande) ou vários
// (grelha que se reordena a arrastar). Ficheiros largados aqui são carregados
// para a raiz da Media Library e ligados ao campo.
import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { Link, getRouteApi } from "@tanstack/react-router";
import { Button, Tooltip, toast } from "@heroui/react";
import { CloudUpload, ExternalLink, GripVertical, ImagePlus, Plus, Replace, X } from "lucide-react";
import { uploadFiles } from "../../lib/api";
import { describe } from "../../lib/errors";
import { extLabel, formatKb, KIND_META, kindOf } from "../../lib/media";
import { can } from "../../lib/session";
import { MEDIA_KINDS, UPLOAD_SUBJECT, type Attribute, type MediaFile } from "../../lib/types";
import { FileThumb, MediaPicker } from "./MediaPicker";

const app = getRouteApi("/_app");

function meta(f: MediaFile) {
  return [extLabel(f), formatKb(f.size), f.width && f.height ? `${f.width}×${f.height}` : null].filter(Boolean).join(" · ");
}

// abre o ficheiro na Media Library (na pasta onde está)
function OpenInLibrary({ file }: { file: MediaFile }) {
  return (
    <Tooltip delay={400} closeDelay={0}>
      <Tooltip.Trigger>
        <Link
          to="/media"
          search={{ folder: file.folderId ?? undefined, file: file.id } as never}
          aria-label="Abrir na Media Library"
          className="flex size-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-default hover:text-foreground"
        >
          <ExternalLink size={14} />
        </Link>
      </Tooltip.Trigger>
      <Tooltip.Content>Abrir na Media Library</Tooltip.Content>
    </Tooltip>
  );
}

export function MediaField({
  attr,
  label,
  value,
  onChange,
  error,
  readOnly,
}: {
  attr: Attribute;
  label: ReactNode;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
  readOnly?: boolean;
}) {
  const { permissions } = app.useRouteContext();
  const canPick = !!can(permissions, "read", UPLOAD_SUBJECT);
  const canUpload = !!can(permissions, "create", UPLOAD_SUBJECT);
  const multiple = !!attr.multiple;
  const allowed = attr.allowedTypes && attr.allowedTypes.length > 0 && attr.allowedTypes.length < MEDIA_KINDS.length ? attr.allowedTypes : null;
  const files: MediaFile[] = multiple ? ((value as MediaFile[]) ?? []) : value ? [value as MediaFile] : [];
  const [picking, setPicking] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [dropping, setDropping] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const depth = useRef(0);

  const set = (list: MediaFile[]) => onChange(multiple ? list : (list[0] ?? null));
  const locked = readOnly;
  const kindsLabel = allowed ? allowed.map((k) => KIND_META[k].plural.toLowerCase()).join(", ") : null;

  const upload = async (list: File[]) => {
    if (locked || !canUpload || list.length === 0) return;
    let ok = allowed ? list.filter((f) => allowed.includes(kindOf(f.type || "application/octet-stream"))) : list;
    if (ok.length < list.length)
      toast.warning("Há ficheiros que este campo não aceita", {
        description: `Só ${kindsLabel}.`,
      });
    if (!multiple) ok = ok.slice(0, 1);
    if (ok.length === 0) return;
    setProgress(0);
    try {
      const created = await uploadFiles(ok, {
        onProgress: (p) => setProgress(p.loaded / p.total),
      });
      set(multiple ? [...files, ...created.filter((c) => !files.some((f) => f.id === c.id))] : created.slice(0, 1));
      toast.success(created.length === 1 ? "Ficheiro carregado" : `${created.length} ficheiros carregados`, {
        description: "Ficou na raiz da Media Library.",
      });
    } catch (e) {
      toast.danger(describe(e));
    } finally {
      setProgress(null);
    }
  };

  const external = (e: DragEvent) => e.dataTransfer.types.includes("Files");
  const dropHandlers =
    locked || !canUpload
      ? {}
      : {
          onDragEnter: (e: DragEvent) => {
            if (!external(e)) return;
            depth.current++;
            setDropping(true);
          },
          onDragLeave: (e: DragEvent) => {
            if (!external(e)) return;
            depth.current = Math.max(0, depth.current - 1);
            if (depth.current === 0) setDropping(false);
          },
          onDragOver: (e: DragEvent) => {
            if (external(e)) e.preventDefault();
          },
          onDrop: (e: DragEvent) => {
            if (!external(e)) return;
            e.preventDefault();
            depth.current = 0;
            setDropping(false);
            void upload(Array.from(e.dataTransfer.files));
          },
        };

  // reordenar (só vários ficheiros)
  const reorder = (from: number, to: number) => {
    if (from === to) return;
    const next = [...files];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    set(next);
  };

  const hint = locked
    ? "O seu papel não deixa alterar este campo"
    : [multiple ? "Vários ficheiros; arraste para mudar a ordem" : "Um ficheiro", kindsLabel ? `só ${kindsLabel}` : null].filter(Boolean).join(" · ") + ".";

  const overlay =
    dropping || progress !== null ? (
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ember-500 bg-surface/85 backdrop-blur-[2px]">
        <CloudUpload size={22} className="text-ember-500" />
        {progress !== null ? (
          <>
            <span className="text-[13px] font-medium">A carregar… {Math.round(progress * 100)}%</span>
            <span className="h-1.5 w-40 overflow-hidden rounded-full bg-default">
              <span className="block h-full rounded-full bg-ember-500 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </span>
          </>
        ) : (
          <span className="text-[13px] font-medium">Largue para carregar {multiple ? "e juntar" : "e usar"}</span>
        )}
      </div>
    ) : null;

  const picker = (
    <MediaPicker
      isOpen={picking}
      onClose={() => setPicking(false)}
      multiple={multiple}
      allowedTypes={attr.allowedTypes}
      selected={files}
      title={`${multiple ? "Ficheiros" : "Ficheiro"} para ${attr.name}`}
      onConfirm={(list) => {
        set(list);
        setPicking(false);
      }}
    />
  );

  const addLabel = canPick ? (multiple ? "Adicionar" : "Escolher") : "Carregar";
  const add = () => (canPick ? setPicking(true) : undefined);

  // ---------------------------------------------------------------- um ficheiro
  if (!multiple) {
    const f = files[0];
    return (
      <div className="flex flex-col gap-2">
        {label}
        <div className="relative" {...dropHandlers}>
          {f ? (
            <div className="group overflow-hidden rounded-xl bg-surface shadow-field">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-default/50">
                <FileThumb file={f} px={750} />
                <span className="absolute top-2 right-2 flex items-center gap-1 rounded-lg bg-surface/90 p-0.5 opacity-0 shadow-sm backdrop-blur transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                  <OpenInLibrary file={f} />
                  {!locked ? (
                    <Tooltip delay={400} closeDelay={0}>
                      <Tooltip.Trigger>
                        <button
                          type="button"
                          aria-label="Remover ficheiro"
                          onClick={() => set([])}
                          className="flex size-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                        >
                          <X size={14} />
                        </button>
                      </Tooltip.Trigger>
                      <Tooltip.Content>Remover do campo</Tooltip.Content>
                    </Tooltip>
                  ) : null}
                </span>
              </div>
              <div className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium" title={f.name}>
                    {f.name}
                  </div>
                  <div className="truncate text-[11.5px] text-muted" title={f.alternativeText ?? undefined}>
                    {meta(f)}
                    {kindOf(f.mime) === "images" ? (f.alternativeText ? ` · alt: ${f.alternativeText}` : " · sem texto alternativo") : ""}
                  </div>
                </div>
                {!locked && canPick ? (
                  <Button size="sm" variant="secondary" onPress={add} className="shrink-0">
                    <Replace size={14} /> Substituir
                  </Button>
                ) : null}
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={locked || (!canPick && !canUpload)}
              onClick={add}
              className="flex w-full items-center gap-4 rounded-xl border border-dashed border-border bg-surface-secondary/40 p-4 text-left transition-colors outline-none enabled:hover:border-ember-500/60 enabled:hover:bg-ember-500/[0.04] focus-visible:ring-2 focus-visible:ring-focus/50 disabled:cursor-not-allowed"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-pink-500/10 text-pink-600 dark:text-pink-400">
                <ImagePlus size={19} />
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-medium">
                  {locked ? "Nenhum ficheiro" : canPick ? "Escolher da Media Library" : "Sem acesso à Media Library"}
                </span>
                <span className="block text-[12.5px] text-muted">
                  {locked
                    ? "—"
                    : canUpload
                      ? "Ou arraste um ficheiro para aqui."
                      : canPick
                        ? "Escolha um ficheiro já carregado."
                        : "Peça acesso a um administrador."}
                </span>
              </span>
            </button>
          )}
          {overlay}
        </div>
        {error ? <span className="text-[12px] text-danger">{error}</span> : <span className="text-[12px] text-muted">{hint}</span>}
        {picker}
      </div>
    );
  }

  // ---------------------------------------------------------------- vários ficheiros
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end justify-between gap-3">
        {label}
        {files.length > 0 ? (
          <span className="text-[12px] text-muted tabular-nums">{files.length === 1 ? "1 ficheiro" : `${files.length} ficheiros`}</span>
        ) : null}
      </div>
      <div className="relative rounded-xl bg-field p-2 shadow-field" {...dropHandlers}>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-2" aria-label={`Ficheiros de ${attr.name}`}>
          {files.map((f, i) => (
            <li
              key={f.id}
              draggable={!locked}
              onDragStart={(e) => {
                setDragIndex(i);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(f.id));
              }}
              onDragOver={(e) => {
                if (dragIndex === null) return;
                e.preventDefault();
                setOverIndex(i);
              }}
              onDrop={(e) => {
                if (dragIndex === null) return;
                e.preventDefault();
                e.stopPropagation();
                reorder(dragIndex, i);
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              className={`group relative overflow-hidden rounded-lg bg-surface shadow-[0_0_0_1px_var(--border)] transition-all ${
                dragIndex === i ? "scale-[0.97] opacity-40" : ""
              } ${overIndex === i && dragIndex !== null && dragIndex !== i ? "shadow-[0_0_0_2px_var(--accent)]" : ""} ${locked ? "" : "cursor-grab active:cursor-grabbing"}`}
              title={f.alternativeText ? `${f.name} — ${f.alternativeText}` : f.name}
            >
              <div className="aspect-square w-full overflow-hidden bg-default/50">
                <FileThumb file={f} px={245} />
              </div>
              <div className="flex items-center gap-1 px-2 py-1.5">
                <span className="flex size-4 shrink-0 items-center justify-center rounded bg-default text-[10px] font-semibold text-muted tabular-nums">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium">{f.name}</span>
              </div>
              {!locked ? (
                <>
                  <span className="pointer-events-none absolute top-1.5 left-1.5 flex size-6 items-center justify-center rounded-md bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <GripVertical size={13} />
                  </span>
                  <button
                    type="button"
                    aria-label={`Remover ${f.name}`}
                    onClick={() => set(files.filter((x) => x.id !== f.id))}
                    className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-md bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-danger focus-visible:opacity-100"
                  >
                    <X size={13} />
                  </button>
                </>
              ) : null}
            </li>
          ))}
          {!locked && (canPick || canUpload) ? (
            <li>
              <button
                type="button"
                onClick={add}
                disabled={!canPick}
                className="flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border text-muted transition-colors outline-none enabled:hover:border-ember-500/60 enabled:hover:bg-ember-500/[0.04] enabled:hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus/50"
              >
                <Plus size={18} />
                <span className="text-[12px] font-medium">{addLabel}</span>
                {canUpload ? <span className="px-2 text-center text-[11px] leading-tight text-muted/80">ou largue ficheiros</span> : null}
              </button>
            </li>
          ) : null}
          {files.length === 0 && (locked || (!canPick && !canUpload)) ? (
            <li className="col-span-full px-2 py-3 text-[13px] text-muted">Nenhum ficheiro.</li>
          ) : null}
        </ul>
        {overlay}
      </div>
      {error ? <span className="text-[12px] text-danger">{error}</span> : <span className="text-[12px] text-muted">{hint}</span>}
      {picker}
    </div>
  );
}
