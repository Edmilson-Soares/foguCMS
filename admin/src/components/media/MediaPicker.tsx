// Escolher ficheiros da Media Library para um campo media: navegar por pastas,
// pesquisar, filtrar, carregar (com arrastar e largar) e seleccionar por ordem.
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { Button, Modal, SearchField, Skeleton, toast } from "@heroui/react";
import { Check, ChevronLeft, ChevronRight, CloudUpload, Folder, FolderOpen, Home, ImageOff, SearchX } from "lucide-react";
import { api, uploadFiles } from "../../lib/api";
import { describe, notifyError } from "../../lib/errors";
import { acceptOf, extLabel, fileIcon, fileTone, formatKb, isPreviewable, KIND_META, kindOf, previewUrl } from "../../lib/media";
import { can } from "../../lib/session";
import { MEDIA_KINDS, UPLOAD_SUBJECT, type MediaFile, type MediaFolder, type MediaKind } from "../../lib/types";

const app = getRouteApi("/_app");
const PAGE_SIZE = 40;

// miniatura de um ficheiro (imagem, ou ícone com a extensão)
export function FileThumb({ file, px = 245, className = "" }: { file: MediaFile; px?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (isPreviewable(file) && !broken) {
    return (
      <img
        src={previewUrl(file, px)}
        alt={file.alternativeText ?? ""}
        loading="lazy"
        draggable={false}
        onError={() => setBroken(true)}
        className={`size-full object-cover ${className}`}
      />
    );
  }
  const Icon = broken ? ImageOff : fileIcon(file);
  return (
    <span className={`flex size-full flex-col items-center justify-center gap-1.5 bg-surface-secondary ${className}`}>
      <Icon size={px > 200 ? 30 : 20} strokeWidth={1.6} className={fileTone(file)} />
      <span className="rounded bg-default px-1.5 text-[10px] font-semibold tracking-wide text-muted">{extLabel(file)}</span>
    </span>
  );
}

interface Upload {
  id: string;
  name: string;
  progress: number;
  error?: string;
}

export function MediaPicker({
  isOpen,
  onClose,
  onConfirm,
  multiple = false,
  allowedTypes,
  selected: initialSelected = [],
  title,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (files: MediaFile[]) => void;
  multiple?: boolean;
  allowedTypes?: MediaKind[];
  selected?: MediaFile[];
  title?: string;
}) {
  const { permissions } = app.useRouteContext();
  const canUpload = !!can(permissions, "create", UPLOAD_SUBJECT);
  const allowed = allowedTypes && allowedTypes.length > 0 && allowedTypes.length < MEDIA_KINDS.length ? allowedTypes : null;

  const [folder, setFolder] = useState<number | null>(null);
  const [path, setPath] = useState<{ id: number; name: string }[]>([]);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<MediaKind | "">("");
  const [page, setPage] = useState(1);
  const [folders, setFolders] = useState<MediaFolder[] | null>(null);
  const [files, setFiles] = useState<MediaFile[] | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<MediaFile[]>([]);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  useEffect(() => {
    if (!isOpen) return;
    setSelected(initialSelected);
    // abre na pasta do ficheiro já escolhido, como no Drive
    const start = initialSelected[0]?.folderId ?? null;
    setFolder(start);
    setPath([]);
    if (start !== null)
      api.folder(start).then(
        (f) => setPath(f.path ?? [{ id: f.id, name: f.name }]),
        () => setFolder(null),
      );
    setText("");
    setQ("");
    setKind("");
    setPage(1);
    setUploads([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // tipos a pedir: o filtro escolhido, ou os que o campo aceita
  const typeParam = kind || (allowed ? allowed.join(",") : "");

  const load = useCallback(async () => {
    setFiles(null);
    try {
      const searching = q.trim() !== "";
      const [fs, list] = await Promise.all([
        searching ? Promise.resolve([] as MediaFolder[]) : api.folders(folder),
        api.files({
          page,
          pageSize: PAGE_SIZE,
          q: q.trim() || undefined,
          type: typeParam as MediaKind,
          sort: "createdAt:desc",
          ...(searching ? {} : { folder }),
        }),
      ]);
      setFolders(fs);
      setFiles(list.data);
      setPageCount(Math.max(1, list.pagination.pageCount ?? 1));
      setTotal(list.pagination.total ?? list.data.length);
    } catch (e) {
      notifyError(e);
      setFolders([]);
      setFiles([]);
    }
  }, [folder, q, typeParam, page]);

  useEffect(() => {
    if (isOpen) void load();
  }, [isOpen, load]);

  const openFolder = async (id: number | null) => {
    setFolder(id);
    setPage(1);
    setQ("");
    setText("");
    if (id === null) return setPath([]);
    try {
      const f = await api.folder(id);
      setPath(f.path ?? [{ id: f.id, name: f.name }]);
    } catch (e) {
      notifyError(e);
    }
  };

  const fits = (f: MediaFile) => !allowed || allowed.includes(kindOf(f.mime));
  const isSel = (f: MediaFile) => selected.some((s) => s.id === f.id);
  const toggle = (f: MediaFile) => {
    if (!fits(f)) return;
    if (!multiple) return setSelected(isSel(f) ? [] : [f]);
    setSelected((s) => (s.some((x) => x.id === f.id) ? s.filter((x) => x.id !== f.id) : [...s, f]));
  };

  const upload = async (list: File[]) => {
    if (!canUpload || list.length === 0) return;
    const ok = allowed ? list.filter((f) => allowed.includes(kindOf(f.type || "application/octet-stream"))) : list;
    if (ok.length < list.length) {
      toast.warning(`${list.length - ok.length} ficheiro(s) ignorado(s)`, {
        description: `Este campo só aceita ${allowed!.map((k) => KIND_META[k].plural.toLowerCase()).join(", ")}.`,
      });
    }
    if (ok.length === 0) return;
    const id = crypto.randomUUID();
    const name = ok.length === 1 ? ok[0].name : `${ok.length} ficheiros`;
    setUploads((u) => [...u, { id, name, progress: 0 }]);
    try {
      const created = await uploadFiles(ok, {
        folder,
        onProgress: (p) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress: p.loaded / p.total } : x))),
      });
      setUploads((u) => u.filter((x) => x.id !== id));
      toast.success(created.length === 1 ? "Ficheiro carregado" : `${created.length} ficheiros carregados`);
      const usable = created.filter(fits);
      setSelected((s) => (multiple ? [...s, ...usable.filter((c) => !s.some((x) => x.id === c.id))] : usable.slice(0, 1)));
      setPage(1);
      await load();
    } catch (e) {
      setUploads((u) => u.map((x) => (x.id === id ? { ...x, error: describe(e) } : x)));
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    void upload(Array.from(e.dataTransfer.files));
  };
  const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes("Files");

  const kindsShown = allowed ?? [...MEDIA_KINDS];
  const searching = q.trim() !== "";

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={(o) => !o && onClose()}>
      <Modal.Container size="lg" scroll="inside">
        <Modal.Dialog className="sm:max-w-[960px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <div>
              <Modal.Heading>{title ?? (multiple ? "Escolher ficheiros" : "Escolher um ficheiro")}</Modal.Heading>
              <p className="text-[13px] text-muted">
                {allowed ? `Este campo aceita ${allowed.map((k) => KIND_META[k].plural.toLowerCase()).join(", ")}.` : "Qualquer tipo de ficheiro."}
                {multiple ? " A ordem de selecção é a ordem no campo." : ""}
              </p>
            </div>
          </Modal.Header>

          <Modal.Body className="pb-2">
            <div
              className="relative flex min-h-[420px] flex-col gap-4"
              onDragEnter={(e) => {
                if (!canUpload || !hasFiles(e)) return;
                dragDepth.current++;
                setDragging(true);
              }}
              onDragLeave={() => {
                dragDepth.current = Math.max(0, dragDepth.current - 1);
                if (dragDepth.current === 0) setDragging(false);
              }}
              onDragOver={(e) => canUpload && hasFiles(e) && e.preventDefault()}
              onDrop={(e) => canUpload && hasFiles(e) && onDrop(e)}
            >
              {/* barra: caminho, pesquisa, tipos, carregar */}
              <div className="flex flex-wrap items-center gap-2">
                <nav aria-label="Pasta" className="flex min-w-0 flex-1 items-center gap-0.5 text-[13px]">
                  <button
                    type="button"
                    onClick={() => void openFolder(null)}
                    className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 transition-colors hover:bg-default ${folder === null && !searching ? "font-medium text-foreground" : "text-muted"}`}
                  >
                    <Home size={14} /> Media Library
                  </button>
                  {searching ? (
                    <span className="flex items-center gap-0.5 text-muted">
                      <ChevronRight size={14} className="opacity-50" />
                      <span className="px-1.5">Resultados em todas as pastas</span>
                    </span>
                  ) : (
                    path.map((p, i) => (
                      <span key={p.id} className="flex min-w-0 items-center gap-0.5">
                        <ChevronRight size={14} className="shrink-0 opacity-50" />
                        <button
                          type="button"
                          onClick={() => void openFolder(p.id)}
                          className={`truncate rounded-md px-1.5 py-1 transition-colors hover:bg-default ${i === path.length - 1 ? "font-medium text-foreground" : "text-muted"}`}
                        >
                          {p.name}
                        </button>
                      </span>
                    ))
                  )}
                </nav>
                <SearchField
                  value={text}
                  onChange={setText}
                  onSubmit={() => {
                    setPage(1);
                    setQ(text);
                  }}
                  onClear={() => {
                    setText("");
                    setQ("");
                    setPage(1);
                  }}
                  aria-label="Pesquisar ficheiros"
                  className="w-56"
                >
                  <SearchField.Group>
                    <SearchField.SearchIcon />
                    <SearchField.Input placeholder="Pesquisar…  ↵" />
                    <SearchField.ClearButton />
                  </SearchField.Group>
                </SearchField>
                {canUpload ? (
                  <>
                    <input
                      ref={input}
                      type="file"
                      multiple
                      hidden
                      accept={acceptOf(allowed ?? undefined)}
                      onChange={(e) => {
                        void upload(Array.from(e.target.files ?? []));
                        e.target.value = "";
                      }}
                    />
                    <Button variant="secondary" onPress={() => input.current?.click()}>
                      <CloudUpload size={15} /> Carregar
                    </Button>
                  </>
                ) : null}
              </div>

              {kindsShown.length > 1 ? (
                <div role="tablist" aria-label="Tipo" className="flex flex-wrap gap-1.5">
                  {(["", ...kindsShown] as (MediaKind | "")[]).map((k) => (
                    <button
                      key={k || "all"}
                      type="button"
                      role="tab"
                      aria-selected={kind === k}
                      onClick={() => {
                        setKind(k);
                        setPage(1);
                      }}
                      className={`rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors ${
                        kind === k ? "bg-foreground text-background" : "bg-default/70 text-foreground/70 hover:bg-default hover:text-foreground"
                      }`}
                    >
                      {k ? KIND_META[k].plural : allowed ? "Todos os permitidos" : "Todos"}
                    </button>
                  ))}
                </div>
              ) : null}

              {uploads.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {uploads.map((u) => (
                    <div key={u.id} className="flex items-center gap-3 rounded-xl bg-surface-secondary px-3 py-2 text-[13px]">
                      <CloudUpload size={15} className={u.error ? "text-danger" : "text-ember-500"} />
                      <span className="min-w-0 flex-1 truncate">{u.name}</span>
                      {u.error ? (
                        <>
                          <span className="max-w-[50%] truncate text-danger" title={u.error}>
                            {u.error}
                          </span>
                          <button type="button" className="text-muted hover:text-foreground" onClick={() => setUploads((x) => x.filter((y) => y.id !== u.id))}>
                            Fechar
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="h-1.5 w-40 overflow-hidden rounded-full bg-default">
                            <span
                              className="block h-full rounded-full bg-ember-500 transition-[width]"
                              style={{
                                width: `${Math.round(u.progress * 100)}%`,
                              }}
                            />
                          </span>
                          <span className="w-10 text-right text-muted tabular-nums">{Math.round(u.progress * 100)}%</span>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              ) : null}

              {/* pastas */}
              {!searching && folders && folders.length > 0 ? (
                <div>
                  <div className="mb-2 text-[11px] font-medium tracking-[0.06em] text-muted uppercase">Pastas</div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {folders.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => void openFolder(f.id)}
                        className="group flex items-center gap-3 rounded-xl bg-surface p-2.5 text-left shadow-field transition-colors outline-none hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-focus/50"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
                          <Folder size={17} className="group-hover:hidden" />
                          <FolderOpen size={17} className="hidden group-hover:block" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-medium">{f.name}</span>
                          <span className="block text-[11.5px] text-muted">
                            {f.fileCount === 1 ? "1 ficheiro" : `${f.fileCount} ficheiros`}
                            {f.folderCount > 0 ? ` · ${f.folderCount} ${f.folderCount === 1 ? "pasta" : "pastas"}` : ""}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* ficheiros */}
              <div className="flex-1">
                {folders && folders.length > 0 && !searching ? (
                  <div className="mb-2 text-[11px] font-medium tracking-[0.06em] text-muted uppercase">Ficheiros</div>
                ) : null}
                {files === null ? (
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                    {Array.from({ length: 10 }, (_, i) => (
                      <Skeleton key={i} className="aspect-square rounded-xl" />
                    ))}
                  </div>
                ) : files.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-14 text-center">
                    {searching ? <SearchX size={22} className="mb-3 text-muted" /> : <CloudUpload size={22} className="mb-3 text-ember-500" />}
                    <p className="text-[14px] font-medium">
                      {searching
                        ? "Nada encontrado"
                        : allowed || kind
                          ? `Não há ${(kind ? [kind] : allowed!).map((k) => KIND_META[k].plural.toLowerCase()).join(" nem ")} nesta pasta`
                          : "Esta pasta não tem ficheiros"}
                    </p>
                    <p className="mt-1 max-w-sm text-[13px] text-muted">
                      {searching
                        ? `Nenhum ficheiro com “${q}”.`
                        : canUpload
                          ? "Arraste ficheiros para aqui ou use Carregar."
                          : allowed
                            ? "Não há ficheiros de um tipo que este campo aceite."
                            : "Ainda não há ficheiros aqui."}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                    {files.map((f) => {
                      const sel = selected.findIndex((s) => s.id === f.id);
                      const ok = fits(f);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          aria-pressed={sel >= 0}
                          disabled={!ok}
                          title={ok ? f.name : `${f.name} — tipo não aceite por este campo`}
                          onClick={() => toggle(f)}
                          onDoubleClick={() => {
                            if (!ok || multiple) return;
                            onConfirm([f]);
                          }}
                          className={`group relative flex flex-col overflow-hidden rounded-xl bg-surface text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-focus/50 ${
                            sel >= 0 ? "shadow-[0_0_0_2px_var(--accent)]" : "shadow-field hover:shadow-[0_0_0_1px_var(--border),0_6px_16px_-8px_rgb(0_0_0/0.3)]"
                          } ${ok ? "" : "cursor-not-allowed opacity-40"}`}
                        >
                          <span className="relative aspect-square w-full overflow-hidden bg-default/50">
                            <FileThumb file={f} px={245} />
                            <span
                              className={`absolute top-2 left-2 flex size-5 items-center justify-center rounded-full text-[11px] font-semibold transition-all ${
                                sel >= 0
                                  ? "bg-ember-500 text-white shadow"
                                  : "border-[1.5px] border-white/90 bg-black/20 text-transparent opacity-0 shadow group-hover:opacity-100"
                              }`}
                            >
                              {sel >= 0 ? multiple ? sel + 1 : <Check size={12} strokeWidth={3} /> : null}
                            </span>
                          </span>
                          <span className="px-2.5 py-2">
                            <span className="block truncate text-[12.5px] font-medium">{f.name}</span>
                            <span className="block truncate text-[11px] text-muted">
                              {extLabel(f)} · {formatKb(f.size)}
                              {f.width && f.height ? ` · ${f.width}×${f.height}` : ""}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {dragging ? (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ember-500 bg-ember-500/[0.06] backdrop-blur-[1px]">
                  <CloudUpload size={28} className="mb-2 text-ember-500" />
                  <p className="text-[14px] font-medium">Largue para carregar</p>
                  <p className="text-[12.5px] text-muted">{path.length ? `Em ${path[path.length - 1].name}` : "Na raiz da Media Library"}</p>
                </div>
              ) : null}
            </div>
          </Modal.Body>

          <Modal.Footer className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[13px] text-muted">
              {pageCount > 1 ? (
                <>
                  <Button isIconOnly size="sm" variant="ghost" aria-label="Página anterior" isDisabled={page <= 1} onPress={() => setPage(page - 1)}>
                    <ChevronLeft size={16} />
                  </Button>
                  <span className="tabular-nums">
                    {page} / {pageCount}
                  </span>
                  <Button isIconOnly size="sm" variant="ghost" aria-label="Página seguinte" isDisabled={page >= pageCount} onPress={() => setPage(page + 1)}>
                    <ChevronRight size={16} />
                  </Button>
                </>
              ) : (
                <span className="tabular-nums">{total === 1 ? "1 ficheiro" : `${total} ficheiros`}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {selected.length > 0 && multiple ? (
                <Button variant="ghost" onPress={() => setSelected([])}>
                  Limpar selecção
                </Button>
              ) : null}
              <Button variant="tertiary" slot="close">
                Cancelar
              </Button>
              <Button onPress={() => onConfirm(selected)} isDisabled={!multiple && selected.length === 0 && initialSelected.length === 0}>
                {multiple ? `Escolher (${selected.length})` : "Escolher"}
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
