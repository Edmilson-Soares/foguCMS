// Diálogos da Media Library: nome (nova pasta, renomear), mover e apagar.
import { useMemo, useState } from "react";
import { Button, FieldError, Input, Label, Modal, TextField } from "@heroui/react";
import { ChevronRight, Folder, FolderInput, HardDrive, Trash2 } from "lucide-react";
import { describe, fieldErrors } from "../../lib/errors";
import { baseName } from "../../lib/media";
import type { MediaFolder } from "../../lib/types";
import { describeItems, type Item } from "./model";

export function NameDialog({
  title,
  label,
  initial,
  confirm,
  selectBase,
  onSubmit,
  onClose,
}: {
  title: string;
  label: string;
  initial: string;
  confirm: string;
  // selecciona só o nome sem extensão, como no Drive
  selectBase?: boolean;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const v = value.trim();
    if (!v) return setError("Escreva um nome");
    setPending(true);
    try {
      await onSubmit(v);
      onClose();
    } catch (err) {
      const f = fieldErrors(err);
      setError(f.name ?? describe(err));
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal.Backdrop isOpen onOpenChange={(o) => !o && onClose()}>
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-[420px]">
          <Modal.Header>
            <Modal.Heading>{title}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <form id="media-name-form" noValidate onSubmit={submit}>
              <TextField
                value={value}
                onChange={(v) => {
                  setValue(v);
                  setError(null);
                }}
                isInvalid={!!error}
                aria-label={label}
              >
                <Label className="sr-only">{label}</Label>
                <Input
                  autoFocus
                  autoComplete="off"
                  onFocus={(e) => {
                    const el = e.currentTarget;
                    const end = selectBase ? baseName(el.value).length : el.value.length;
                    requestAnimationFrame(() => el.setSelectionRange(0, end));
                  }}
                />
                {error ? <FieldError>{error}</FieldError> : null}
              </TextField>
            </form>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" slot="close">
              Cancelar
            </Button>
            <Button type="submit" form="media-name-form" isPending={pending}>
              {confirm}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

// escolher a pasta de destino; as pastas que se movem (e o que têm dentro) não servem
export function MoveDialog({
  items,
  tree,
  onMove,
  onClose,
}: {
  items: Item[];
  tree: MediaFolder[];
  onMove: (destination: number | null) => Promise<void>;
  onClose: () => void;
}) {
  const byParent = useMemo(() => {
    const m = new Map<number | null, MediaFolder[]>();
    for (const f of tree) m.set(f.parentId, [...(m.get(f.parentId) ?? []), f]);
    return m;
  }, [tree]);
  const byId = useMemo(() => new Map(tree.map((f) => [f.id, f])), [tree]);
  const moving = new Set(items.flatMap((i) => (i.kind === "folder" ? [i.folder.id] : [])));
  const first = items[0];
  const start = first ? (first.kind === "folder" ? first.folder.parentId : first.file.folderId) : null;
  const [at, setAt] = useState<number | null>(start);
  const [chosen, setChosen] = useState<number | null>(start);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trail: MediaFolder[] = [];
  for (let id = at; id !== null;) {
    const f = byId.get(id);
    if (!f) break;
    trail.unshift(f);
    id = f.parentId;
  }
  const blocked = (id: number | null) => {
    for (let x = id; x !== null; x = byId.get(x)?.parentId ?? null) if (moving.has(x)) return true;
    return false;
  };
  const children = (byParent.get(at) ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, "pt"));
  const same = items.every((i) => (i.kind === "folder" ? i.folder.parentId : i.file.folderId) === chosen);

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      await onMove(chosen);
      onClose();
    } catch (e) {
      setError(describe(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal.Backdrop isOpen onOpenChange={(o) => !o && onClose()}>
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-[480px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Mover {describeItems(items)}</Modal.Heading>
            <p className="text-[13px] text-muted">Escolha a pasta de destino.</p>
          </Modal.Header>
          <Modal.Body>
            <nav aria-label="Caminho" className="mb-2 flex flex-wrap items-center gap-0.5 text-[13px]">
              <button
                type="button"
                onClick={() => {
                  setAt(null);
                  setChosen(null);
                }}
                className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-muted hover:bg-default hover:text-foreground"
              >
                <HardDrive size={13} /> A minha biblioteca
              </button>
              {trail.map((f) => (
                <span key={f.id} className="flex items-center gap-0.5">
                  <ChevronRight size={13} className="text-muted/60" />
                  <button
                    type="button"
                    onClick={() => {
                      setAt(f.id);
                      setChosen(f.id);
                    }}
                    className="rounded-md px-1.5 py-0.5 text-muted hover:bg-default hover:text-foreground"
                  >
                    {f.name}
                  </button>
                </span>
              ))}
            </nav>
            <div role="listbox" aria-label="Pastas" className="h-[260px] overflow-y-auto rounded-xl border border-border p-1">
              {children.length === 0 ? (
                <p className="flex h-full items-center justify-center text-[13px] text-muted">Sem subpastas: pode mover para aqui.</p>
              ) : (
                children.map((f) => {
                  const off = blocked(f.id);
                  const on = chosen === f.id;
                  return (
                    <div
                      key={f.id}
                      role="option"
                      aria-selected={on}
                      aria-disabled={off}
                      onClick={() => !off && setChosen(f.id)}
                      onDoubleClick={() => {
                        if (off) return;
                        setAt(f.id);
                        setChosen(f.id);
                      }}
                      className={`flex h-9 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-[13px] select-none ${
                        off ? "opacity-40" : on ? "bg-ember-500/10 text-ember-700 dark:text-ember-400" : "hover:bg-default/70"
                      }`}
                    >
                      <Folder size={16} className={on ? "fill-ember-500/20 text-ember-500" : "text-muted"} />
                      <span className="flex-1 truncate">{f.name}</span>
                      {!off && (byParent.get(f.id)?.length ?? 0) > 0 ? (
                        <button
                          type="button"
                          aria-label={`Abrir ${f.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setAt(f.id);
                            setChosen(f.id);
                          }}
                          className="rounded p-1 text-muted hover:bg-default hover:text-foreground"
                        >
                          <ChevronRight size={14} />
                        </button>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
            {error ? <p className="mt-2 text-[12.5px] text-danger">{error}</p> : null}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" slot="close">
              Cancelar
            </Button>
            <Button onPress={submit} isPending={pending} isDisabled={same || blocked(chosen)}>
              <FolderInput size={15} /> Mover para {chosen === null ? "A minha biblioteca" : (byId.get(chosen)?.name ?? "aqui")}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

export function DeleteDialog({ items, onConfirm, onClose }: { items: Item[]; onConfirm: () => Promise<void>; onClose: () => void }) {
  const [pending, setPending] = useState(false);
  const folders = items.filter((i) => i.kind === "folder");
  const single = items.length === 1 ? items[0] : null;
  const name = single ? (single.kind === "folder" ? single.folder.name : single.file.name) : null;
  const run = async () => {
    setPending(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal.Backdrop isOpen onOpenChange={(o) => !o && onClose()}>
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-[440px]">
          <Modal.Header>
            <Modal.Icon className="bg-danger/10 text-danger">
              <Trash2 size={18} />
            </Modal.Icon>
            <Modal.Heading>{name ? `Apagar «${name}»?` : `Apagar ${describeItems(items)}?`}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <p className="text-[13.5px] text-muted">
              {folders.length > 0 ? "As pastas são apagadas com tudo o que contêm: subpastas e ficheiros. " : "Os ficheiros são apagados do armazenamento. "}
              Os conteúdos que os usam deixam de os mostrar. Não é possível desfazer.
            </p>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" slot="close">
              Cancelar
            </Button>
            <Button variant="danger" onPress={run} isPending={pending}>
              Apagar
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
