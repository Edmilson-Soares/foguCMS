// Media Library ao estilo do Google Drive / OneDrive: pastas, arrastar-e-largar,
// selecção múltipla, menu de contexto, detalhes e pré-visualização.
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { Button, Dropdown, SearchField, Skeleton, toast } from "@heroui/react";
import {
  ArrowDownUp,
  Check,
  ChevronDown,
  ChevronRight,
  CloudUpload,
  Copy,
  Download,
  Eye,
  FolderInput,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Info,
  LayoutGrid,
  List,
  Lock,
  Pencil,
  Plus,
  SearchX,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ApiError, api, fileUrl } from "../../lib/api";
import { describe } from "../../lib/errors";
import { KIND_META, downloadFile, fold } from "../../lib/media";
import { can } from "../../lib/session";
import {
  MEDIA_KINDS,
  UPLOAD_SUBJECT,
  type MediaFile,
  type MediaFolder,
  type MediaKind,
  type MediaQuery,
  type MediaSort,
  type MediaStats,
} from "../../lib/types";
import { EmptyState, IconButton } from "../ui";
import { ContextMenu, type MenuEntry } from "./ContextMenu";
import { DetailsPanel } from "./DetailsPanel";
import { DeleteDialog, MoveDialog, NameDialog } from "./Dialogs";
import { ItemGrid, ItemList, type ItemHandlers } from "./Items";
import { Lightbox } from "./Lightbox";
import { FolderTree, StatsCard } from "./Sidebar";
import { UploadPanel, useUploads } from "./UploadPanel";
import { describeItems, fileItem, folderItem, itemName, split, useDropTarget, type Item } from "./model";

export interface MediaSearch {
  folder?: number;
  q?: string;
  type?: MediaKind;
  sort?: MediaSort;
  view?: "list";
  file?: number;
}

export const SORTS: { id: MediaSort; label: string }[] = [
  { id: "createdAt:desc", label: "Carregados recentemente" },
  { id: "createdAt:asc", label: "Carregados há mais tempo" },
  { id: "updatedAt:desc", label: "Modificados recentemente" },
  { id: "name:asc", label: "Nome (A–Z)" },
  { id: "name:desc", label: "Nome (Z–A)" },
  { id: "size:desc", label: "Maiores primeiro" },
  { id: "size:asc", label: "Mais pequenos primeiro" },
];

const PAGE = 60;
const ROOT = "A minha biblioteca";
const app = getRouteApi("/_app");

type DialogState =
  null | { type: "newFolder"; parent: number | null } | { type: "rename"; item: Item } | { type: "move"; items: Item[] } | { type: "delete"; items: Item[] };

// as pastas não têm "size": ordenam-se pelo nome
const folderSort = (s: MediaSort) => (s.startsWith("size") ? "name:asc" : s);

function Crumb({
  id,
  label,
  last,
  onOpen,
  onFilesTo,
  onItemsTo,
}: {
  id: number | null;
  label: string;
  last: boolean;
  onOpen: () => void;
  onFilesTo?: (f: File[], id: number | null) => void;
  onItemsTo?: (i: Item[], id: number | null) => void;
}) {
  const drop = useDropTarget(id, { onFiles: onFilesTo, onItems: onItemsTo });
  return (
    <button
      type="button"
      {...drop.props}
      onClick={onOpen}
      aria-current={last ? "page" : undefined}
      className={`flex min-w-0 items-center gap-1.5 truncate rounded-lg px-2 py-1 transition-colors ${
        drop.over
          ? "bg-ember-500/15 ring-1 ring-ember-500"
          : last
            ? "text-foreground hover:bg-default/70"
            : "text-muted hover:bg-default/70 hover:text-foreground"
      }`}
    >
      {id === null ? <HardDrive size={16} className="shrink-0" /> : null}
      <span className="truncate">{label}</span>
    </button>
  );
}

export function MediaLibrary({ search, setSearch }: { search: MediaSearch; setSearch: (patch: Partial<MediaSearch>) => void }) {
  const { me, permissions } = app.useRouteContext();
  const rRead = can(permissions, "read", UPLOAD_SUBJECT);
  const rCreate = can(permissions, "create", UPLOAD_SUBJECT);
  const rUpdate = can(permissions, "update", UPLOAD_SUBJECT);
  const rDelete = can(permissions, "delete", UPLOAD_SUBJECT);

  const folderId = search.folder ?? null;
  const q = search.q ?? "";
  const type = search.type;
  const sort = search.sort ?? "createdAt:desc";
  const view = search.view ?? "grid";
  const searching = q !== "";
  const filtering = searching || !!type;

  // ------------------------------------------------------------ dados
  const [tree, setTree] = useState<MediaFolder[]>([]);
  const [stats, setStats] = useState<MediaStats | null>(null);
  const [current, setCurrent] = useState<MediaFolder | null>(null);
  const [subfolders, setSubfolders] = useState<MediaFolder[]>([]);
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const req = useRef(0);
  const loaded = useRef(0);
  loaded.current = files.length;

  const query = useCallback(
    (p: number, size: number): MediaQuery => ({
      page: p,
      pageSize: size,
      q: q || undefined,
      type: type || undefined,
      sort,
      ...(searching ? {} : { folder: folderId }),
    }),
    [q, type, sort, searching, folderId],
  );

  const loadTree = useCallback(() => {
    api
      .folderTree()
      .then(setTree)
      .catch(() => undefined);
  }, []);
  const loadStats = useCallback(() => {
    api
      .mediaStats()
      .then(setStats)
      .catch(() => undefined);
  }, []);

  // keep: recarrega sem esvaziar a vista (depois de uma alteração)
  const load = useCallback(
    async (keep = false) => {
      if (!rRead) return;
      const id = ++req.current;
      if (!keep) setLoading(true);
      const size = keep ? Math.min(180, Math.max(PAGE, Math.ceil(loaded.current / PAGE) * PAGE)) : PAGE;
      try {
        const [folder, subs, list] = await Promise.all([
          folderId ? api.folder(folderId) : Promise.resolve(null),
          filtering ? Promise.resolve([] as MediaFolder[]) : api.folders(folderId, folderSort(sort)),
          api.files(query(1, size)),
        ]);
        if (id !== req.current) return;
        setCurrent(folder);
        setSubfolders(subs);
        setFiles(list.data);
        setTotal(list.pagination.total ?? list.data.length);
        setPage(size / PAGE);
      } catch (e) {
        if (id !== req.current) return;
        if (e instanceof ApiError && e.status === 404 && folderId) {
          toast.warning("A pasta já não existe");
          setSearch({ folder: undefined });
        } else toast.danger(describe(e));
      } finally {
        if (id === req.current) setLoading(false);
      }
    },
    [rRead, folderId, filtering, sort, query, setSearch],
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || files.length >= total) return;
    setLoadingMore(true);
    const id = req.current;
    try {
      const list = await api.files(query(page + 1, PAGE));
      if (id !== req.current) return;
      setFiles((fs) => {
        const seen = new Set(fs.map((f) => f.id));
        return [...fs, ...list.data.filter((f) => !seen.has(f.id))];
      });
      setTotal(list.pagination.total ?? total);
      setPage(page + 1);
    } catch (e) {
      toast.danger(describe(e));
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, files.length, total, query, page]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    loadTree();
    loadStats();
  }, [loadTree, loadStats]);

  const refresh = useCallback(() => {
    void load(true);
    loadTree();
    loadStats();
  }, [load, loadTree, loadStats]);

  // ------------------------------------------------------------ itens e selecção
  const shownFolders = useMemo(() => {
    if (!filtering) return subfolders;
    if (!searching || type) return [];
    const needle = fold(q);
    return tree.filter((f) => fold(f.name).includes(needle));
  }, [filtering, searching, type, q, subfolders, tree]);
  const folderItems = useMemo(() => shownFolders.map(folderItem), [shownFolders]);
  const fileItems = useMemo(() => files.map(fileItem), [files]);
  const all = useMemo(() => [...folderItems, ...fileItems], [folderItems, fileItems]);
  const byKey = useMemo(() => new Map(all.map((i) => [i.key, i])), [all]);

  const [sel, setSel] = useState<Set<string>>(new Set());
  const anchor = useRef<string | null>(null);
  const selected = useMemo(() => all.filter((i) => sel.has(i.key)), [all, sel]);

  useEffect(() => {
    setSel(new Set());
    anchor.current = null;
  }, [folderId, q, type]);
  // itens que desapareceram (apagados, movidos) saem da selecção
  useEffect(() => {
    setSel((s) => {
      const n = new Set([...s].filter((k) => byKey.has(k)));
      return n.size === s.size ? s : n;
    });
  }, [byKey]);

  // ?file=<id>: abre a pasta do ficheiro, selecciona-o e mostra os detalhes
  const wanted = search.file;
  useEffect(() => {
    if (!wanted || !rRead) return;
    let live = true;
    api
      .file(wanted)
      .then((f) => {
        if (!live) return;
        if ((f.folderId ?? undefined) !== search.folder || q || type) {
          setSearch({ folder: f.folderId ?? undefined, q: undefined, type: undefined, file: wanted });
          return;
        }
        if (loading) return;
        setFiles((fs) => (fs.some((x) => x.id === f.id) ? fs : [f, ...fs]));
        setSel(new Set([fileItem(f).key]));
        anchor.current = fileItem(f).key;
        setDetails(true);
        setSearch({ file: undefined });
        requestAnimationFrame(() => document.querySelector(`[data-key="${fileItem(f).key}"]`)?.scrollIntoView({ block: "center" }));
      })
      .catch(() => live && setSearch({ file: undefined }));
    return () => {
      live = false;
    };
  }, [wanted, rRead, loading, search.folder, q, type, setSearch]);

  const own = (i: Item) => i.kind === "folder" || !i.file.createdBy || i.file.createdBy.id === me.id;
  const canEdit = (i: Item) => !!rUpdate && (!rUpdate.ownOnly || own(i));
  const canDel = (i: Item) => !!rDelete && (!rDelete.ownOnly || own(i));

  const onSelect = (item: Item, e: MouseEvent) => {
    e.stopPropagation();
    if (e.shiftKey && anchor.current && byKey.has(anchor.current)) {
      const keys = all.map((i) => i.key);
      const a = keys.indexOf(anchor.current);
      const b = keys.indexOf(item.key);
      const range = keys.slice(Math.min(a, b), Math.max(a, b) + 1);
      setSel(new Set(e.ctrlKey || e.metaKey ? [...sel, ...range] : range));
      return;
    }
    anchor.current = item.key;
    if (e.ctrlKey || e.metaKey) {
      const n = new Set(sel);
      if (n.has(item.key)) n.delete(item.key);
      else n.add(item.key);
      setSel(n);
    } else setSel(new Set([item.key]));
  };
  const onToggle = (item: Item) => {
    anchor.current = item.key;
    const n = new Set(sel);
    if (n.has(item.key)) n.delete(item.key);
    else n.add(item.key);
    setSel(n);
  };

  // ------------------------------------------------------------ painéis e diálogos
  const [details, setDetails] = useState(() => localStorage.getItem("fogucms.media.details") === "1");
  const toggleDetails = (v = !details) => {
    setDetails(v);
    localStorage.setItem("fogucms.media.details", v ? "1" : "0");
  };
  const [dialog, setDialog] = useState<DialogState>(null);
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    targets: Item[];
  } | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadTo = useRef<number | null>(null);

  // ------------------------------------------------------------ acções
  const folderName = (id: number | null) => (id === null ? ROOT : (tree.find((f) => f.id === id)?.name ?? (current?.id === id ? current.name : "pasta")));

  const refreshSoon = useRef<number | undefined>(undefined);
  const uploads = useUploads(() => {
    window.clearTimeout(refreshSoon.current);
    refreshSoon.current = window.setTimeout(refresh, 350);
  });

  const upload = (list: File[], target: number | null) => {
    if (!rCreate) return toast.danger("Sem permissão para carregar ficheiros");
    if (list.length === 0) return;
    uploads.add(list, target, folderName(target));
  };
  const pickFiles = (target: number | null) => {
    uploadTo.current = target;
    fileInput.current?.click();
  };

  const open = (item: Item) => {
    if (item.kind === "folder") setSearch({ folder: item.folder.id, q: undefined, type: undefined });
    else setLightbox(files.findIndex((f) => f.id === item.file.id));
  };

  const move = async (items: Item[], destination: number | null) => {
    const { files: fs, folders } = split(items);
    await api.bulkMoveMedia(fs, folders, destination);
    toast.success(`${describeItems(items)} ${items.length === 1 ? "movido" : "movidos"} para ${folderName(destination)}`);
    refresh();
  };
  const moveByDrop = (items: Item[], destination: number | null) => {
    if (!rUpdate) return toast.danger("Sem permissão para mover");
    move(items, destination).catch((e) => toast.danger(describe(e)));
  };

  const remove = async (items: Item[]) => {
    try {
      if (items.length === 1 && items[0].kind === "file") await api.deleteFile(items[0].file.id);
      else {
        const { files: fs, folders } = split(items);
        await api.bulkDeleteMedia(fs, folders);
      }
      toast.success(`${describeItems(items)} ${items.length === 1 && items[0].kind === "folder" ? "apagada" : items.length === 1 ? "apagado" : "apagados"}`);
      setSel(new Set());
      if (items.some((i) => i.kind === "folder" && i.folder.id === folderId)) setSearch({ folder: current?.parentId ?? undefined });
      refresh();
    } catch (e) {
      toast.danger(describe(e));
      throw e;
    }
  };

  const rename = async (item: Item, name: string) => {
    if (item.kind === "folder") await api.updateFolder(item.folder.id, { name });
    else await api.updateFile(item.file.id, { name });
    toast.success("Nome alterado");
    refresh();
  };

  const copyLinks = (items: Item[]) => {
    const urls = items.flatMap((i) => (i.kind === "file" ? [fileUrl(i.file.url)] : []));
    if (!urls.length) return;
    void navigator.clipboard.writeText(urls.join("\n"));
    toast.success(urls.length === 1 ? "Link copiado" : `${urls.length} links copiados`);
  };
  const download = async (items: Item[]) => {
    for (const i of items.slice(0, 20)) if (i.kind === "file") await downloadFile(i.file);
  };

  const askDelete = (items: Item[]) => {
    if (!items.length) return;
    if (!items.every(canDel)) return toast.danger(rDelete ? "Só pode apagar ficheiros que carregou" : "Sem permissão para apagar");
    setDialog({ type: "delete", items });
  };
  const askRename = (item: Item) => {
    if (!canEdit(item)) return toast.danger(rUpdate ? "Só pode alterar ficheiros que carregou" : "Sem permissão para alterar");
    setDialog({ type: "rename", item });
  };
  const askMove = (items: Item[]) => {
    if (!items.length) return;
    if (!items.every(canEdit)) return toast.danger(rUpdate ? "Só pode mover ficheiros que carregou" : "Sem permissão para mover");
    setDialog({ type: "move", items });
  };

  // ------------------------------------------------------------ menu de contexto
  const onContext = (item: Item, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    let targets = [item];
    if (sel.has(item.key)) targets = selected;
    else {
      setSel(new Set([item.key]));
      anchor.current = item.key;
    }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const fromButton = e.type === "click";
    setMenu({
      x: fromButton ? r.right - 4 : e.clientX,
      y: fromButton ? r.bottom + 4 : e.clientY,
      targets,
    });
  };
  const onEmptyContext = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("[data-key]")) return;
    e.preventDefault();
    setSel(new Set());
    setMenu({ x: e.clientX, y: e.clientY, targets: [] });
  };

  const menuEntries = (targets: Item[]): MenuEntry[] => {
    if (targets.length === 0) {
      return [
        {
          id: "newFolder",
          label: "Nova pasta",
          icon: FolderPlus,
          disabled: !rCreate,
        },
        {
          id: "upload",
          label: "Carregar ficheiros",
          icon: Upload,
          disabled: !rCreate,
        },
        {
          id: "details",
          label: details ? "Esconder detalhes" : "Ver detalhes",
          icon: Info,
          separatorBefore: true,
        },
      ];
    }
    const one = targets.length === 1 ? targets[0] : null;
    const hasFiles = targets.some((t) => t.kind === "file");
    const out: MenuEntry[] = [];
    if (one) {
      out.push({
        id: "open",
        label: one.kind === "folder" ? "Abrir" : "Pré-visualizar",
        icon: one.kind === "folder" ? FolderOpen : Eye,
        shortcut: "Enter",
      });
      out.push({ id: "details", label: "Detalhes", icon: Info });
      out.push({
        id: "rename",
        label: "Mudar o nome",
        icon: Pencil,
        shortcut: "F2",
        disabled: !canEdit(one),
        separatorBefore: true,
      });
    }
    out.push({
      id: "move",
      label: "Mover para…",
      icon: FolderInput,
      disabled: !targets.every(canEdit),
      separatorBefore: !one,
    });
    if (hasFiles) {
      out.push({
        id: "copy",
        label: targets.length > 1 ? "Copiar links" : "Copiar link",
        icon: Copy,
      });
      out.push({ id: "download", label: "Descarregar", icon: Download });
    }
    out.push({
      id: "delete",
      label: "Apagar",
      icon: Trash2,
      danger: true,
      shortcut: "Del",
      disabled: !targets.every(canDel),
      separatorBefore: true,
    });
    return out;
  };

  const onMenuAction = (id: string) => {
    const targets = menu?.targets ?? [];
    setMenu(null);
    const one = targets[0];
    if (id === "newFolder") setDialog({ type: "newFolder", parent: folderId });
    else if (id === "upload") pickFiles(folderId);
    else if (id === "details") toggleDetails(targets.length ? true : !details);
    else if (id === "open" && one) open(one);
    else if (id === "rename" && one) askRename(one);
    else if (id === "move") askMove(targets);
    else if (id === "copy") copyLinks(targets);
    else if (id === "download") void download(targets);
    else if (id === "delete") askDelete(targets);
  };

  // ------------------------------------------------------------ teclado
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (dialog || menu || lightbox !== null) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      const one = selected.length === 1 ? selected[0] : null;
      if (e.key === "Delete" && selected.length) askDelete(selected);
      else if (e.key === "F2" && one) askRename(one);
      else if (e.key === "Enter" && one) open(one);
      else if (e.key === "Escape" && sel.size) setSel(new Set());
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") setSel(new Set(all.map((i) => i.key)));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // ------------------------------------------------------------ selecção por rectângulo
  const scroller = useRef<HTMLDivElement>(null);
  const [band, setBand] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const onBandStart = (e: MouseEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-key], button, a, input, [role=menu]")) return;
    e.preventDefault();
    const x0 = e.clientX;
    const y0 = e.clientY;
    const base = e.ctrlKey || e.metaKey ? new Set(sel) : new Set<string>();
    let moved = false;
    const els = Array.from(scroller.current?.querySelectorAll<HTMLElement>("[data-key]") ?? []);
    const moveFn = (ev: globalThis.MouseEvent) => {
      const r = {
        x: Math.min(x0, ev.clientX),
        y: Math.min(y0, ev.clientY),
        w: Math.abs(ev.clientX - x0),
        h: Math.abs(ev.clientY - y0),
      };
      if (!moved && r.w + r.h < 6) return;
      moved = true;
      setBand(r);
      const n = new Set(base);
      for (const el of els) {
        const b = el.getBoundingClientRect();
        if (b.right > r.x && b.left < r.x + r.w && b.bottom > r.y && b.top < r.y + r.h) n.add(el.dataset.key!);
      }
      setSel(n);
    };
    const up = () => {
      window.removeEventListener("mousemove", moveFn);
      window.removeEventListener("mouseup", up);
      setBand(null);
      if (!moved) setSel(base);
    };
    window.addEventListener("mousemove", moveFn);
    window.addEventListener("mouseup", up);
  };

  // carregar mais ao chegar ao fim
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && void loadMore(), { root: scroller.current, rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, files.length, total]);

  const pageDrop = useDropTarget(folderId, {
    onFiles: rCreate ? upload : undefined,
  });
  const dropFiles = rCreate ? upload : undefined;
  const dropItems = rUpdate ? moveByDrop : undefined;

  const handlers: ItemHandlers = {
    selected: sel,
    focused: null,
    onSelect,
    onOpen: open,
    onContext,
    onToggle,
    dragItems: (item) => (sel.has(item.key) ? selected.filter(canEdit) : [item]),
    onFilesTo: upload,
    onItemsTo: moveByDrop,
    canMove: !!rUpdate,
    canUpload: !!rCreate,
  };

  if (!rRead) {
    return (
      <div className="flex h-full items-center justify-center p-10">
        <EmptyState
          icon={Lock}
          title="Sem acesso à Media Library"
          description="O seu papel não tem permissão para ver ficheiros. Peça a um super-admin para a dar em Papéis e permissões."
        />
      </div>
    );
  }

  const crumbs = current?.path ?? [];
  const empty = !loading && all.length === 0;
  const imageFiles = files;

  return (
    <div className="flex h-full min-w-0">
      {/* ---------------------------------------------------- lateral */}
      <aside className="flex w-[244px] shrink-0 flex-col border-r border-separator">
        <div className="p-3 pb-2">
          <Dropdown>
            <Dropdown.Trigger
              isDisabled={!rCreate}
              aria-label="Novo"
              className="flex h-11 w-full items-center gap-2.5 rounded-xl bg-surface px-4 text-[14px] font-medium shadow-surface transition-[box-shadow,background-color] outline-none hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-focus/50 disabled:opacity-50"
            >
              <span className="flex size-6 items-center justify-center rounded-lg bg-gradient-to-br from-ember-400 to-ember-600 text-white">
                <Plus size={15} strokeWidth={2.5} />
              </span>
              Novo
            </Dropdown.Trigger>
            <Dropdown.Popover placement="bottom start" className="min-w-[220px]">
              <Dropdown.Menu aria-label="Novo" onAction={(k) => (k === "folder" ? setDialog({ type: "newFolder", parent: folderId }) : pickFiles(folderId))}>
                <Dropdown.Item id="folder" textValue="Nova pasta">
                  <FolderPlus size={15} /> Nova pasta
                </Dropdown.Item>
                <Dropdown.Item id="upload" textValue="Carregar ficheiros">
                  <Upload size={15} /> Carregar ficheiros
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          <FolderTree
            tree={tree}
            current={filtering ? -1 : folderId}
            path={crumbs.map((c) => c.id)}
            onOpen={(id) =>
              setSearch({
                folder: id ?? undefined,
                q: undefined,
                type: undefined,
              })
            }
            onFilesTo={dropFiles}
            onItemsTo={dropItems}
            onContext={(f, e) => onContext(folderItem(f), e)}
          />
        </div>
        <div className="p-3 pt-0">
          <StatsCard stats={stats} />
        </div>
      </aside>

      {/* ---------------------------------------------------- conteúdo */}
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-separator px-5">
          <SearchBox value={q} onChange={(v) => setSearch({ q: v || undefined })} />
          <div className="flex-1" />
          <div className="flex items-center rounded-lg bg-default/70 p-0.5" role="group" aria-label="Vista">
            {(
              [
                ["grid", LayoutGrid, "Grelha"],
                ["list", List, "Lista"],
              ] as const
            ).map(([v, Icon, label]) => (
              <button
                key={v}
                type="button"
                aria-label={label}
                aria-pressed={view === v}
                title={label}
                onClick={() => setSearch({ view: v === "list" ? "list" : undefined })}
                className={`flex h-7 w-8 items-center justify-center rounded-md transition-colors ${view === v ? "bg-surface text-foreground shadow-surface" : "text-muted hover:text-foreground"}`}
              >
                <Icon size={15} />
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label={details ? "Esconder detalhes" : "Ver detalhes"}
            aria-pressed={details}
            title="Detalhes"
            onClick={() => toggleDetails()}
            className={`flex size-8 items-center justify-center rounded-lg transition-colors ${details ? "bg-ember-500/12 text-ember-600 dark:text-ember-400" : "text-muted hover:bg-default/70 hover:text-foreground"}`}
          >
            <Info size={17} />
          </button>
        </header>

        <div className="flex shrink-0 items-center gap-3 px-5 pt-4">
          <nav aria-label="Caminho" className="flex min-w-0 flex-1 items-center gap-0.5 text-[20px] font-semibold tracking-[-0.01em]">
            {searching ? (
              <span className="flex min-w-0 items-center gap-2 px-2">
                <span className="truncate">Resultados para «{q}»</span>
              </span>
            ) : (
              <>
                <Crumb
                  id={null}
                  label={ROOT}
                  last={crumbs.length === 0}
                  onOpen={() => setSearch({ folder: undefined })}
                  onFilesTo={dropFiles}
                  onItemsTo={dropItems}
                />
                {crumbs.map((c, i) => (
                  <span key={c.id} className={`flex min-w-0 items-center gap-0.5 ${i === crumbs.length - 1 ? "max-w-[70%] shrink-0" : ""}`}>
                    <ChevronRight size={16} className="shrink-0 text-muted/60" />
                    {i === crumbs.length - 1 && current ? (
                      <Dropdown>
                        <Dropdown.Trigger className="flex min-w-0 items-center gap-1 truncate rounded-lg px-2 py-1 outline-none hover:bg-default/70 focus-visible:ring-2 focus-visible:ring-focus/50">
                          <span className="truncate">{c.name}</span>
                          <ChevronDown size={15} className="shrink-0 text-muted" />
                        </Dropdown.Trigger>
                        <Dropdown.Popover placement="bottom start" className="min-w-[210px]">
                          <Dropdown.Menu
                            aria-label={`Pasta ${c.name}`}
                            onAction={(k) => {
                              const it = folderItem(current);
                              if (k === "new")
                                setDialog({
                                  type: "newFolder",
                                  parent: current.id,
                                });
                              else if (k === "upload") pickFiles(current.id);
                              else if (k === "rename") askRename(it);
                              else if (k === "move") askMove([it]);
                              else if (k === "delete") askDelete([it]);
                            }}
                          >
                            <Dropdown.Item id="new" textValue="Nova pasta" isDisabled={!rCreate}>
                              <FolderPlus size={15} /> Nova pasta
                            </Dropdown.Item>
                            <Dropdown.Item id="upload" textValue="Carregar ficheiros" isDisabled={!rCreate}>
                              <Upload size={15} /> Carregar ficheiros
                            </Dropdown.Item>
                            <Dropdown.Item id="rename" textValue="Mudar o nome" isDisabled={!rUpdate}>
                              <Pencil size={15} /> Mudar o nome
                            </Dropdown.Item>
                            <Dropdown.Item id="move" textValue="Mover para" isDisabled={!rUpdate}>
                              <FolderInput size={15} /> Mover para…
                            </Dropdown.Item>
                            <Dropdown.Item id="delete" textValue="Apagar" variant="danger" isDisabled={!rDelete}>
                              <Trash2 size={15} /> Apagar
                            </Dropdown.Item>
                          </Dropdown.Menu>
                        </Dropdown.Popover>
                      </Dropdown>
                    ) : (
                      <Crumb id={c.id} label={c.name} last={false} onOpen={() => setSearch({ folder: c.id })} onFilesTo={dropFiles} onItemsTo={dropItems} />
                    )}
                  </span>
                ))}
              </>
            )}
          </nav>
          <Dropdown>
            <Dropdown.Trigger className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-muted outline-none hover:bg-default/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus/50">
              <ArrowDownUp size={14} />
              {SORTS.find((s) => s.id === sort)?.label ?? "Ordenar"}
            </Dropdown.Trigger>
            <Dropdown.Popover placement="bottom end" className="min-w-[230px]">
              <Dropdown.Menu
                aria-label="Ordenar"
                onAction={(k) =>
                  setSearch({
                    sort: k === "createdAt:desc" ? undefined : (k as MediaSort),
                  })
                }
              >
                {SORTS.map((s) => (
                  <Dropdown.Item key={s.id} id={s.id} textValue={s.label}>
                    <span className="flex w-4 justify-center">{s.id === sort ? <Check size={14} className="text-ember-500" /> : null}</span>
                    {s.label}
                  </Dropdown.Item>
                ))}
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </div>

        {/* filtros, ou a barra da selecção */}
        <div className="flex h-14 shrink-0 items-center gap-2 px-5">
          {selected.length > 0 ? (
            <div className="animate-rise flex h-9 flex-1 items-center gap-1 rounded-full bg-surface-secondary pr-2 pl-1 shadow-surface">
              <IconButton label="Limpar selecção" icon={X} onPress={() => setSel(new Set())} />
              <span className="mr-2 text-[13px] font-medium">
                {selected.length} {selected.length === 1 ? "seleccionado" : "seleccionados"}
              </span>
              <IconButton label="Mover para…" icon={FolderInput} onPress={() => askMove(selected)} isDisabled={!selected.every(canEdit)} />
              {selected.some((i) => i.kind === "file") ? (
                <>
                  <IconButton label="Descarregar" icon={Download} onPress={() => void download(selected)} />
                  <IconButton label="Copiar link" icon={Copy} onPress={() => copyLinks(selected)} />
                </>
              ) : null}
              <IconButton label="Apagar" icon={Trash2} onPress={() => askDelete(selected)} isDisabled={!selected.every(canDel)} />
              {selected.length === 1 ? (
                <IconButton label="Mudar o nome" icon={Pencil} onPress={() => askRename(selected[0])} isDisabled={!canEdit(selected[0])} />
              ) : null}
              <span className="ml-auto text-[12px] text-muted">
                {selected.length < all.length ? (
                  <button type="button" className="hover:text-foreground" onClick={() => setSel(new Set(all.map((i) => i.key)))}>
                    Seleccionar tudo
                  </button>
                ) : null}
              </span>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto" role="group" aria-label="Tipo">
              <Chip active={!type} onClick={() => setSearch({ type: undefined })}>
                Todos
              </Chip>
              {MEDIA_KINDS.map((k) => (
                <Chip key={k} active={type === k} onClick={() => setSearch({ type: type === k ? undefined : k })}>
                  {KIND_META[k].plural}
                </Chip>
              ))}
            </div>
          )}
        </div>

        <div
          ref={scroller}
          {...pageDrop.props}
          onMouseDown={onBandStart}
          onContextMenu={onEmptyContext}
          className="relative min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-10"
        >
          {loading ? (
            <LoadingGrid list={view === "list"} />
          ) : empty ? (
            filtering ? (
              <EmptyState
                icon={SearchX}
                title={searching ? `Nada encontrado para «${q}»` : `Sem ${KIND_META[type!].plural.toLowerCase()} ${folderId ? "nesta pasta" : "na biblioteca"}`}
                description="Experimente outro termo ou limpe os filtros."
                action={
                  <Button variant="secondary" size="sm" onPress={() => setSearch({ q: undefined, type: undefined })}>
                    Limpar filtros
                  </Button>
                }
              />
            ) : (
              <DropHint
                folder={current?.name ?? null}
                canUpload={!!rCreate}
                onUpload={() => pickFiles(folderId)}
                onFolder={() => setDialog({ type: "newFolder", parent: folderId })}
              />
            )
          ) : view === "list" ? (
            <ItemList
              folders={folderItems}
              files={fileItems}
              h={handlers}
              sort={sort}
              onSort={(s) => setSearch({ sort: s === "createdAt:desc" ? undefined : s })}
            />
          ) : (
            <ItemGrid folders={folderItems} files={fileItems} h={handlers} />
          )}

          {files.length < total && !loading ? (
            <div ref={sentinel} className="flex justify-center py-6">
              <Button size="sm" variant="tertiary" isPending={loadingMore} onPress={() => void loadMore()}>
                Carregar mais ({total - files.length})
              </Button>
            </div>
          ) : null}

          {pageDrop.over ? (
            <div className="pointer-events-none absolute inset-2 z-10 flex items-center justify-center rounded-2xl border-2 border-dashed border-ember-500 bg-ember-500/6">
              <div className="animate-rise flex items-center gap-2.5 rounded-full bg-ember-600 px-5 py-2.5 text-[13.5px] font-medium text-white shadow-lg">
                <CloudUpload size={18} /> Largue para carregar em {folderName(folderId)}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {details ? (
        <DetailsPanel
          items={selected}
          current={current ? current : { name: searching ? "Pesquisa" : ROOT }}
          canEdit={canEdit}
          canDelete={canDel}
          onClose={() => toggleDetails(false)}
          onSaved={(f) => setFiles((fs) => fs.map((x) => (x.id === f.id ? { ...x, ...f } : x)))}
          onDelete={askDelete}
          onOpen={open}
          onPreview={(f) => setLightbox(files.findIndex((x) => x.id === f.id))}
        />
      ) : null}

      {band ? (
        <div
          className="pointer-events-none fixed z-30 rounded-sm border border-ember-500/70 bg-ember-500/10"
          style={{ left: band.x, top: band.y, width: band.w, height: band.h }}
        />
      ) : null}

      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          upload(Array.from(e.target.files ?? []), uploadTo.current);
          e.target.value = "";
        }}
      />

      {menu ? <ContextMenu x={menu.x} y={menu.y} entries={menuEntries(menu.targets)} onAction={onMenuAction} onClose={() => setMenu(null)} /> : null}

      {lightbox !== null && lightbox >= 0 ? (
        <Lightbox
          files={imageFiles}
          index={lightbox}
          onIndex={setLightbox}
          onClose={() => setLightbox(null)}
          onDetails={(f) => {
            setLightbox(null);
            setSel(new Set([fileItem(f).key]));
            toggleDetails(true);
          }}
        />
      ) : null}

      {dialog?.type === "newFolder" ? (
        <NameDialog
          title="Nova pasta"
          label="Nome da pasta"
          initial="Pasta sem nome"
          confirm="Criar"
          onClose={() => setDialog(null)}
          onSubmit={async (name) => {
            await api.createFolder(name, dialog.parent);
            toast.success(`Pasta «${name}» criada`);
            refresh();
          }}
        />
      ) : null}
      {dialog?.type === "rename" ? (
        <NameDialog
          title="Mudar o nome"
          label="Novo nome"
          initial={itemName(dialog.item)}
          confirm="Guardar"
          selectBase={dialog.item.kind === "file"}
          onClose={() => setDialog(null)}
          onSubmit={(name) => rename(dialog.item, name)}
        />
      ) : null}
      {dialog?.type === "move" ? (
        <MoveDialog items={dialog.items} tree={tree} onClose={() => setDialog(null)} onMove={(dest) => move(dialog.items, dest)} />
      ) : null}
      {dialog?.type === "delete" ? <DeleteDialog items={dialog.items} onClose={() => setDialog(null)} onConfirm={() => remove(dialog.items)} /> : null}

      <UploadPanel uploads={uploads} />
      <PreventWindowDrop />
    </div>
  );
}

// largar um ficheiro fora das zonas não abre o ficheiro no browser
function PreventWindowDrop() {
  useEffect(() => {
    const stop = (e: globalThis.DragEvent) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);
  return null;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`h-8 rounded-lg px-3 text-[13px] font-medium transition-colors ${
        active
          ? "bg-ember-500/12 text-ember-700 dark:text-ember-300"
          : "text-foreground/70 ring-1 ring-border ring-inset hover:bg-default/70 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text.trim() === value) return;
    const t = setTimeout(() => onChange(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text, value, onChange]);
  return (
    <SearchField value={text} onChange={setText} onClear={() => setText("")} aria-label="Pesquisar na Media Library" className="w-full max-w-[520px]">
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input placeholder="Pesquisar ficheiros e pastas…" />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}

function LoadingGrid({ list }: { list: boolean }) {
  if (list) {
    return (
      <div className="flex flex-col gap-3 rounded-[14px] bg-surface p-4 shadow-surface">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="h-4 w-1/3 rounded-md" />
            <Skeleton className="ml-auto h-4 w-16 rounded-md" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(188px,1fr))] gap-3 pt-7">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-xl bg-surface p-1.5 shadow-surface">
          <Skeleton className="aspect-[4/3] rounded-[9px]" />
          <div className="flex flex-col gap-1.5 px-1.5 py-2.5">
            <Skeleton className="h-3.5 w-3/4 rounded" />
            <Skeleton className="h-3 w-1/3 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

function DropHint({ folder, canUpload, onUpload, onFolder }: { folder: string | null; canUpload: boolean; onUpload: () => void; onFolder: () => void }) {
  return (
    <div className="flex h-full min-h-[420px] flex-col items-center justify-center text-center">
      <div className="relative mb-6">
        <div className="absolute inset-0 scale-150 rounded-full bg-[var(--app-glow)] blur-2xl" />
        <div className="relative flex size-20 items-center justify-center rounded-3xl bg-surface shadow-surface">
          <CloudUpload size={34} strokeWidth={1.5} className="text-ember-500" />
        </div>
      </div>
      <h3 className="text-[16px] font-semibold">{folder ? `«${folder}» está vazia` : "A biblioteca está vazia"}</h3>
      <p className="mt-1.5 max-w-sm text-[13.5px] text-muted">
        {canUpload
          ? "Arraste ficheiros do computador para aqui, ou use os botões abaixo. Imagens ganham miniaturas automaticamente."
          : "Ainda não há ficheiros aqui."}
      </p>
      {canUpload ? (
        <div className="mt-6 flex gap-2">
          <Button onPress={onUpload}>
            <Upload size={15} /> Carregar ficheiros
          </Button>
          <Button variant="secondary" onPress={onFolder}>
            <FolderPlus size={15} /> Nova pasta
          </Button>
        </div>
      ) : null}
    </div>
  );
}
