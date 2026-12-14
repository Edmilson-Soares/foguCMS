// Fila de carregamentos e painel de progresso (canto inferior direito, como no Drive).
import { useCallback, useEffect, useRef, useState } from "react";
import { Tooltip } from "@heroui/react";
import { CircleAlert, CircleCheck, ChevronDown, ChevronUp, RotateCw, X } from "lucide-react";
import { ApiError, uploadFiles } from "../../lib/api";
import { describe } from "../../lib/errors";
import { fileIcon, fileTone, formatBytes } from "../../lib/media";
import type { MediaFile } from "../../lib/types";

export interface UploadTask {
  id: string;
  file: File;
  folderId: number | null;
  folderName: string;
  loaded: number;
  status: "queued" | "uploading" | "done" | "error" | "canceled";
  error?: string;
  preview?: string;
  controller?: AbortController;
  result?: MediaFile;
}

const CONCURRENCY = 3;
let seq = 0;

// fila com até 3 envios em paralelo; um pedido por ficheiro, para ter o progresso de cada um
export function useUploads(onUploaded: (f: MediaFile) => void) {
  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const callback = useRef(onUploaded);
  callback.current = onUploaded;

  const patch = (id: string, p: Partial<UploadTask>) => setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));

  const run = useCallback((t: UploadTask) => {
    const controller = new AbortController();
    patch(t.id, {
      status: "uploading",
      controller,
      loaded: 0,
      error: undefined,
    });
    uploadFiles([t.file], {
      folder: t.folderId,
      signal: controller.signal,
      onProgress: (p) => patch(t.id, { loaded: p.loaded }),
    })
      .then((out) => {
        patch(t.id, { status: "done", loaded: t.file.size, result: out[0] });
        if (out[0]) callback.current(out[0]);
      })
      .catch((e) => {
        if (e instanceof ApiError && e.name === "AbortError") patch(t.id, { status: "canceled" });
        else patch(t.id, { status: "error", error: describe(e) });
      });
  }, []);

  // arranca os que estão à espera, até ao limite
  useEffect(() => {
    const active = tasks.filter((t) => t.status === "uploading").length;
    const waiting = tasks.filter((t) => t.status === "queued").slice(0, Math.max(0, CONCURRENCY - active));
    for (const t of waiting) run(t);
  }, [tasks, run]);

  const add = useCallback((files: File[], folderId: number | null, folderName: string) => {
    const next = files.map<UploadTask>((file) => ({
      id: `u${++seq}`,
      file,
      folderId,
      folderName,
      loaded: 0,
      status: "queued",
      preview: file.type.startsWith("image/") && file.size < 15_000_000 ? URL.createObjectURL(file) : undefined,
    }));
    setTasks((ts) => [...ts, ...next]);
  }, []);

  const cancel = (id: string) =>
    setTasks((ts) =>
      ts.map((t) => {
        if (t.id !== id) return t;
        if (t.status === "uploading") t.controller?.abort();
        return t.status === "queued" || t.status === "uploading" ? { ...t, status: "canceled" } : t;
      }),
    );

  const retry = (id: string) => patch(id, { status: "queued", error: undefined, loaded: 0 });

  const clear = () =>
    setTasks((ts) => {
      for (const t of ts) {
        if (t.status === "uploading") t.controller?.abort();
        if (t.preview) URL.revokeObjectURL(t.preview);
      }
      return [];
    });

  return { tasks, add, cancel, retry, clear };
}

function Ring({ value }: { value: number }) {
  const r = 9;
  const c = 2 * Math.PI * r;
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" className="-rotate-90" aria-hidden>
      <circle cx="11" cy="11" r={r} fill="none" strokeWidth="2.5" className="stroke-default" />
      <circle
        cx="11"
        cy="11"
        r={r}
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value)}
        className="stroke-ember-500 transition-[stroke-dashoffset] duration-200"
      />
    </svg>
  );
}

function TaskRow({ t, onCancel, onRetry }: { t: UploadTask; onCancel: () => void; onRetry: () => void }) {
  const Icon = fileIcon({
    mime: t.file.type || "application/octet-stream",
    ext: "." + (t.file.name.split(".").pop() ?? "").toLowerCase(),
  });
  const tone = fileTone({
    mime: t.file.type || "application/octet-stream",
    ext: "." + (t.file.name.split(".").pop() ?? "").toLowerCase(),
  });
  const pct = t.file.size > 0 ? Math.min(1, t.loaded / t.file.size) : 0;
  return (
    <li className="group flex items-center gap-3 px-4 py-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-secondary">
        {t.preview ? <img src={t.preview} alt="" className="size-full object-cover" /> : <Icon size={17} className={tone} />}
      </span>
      <div className="min-w-0 flex-1">
        <div className={`truncate text-[13px] font-medium ${t.status === "canceled" ? "text-muted line-through" : ""}`}>{t.file.name}</div>
        <div className="truncate text-[11.5px] text-muted">
          {t.status === "error" ? (
            <span className="text-danger">{t.error}</span>
          ) : t.status === "uploading" ? (
            `${formatBytes(t.loaded)} de ${formatBytes(t.file.size)}`
          ) : t.status === "queued" ? (
            "À espera…"
          ) : t.status === "canceled" ? (
            "Cancelado"
          ) : (
            `${formatBytes(t.file.size)} · em ${t.folderName}`
          )}
        </div>
      </div>
      <span className="flex size-7 shrink-0 items-center justify-center">
        {t.status === "done" ? (
          <CircleCheck size={20} className="text-emerald-500" />
        ) : t.status === "error" ? (
          <Tooltip delay={200} closeDelay={0}>
            <button type="button" aria-label="Tentar de novo" onClick={onRetry} className="rounded-full p-0.5 text-danger hover:bg-danger/10">
              <span className="group-hover:hidden">
                <CircleAlert size={20} />
              </span>
              <span className="hidden group-hover:inline">
                <RotateCw size={18} />
              </span>
            </button>
            <Tooltip.Content>Tentar de novo</Tooltip.Content>
          </Tooltip>
        ) : t.status === "queued" || t.status === "uploading" ? (
          <button type="button" aria-label={`Cancelar ${t.file.name}`} onClick={onCancel} className="relative rounded-full hover:bg-default">
            <span className="group-hover:opacity-0">
              <Ring value={pct} />
            </span>
            <X size={15} className="absolute inset-0 m-auto opacity-0 group-hover:opacity-100" />
          </button>
        ) : null}
      </span>
    </li>
  );
}

export function UploadPanel({ uploads }: { uploads: ReturnType<typeof useUploads> }) {
  const { tasks, cancel, retry, clear } = uploads;
  const [min, setMin] = useState(false);
  if (tasks.length === 0) return null;
  const active = tasks.filter((t) => t.status === "queued" || t.status === "uploading");
  const done = tasks.filter((t) => t.status === "done").length;
  const failed = tasks.filter((t) => t.status === "error").length;
  const total = active.reduce((n, t) => n + t.file.size, 0);
  const loaded = active.reduce((n, t) => n + t.loaded, 0);
  const title =
    active.length > 0
      ? `A carregar ${active.length} ${active.length === 1 ? "item" : "itens"}`
      : failed > 0
        ? `${done} ${done === 1 ? "carregado" : "carregados"}, ${failed} com erro`
        : `${done} ${done === 1 ? "carregamento concluído" : "carregamentos concluídos"}`;

  return (
    <div
      role="region"
      aria-label="Carregamentos"
      className="animate-rise fixed right-6 bottom-6 z-40 w-[360px] overflow-hidden rounded-2xl bg-overlay shadow-[0_0_0_1px_oklch(0.2_0.01_60/0.08),0_18px_48px_-12px_oklch(0.2_0.01_60/0.35)] dark:shadow-[0_0_0_1px_oklch(1_0_0/0.08),0_18px_48px_-12px_oklch(0_0_0/0.7)]"
    >
      <div className="flex items-center gap-2 bg-surface-secondary px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13.5px] font-semibold">{title}</div>
          {active.length > 0 && total > 0 ? (
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-default">
              <div className="h-full rounded-full bg-ember-500 transition-[width] duration-200" style={{ width: `${Math.round((loaded / total) * 100)}%` }} />
            </div>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={min ? "Expandir" : "Minimizar"}
          onClick={() => setMin((m) => !m)}
          className="rounded-lg p-1.5 text-muted hover:bg-default hover:text-foreground"
        >
          {min ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        <button
          type="button"
          aria-label={active.length > 0 ? "Cancelar todos e fechar" : "Fechar"}
          onClick={clear}
          className="rounded-lg p-1.5 text-muted hover:bg-default hover:text-foreground"
        >
          <X size={16} />
        </button>
      </div>
      {min ? null : (
        <ul className="max-h-[300px] divide-y divide-separator overflow-y-auto">
          {tasks.map((t) => (
            <TaskRow key={t.id} t={t} onCancel={() => cancel(t.id)} onRetry={() => retry(t.id)} />
          ))}
        </ul>
      )}
    </div>
  );
}
