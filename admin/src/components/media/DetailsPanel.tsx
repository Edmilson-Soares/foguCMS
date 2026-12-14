// Painel de detalhes (à direita): pré-visualização, informação, edição e uso.
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button, Input, Label, Skeleton, TextArea, TextField, toast } from "@heroui/react";
import { Download, ExternalLink, FileText, Folder, HardDrive, Info, Trash2, X } from "lucide-react";
import { api, fileUrl } from "../../lib/api";
import { describe } from "../../lib/errors";
import { dateTime } from "../../lib/format";
import { KIND_META, downloadFile, formatKb, kindOf } from "../../lib/media";
import { fullName } from "../../lib/session";
import type { MediaFile, MediaFolder } from "../../lib/types";
import { CopyButton, IconButton } from "../ui";
import { FileThumb } from "./Items";
import type { Item } from "./model";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-[13px]">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

function FileDetails({
  file: initial,
  canEdit,
  canDelete,
  onSaved,
  onDelete,
  onPreview,
}: {
  file: MediaFile;
  canEdit: boolean;
  canDelete: boolean;
  onSaved: (f: MediaFile) => void;
  onDelete: () => void;
  onPreview: () => void;
}) {
  const [full, setFull] = useState<MediaFile | null>(null);
  const [d, setD] = useState({
    name: initial.name,
    alt: initial.alternativeText ?? "",
    caption: initial.caption ?? "",
  });
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let live = true;
    setFull(null);
    setD({
      name: initial.name,
      alt: initial.alternativeText ?? "",
      caption: initial.caption ?? "",
    });
    api
      .file(initial.id)
      .then((f) => live && setFull(f))
      .catch(() => live && setFull(initial));
    return () => {
      live = false;
    };
    // só quando muda de ficheiro
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial.id, initial.updatedAt]);

  const f = full ?? initial;
  const dirty = d.name.trim() !== f.name || d.alt.trim() !== (f.alternativeText ?? "") || d.caption.trim() !== (f.caption ?? "");
  const save = async () => {
    setSaving(true);
    try {
      const out = await api.updateFile(f.id, {
        name: d.name.trim(),
        alternativeText: d.alt.trim() || null,
        caption: d.caption.trim() || null,
      });
      toast.success("Detalhes guardados");
      setFull({ ...out, usage: full?.usage });
      onSaved(out);
    } catch (e) {
      toast.danger(describe(e));
    } finally {
      setSaving(false);
    }
  };
  const isImage = kindOf(f.mime) === "images";
  const url = fileUrl(f.url);

  return (
    <div className="flex flex-col gap-5">
      <button
        type="button"
        onClick={onPreview}
        aria-label={`Pré-visualizar ${f.name}`}
        className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-surface-secondary bg-[length:16px_16px] bg-[linear-gradient(45deg,oklch(0.5_0_0/0.06)_25%,transparent_25%,transparent_75%,oklch(0.5_0_0/0.06)_75%),linear-gradient(45deg,oklch(0.5_0_0/0.06)_25%,transparent_25%,transparent_75%,oklch(0.5_0_0/0.06)_75%)] bg-[position:0_0,8px_8px]"
      >
        <FileThumb file={f} size={500} className={isImage ? "!object-contain" : ""} iconSize={44} />
      </button>

      <div className="flex gap-1.5">
        <Button size="sm" variant="secondary" className="flex-1" onPress={() => void downloadFile(f)}>
          <Download size={14} /> Descarregar
        </Button>
        <Button size="sm" variant="secondary" className="flex-1" onPress={() => window.open(url, "_blank", "noopener")}>
          <ExternalLink size={14} /> Abrir
        </Button>
        {canDelete ? <IconButton label="Apagar" icon={Trash2} variant="danger-soft" onPress={onDelete} /> : null}
      </div>

      <section>
        <h3 className="mb-1 text-[12px] font-medium tracking-[0.04em] text-muted uppercase">Informação</h3>
        <dl className="divide-y divide-separator">
          <Row label="Tipo">
            {KIND_META[kindOf(f.mime)].label} <span className="font-mono text-[11.5px] text-muted">{f.mime}</span>
          </Row>
          <Row label="Tamanho">{formatKb(f.size)}</Row>
          {f.width && f.height ? (
            <Row label="Dimensões">
              {f.width} × {f.height} px
            </Row>
          ) : null}
          {f.formats ? <Row label="Variantes">{Object.keys(f.formats).join(", ")}</Row> : null}
          <Row label="Localização">
            <span className="inline-flex items-center gap-1">
              {(full?.folderPath?.length ?? 0) > 0 ? <Folder size={13} className="text-muted" /> : <HardDrive size={13} className="text-muted" />}
              {full?.folderPath?.length ? full.folderPath.map((p) => p.name).join(" / ") : f.folder ? f.folder.name : "A minha biblioteca"}
            </span>
          </Row>
          <Row label="Dono">{f.createdBy ? fullName(f.createdBy) : "—"}</Row>
          <Row label="Carregado">{dateTime(f.createdAt)}</Row>
          <Row label="Modificado">{dateTime(f.updatedAt)}</Row>
          <Row label="Armazenamento">{f.provider === "local" ? "Disco local" : f.provider}</Row>
        </dl>
        <div className="mt-2 flex items-center gap-1 rounded-lg bg-surface-secondary py-1 pr-1 pl-2.5">
          <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-muted" title={url}>
            {url}
          </span>
          <CopyButton value={url} label="Copiar link" />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-[12px] font-medium tracking-[0.04em] text-muted uppercase">Detalhes</h3>
        <TextField value={d.name} onChange={(v) => setD((x) => ({ ...x, name: v }))} isDisabled={!canEdit}>
          <Label>Nome</Label>
          <Input />
        </TextField>
        <TextField value={d.alt} onChange={(v) => setD((x) => ({ ...x, alt: v }))} isDisabled={!canEdit}>
          <Label>Texto alternativo</Label>
          <Input placeholder={isImage ? "Descreva a imagem para leitores de ecrã" : ""} />
        </TextField>
        <TextField value={d.caption} onChange={(v) => setD((x) => ({ ...x, caption: v }))} isDisabled={!canEdit}>
          <Label>Legenda</Label>
          <TextArea rows={2} />
        </TextField>
        {canEdit ? (
          <div className="flex justify-end gap-2">
            {dirty ? (
              <Button
                size="sm"
                variant="tertiary"
                onPress={() =>
                  setD({
                    name: f.name,
                    alt: f.alternativeText ?? "",
                    caption: f.caption ?? "",
                  })
                }
              >
                Repor
              </Button>
            ) : null}
            <Button size="sm" onPress={save} isPending={saving} isDisabled={!dirty || d.name.trim() === ""}>
              Guardar
            </Button>
          </div>
        ) : (
          <p className="text-[12px] text-muted">Só pode alterar ficheiros que carregou.</p>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-[12px] font-medium tracking-[0.04em] text-muted uppercase">Usado em</h3>
        {full === null ? (
          <Skeleton className="h-9 rounded-lg" />
        ) : (full.usage ?? []).length === 0 ? (
          <p className="rounded-lg bg-surface-secondary px-3 py-2.5 text-[12.5px] text-muted">Nenhum conteúdo usa este ficheiro.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {(full.usage ?? []).map((u, i) => (
              <li key={i}>
                <Link
                  to="/content-manager/$uid/$documentId"
                  params={{ uid: u.uid, documentId: u.documentId }}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] hover:bg-default/70"
                >
                  <FileText size={15} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate">
                    {u.displayName} <span className="text-muted">· {u.field}</span>
                  </span>
                  <span
                    className={`rounded-md px-1.5 text-[10.5px] font-medium ${u.published ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-zinc-500/10 text-muted"}`}
                  >
                    {u.published ? "Publicado" : "Rascunho"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function FolderDetails({ folder, onOpen }: { folder: MediaFolder; onOpen: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-surface-secondary">
        <Folder size={56} strokeWidth={1.3} className="fill-ember-500/15 text-ember-500" />
      </div>
      <Button size="sm" variant="secondary" onPress={onOpen}>
        Abrir pasta
      </Button>
      <dl className="divide-y divide-separator">
        <Row label="Ficheiros">{folder.fileCount}</Row>
        <Row label="Subpastas">{folder.folderCount}</Row>
        <Row label="Criada">{dateTime(folder.createdAt)}</Row>
        <Row label="Modificada">{dateTime(folder.updatedAt)}</Row>
      </dl>
    </div>
  );
}

export function DetailsPanel({
  items,
  current,
  canEdit,
  canDelete,
  onClose,
  onSaved,
  onDelete,
  onOpen,
  onPreview,
}: {
  items: Item[];
  current: { name: string; fileCount?: number; folderCount?: number } | null;
  canEdit: (i: Item) => boolean;
  canDelete: (i: Item) => boolean;
  onClose: () => void;
  onSaved: (f: MediaFile) => void;
  onDelete: (items: Item[]) => void;
  onOpen: (i: Item) => void;
  onPreview: (f: MediaFile) => void;
}) {
  const one = items.length === 1 ? items[0] : null;
  const title = one
    ? one.kind === "folder"
      ? one.folder.name
      : one.file.name
    : items.length > 1
      ? `${items.length} itens seleccionados`
      : (current?.name ?? "A minha biblioteca");
  const size = items.reduce((n, i) => n + (i.kind === "file" ? i.file.size : 0), 0);
  return (
    <aside aria-label="Detalhes" className="flex w-[340px] shrink-0 flex-col border-l border-separator bg-background">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-separator pr-2 pl-5">
        <h2 className="min-w-0 flex-1 truncate text-[14px] font-semibold" title={title}>
          {title}
        </h2>
        <IconButton label="Fechar detalhes" icon={X} onPress={onClose} />
      </div>
      <div key={items.map((i) => i.key).join(",")} className="flex-1 overflow-y-auto p-5">
        {one?.kind === "file" ? (
          <FileDetails
            key={one.file.id}
            file={one.file}
            canEdit={canEdit(one)}
            canDelete={canDelete(one)}
            onSaved={onSaved}
            onDelete={() => onDelete([one])}
            onPreview={() => onPreview(one.file)}
          />
        ) : one?.kind === "folder" ? (
          <FolderDetails folder={one.folder} onOpen={() => onOpen(one)} />
        ) : items.length > 1 ? (
          <div className="flex flex-col gap-4">
            <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-surface-secondary text-[40px] font-semibold text-muted tabular-nums">
              {items.length}
            </div>
            <dl className="divide-y divide-separator">
              <Row label="Pastas">{items.filter((i) => i.kind === "folder").length}</Row>
              <Row label="Ficheiros">{items.filter((i) => i.kind === "file").length}</Row>
              <Row label="Tamanho dos ficheiros">{formatKb(size)}</Row>
            </dl>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 pt-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-surface shadow-surface">
              <Info size={20} className="text-ember-500" />
            </span>
            <p className="max-w-[240px] text-[13px] text-muted">
              Seleccione um ficheiro ou uma pasta para ver os detalhes, editar o texto alternativo e saber onde é usado.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
