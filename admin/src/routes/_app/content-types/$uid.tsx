import { useMemo, useState } from "react";
import {
  createFileRoute,
  getRouteApi,
  useBlocker,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import {
  Button,
  Description,
  Input,
  Label,
  Modal,
  TextField,
  toast,
} from "@heroui/react";
import {
  ArrowDown,
  ArrowUp,
  Blocks,
  FileStack,
  File as FileIcon,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Page } from "../../../components/AppShell";
import { FieldDialog } from "../../../components/builder/FieldDialog";
import { MigrationDialog } from "../../../components/builder/MigrationDialog";
import { CardChoice, SwitchRow } from "../../../components/fields";
import {
  CopyButton,
  EmptyState,
  IconButton,
  PageHeader,
  Pill,
} from "../../../components/ui";
import { api, ApiError } from "../../../lib/api";
import { RELATION_META, TYPE_META, TypeBadge } from "../../../lib/attributes";
import { describe, notifyError } from "../../../lib/errors";
import { kebab, pluralize } from "../../../lib/format";
import { KIND_META } from "../../../lib/media";
import {
  MEDIA_KINDS,
  type Attribute,
  type Definition,
  type Plan,
} from "../../../lib/types";

export const Route = createFileRoute("/_app/content-types/$uid")({
  loader: ({ params }) =>
    params.uid === "new" ? null : api.contentType(params.uid),
  component: EditorRoute,
});

const parent = getRouteApi("/_app/content-types");

const EMPTY: Definition = {
  kind: "collectionType",
  singularName: "",
  pluralName: "",
  displayName: "",
  draftAndPublish: true,
  attributes: [],
};
const TEXTUAL = ["string", "text", "richtext", "email", "password", "uid"];
const NUMERIC = ["integer", "biginteger", "float", "decimal"];

// só as opções que se aplicam ao tipo de cada campo
function clean(d: Definition): Definition {
  return {
    ...d,
    attributes: d.attributes.map((a) => {
      const out: Attribute = { name: a.name, type: a.type };
      if (a.private) out.private = true;
      if (a.type === "relation") {
        out.relation = a.relation;
        out.target = a.target;
        if (a.mappedBy) out.mappedBy = a.mappedBy;
        if (
          a.onDelete &&
          !a.mappedBy &&
          (a.relation === "manyToOne" || a.relation === "oneToOne")
        )
          out.onDelete = a.onDelete;
        return out;
      }
      if (a.required) out.required = true;
      if (a.type === "media") {
        if (a.multiple) out.multiple = true;
        if (
          a.allowedTypes &&
          a.allowedTypes.length > 0 &&
          a.allowedTypes.length < MEDIA_KINDS.length
        )
          out.allowedTypes = a.allowedTypes;
        if (a.description) out.description = a.description;
        return out;
      }
      if (a.unique) out.unique = true;
      if (TEXTUAL.includes(a.type)) {
        if (a.minLength !== undefined) out.minLength = a.minLength;
        if (a.maxLength !== undefined) out.maxLength = a.maxLength;
      }
      if (NUMERIC.includes(a.type)) {
        if (a.min !== undefined) out.min = a.min;
        if (a.max !== undefined) out.max = a.max;
      }
      if (a.type === "uid" && a.targetField) out.targetField = a.targetField;
      if (a.type === "enumeration") out.enum = a.enum ?? [];
      if (a.default !== undefined) out.default = a.default;
      if (a.description) out.description = a.description;
      return out;
    }),
  };
}

function EditorRoute() {
  const { uid } = Route.useParams();
  // estado novo sempre que se muda de modelo
  return <Editor key={uid} />;
}

function Editor() {
  const { uid } = Route.useParams();
  const loaded = Route.useLoaderData();
  const models = parent.useLoaderData();
  const navigate = useNavigate();
  const router = useRouter();
  const isNew = uid === "new";

  const original = useMemo(
    () => (loaded ? loaded.definition : EMPTY),
    [loaded],
  );
  const [def, setDef] = useState<Definition>(original);
  const [autoNames, setAutoNames] = useState(isNew);
  const [editing, setEditing] = useState<{ index: number | null } | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saved, setSaved] = useState(false);

  const dirty = JSON.stringify(clean(def)) !== JSON.stringify(clean(original));
  useBlocker({
    shouldBlockFn: () =>
      dirty &&
      !saved &&
      !window.confirm(
        "Há alterações por guardar neste modelo. Sair mesmo assim?",
      ),
    enableBeforeUnload: () => dirty && !saved,
  });

  const update = (patch: Partial<Definition>) =>
    setDef((d) => ({ ...d, ...patch }));
  const setDisplayName = (name: string) => {
    if (autoNames) {
      const singular = kebab(name);
      update({
        displayName: name,
        singularName: singular,
        pluralName: pluralize(singular),
      });
    } else update({ displayName: name });
  };

  const move = (i: number, delta: number) => {
    const j = i + delta;
    if (j < 0 || j >= def.attributes.length) return;
    const list = [...def.attributes];
    [list[i], list[j]] = [list[j], list[i]];
    update({ attributes: list });
  };

  const review = async () => {
    setBusy(true);
    try {
      setPlan(await api.plan(clean(def), isNew ? undefined : uid));
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      if (isNew) {
        const r = await api.createContentType(clean(def));
        setSaved(true);
        toast.success(`${def.displayName} criado`, {
          description: "Já pode criar conteúdo deste modelo.",
        });
        await router.invalidate();
        await navigate({ to: "/content-types/$uid", params: { uid: r.uid } });
      } else {
        await api.updateContentType(
          uid,
          clean(def),
          plan.destructive.length > 0,
        );
        toast.success("Modelo actualizado");
        setPlan(null);
        await router.invalidate();
      }
    } catch (e) {
      if (e instanceof ApiError && e.name === "DestructiveChangeError")
        setPlan(null);
      toast.danger(describe(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.deleteContentType(uid);
      setSaved(true);
      toast.success(`${def.displayName} apagado`);
      await router.invalidate();
      await navigate({ to: "/content-types" });
    } catch (e) {
      toast.danger(describe(e));
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  const editingAttr =
    editing && editing.index !== null ? def.attributes[editing.index] : null;
  const otherNames = def.attributes
    .filter((_, i) => i !== editing?.index)
    .map((a) => a.name);
  const textFields = def.attributes
    .filter((a) => a.type === "string" || a.type === "text")
    .map((a) => a.name);
  const canSave = isNew
    ? def.displayName.trim() !== "" &&
      def.singularName !== "" &&
      def.pluralName !== ""
    : dirty;

  return (
    <Page>
      <PageHeader
        crumbs={[
          { label: "Content-Type Builder", to: "/content-types" },
          { label: isNew ? "Novo modelo" : def.displayName },
        ]}
        title={isNew ? def.displayName || "Novo modelo" : original.displayName}
        badge={
          <>
            <Pill tone="accent">
              {def.kind === "singleType" ? "Single type" : "Collection type"}
            </Pill>
            {dirty && !isNew ? <Pill>Por guardar</Pill> : null}
          </>
        }
        description={
          isNew ? (
            "Defina o nome e os campos. Antes de criar, verá a migração SQL."
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[12.5px]">
              {uid} <CopyButton value={uid} label="Copiar UID" />
            </span>
          )
        }
        actions={
          <>
            {!isNew ? (
              <IconButton
                label="Apagar modelo"
                icon={Trash2}
                variant="ghost"
                onPress={() => setConfirmDelete(true)}
              />
            ) : null}
            <Button
              variant="secondary"
              onPress={() => setEditing({ index: null })}
            >
              <Plus size={15} /> Adicionar campo
            </Button>
            <Button
              onPress={review}
              isPending={busy && !plan}
              isDisabled={!canSave}
            >
              {isNew ? "Rever e criar" : "Guardar"}
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
        <section className="order-2 xl:order-1">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold">
              Campos{" "}
              <span className="ml-1 text-[13px] font-normal text-muted tabular-nums">
                {def.attributes.length}
              </span>
            </h2>
            <span className="text-[12px] text-muted">
              Mais id, documentId, createdAt, updatedAt
              {def.draftAndPublish !== false ? ", publishedAt" : ""}
            </span>
          </div>
          {def.attributes.length === 0 ? (
            <EmptyState
              icon={Blocks}
              title="Sem campos"
              description="Adicione o primeiro campo: texto, números, datas, relações…"
              action={
                <Button onPress={() => setEditing({ index: null })}>
                  <Plus size={15} /> Adicionar campo
                </Button>
              }
            />
          ) : (
            <ul className="overflow-hidden rounded-[14px] bg-surface shadow-surface">
              {def.attributes.map((a, i) => (
                <li
                  key={`${a.name}-${i}`}
                  className={`group flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-surface-secondary/70 ${i > 0 ? "border-t border-separator" : ""}`}
                >
                  <TypeBadge type={a.type} />
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setEditing({ index: i })}
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate font-mono text-[13.5px] font-medium">
                        {a.name || <em className="text-muted">sem nome</em>}
                      </span>
                      {a.required ? <Pill>obrigatório</Pill> : null}
                      {a.unique ? <Pill>único</Pill> : null}
                      {a.private ? <Pill>privado</Pill> : null}
                    </div>
                    <div className="mt-0.5 truncate text-[12.5px] text-muted">
                      {a.type === "relation" ? (
                        <>
                          {RELATION_META[a.relation ?? "manyToOne"].label} →{" "}
                          <span className="text-foreground/80">
                            {models.find((m) => m.uid === a.target)?.definition
                              .displayName ?? a.target}
                          </span>
                          {a.mappedBy ? ` (inverso de ${a.mappedBy})` : ""}
                        </>
                      ) : a.type === "enumeration" ? (
                        `${TYPE_META[a.type].label} · ${(a.enum ?? []).join(", ")}`
                      ) : a.type === "media" ? (
                        [
                          TYPE_META.media.label,
                          a.multiple ? "vários ficheiros" : "um ficheiro",
                          a.allowedTypes &&
                          a.allowedTypes.length < MEDIA_KINDS.length
                            ? a.allowedTypes
                                .map((k) => KIND_META[k].plural.toLowerCase())
                                .join(", ")
                            : "qualquer tipo",
                        ].join(" · ")
                      ) : a.type === "uid" && a.targetField ? (
                        `${TYPE_META[a.type].label} · a partir de ${a.targetField}`
                      ) : (
                        TYPE_META[a.type].label
                      )}
                    </div>
                  </button>
                  <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    <IconButton
                      label="Subir"
                      icon={ArrowUp}
                      onPress={() => move(i, -1)}
                      isDisabled={i === 0}
                    />
                    <IconButton
                      label="Descer"
                      icon={ArrowDown}
                      onPress={() => move(i, 1)}
                      isDisabled={i === def.attributes.length - 1}
                    />
                    <IconButton
                      label="Editar"
                      icon={Pencil}
                      onPress={() => setEditing({ index: i })}
                    />
                    <IconButton
                      label="Remover"
                      icon={Trash2}
                      onPress={() =>
                        update({
                          attributes: def.attributes.filter((_, j) => j !== i),
                        })
                      }
                    />
                  </div>
                </li>
              ))}
              <li className="border-t border-separator">
                <button
                  type="button"
                  onClick={() => setEditing({ index: null })}
                  className="flex w-full items-center gap-2 px-4 py-3 text-[13.5px] text-muted transition-colors hover:bg-surface-secondary/70 hover:text-foreground"
                >
                  <Plus size={15} /> Adicionar outro campo
                </button>
              </li>
            </ul>
          )}
        </section>

        <aside className="order-1 flex flex-col gap-5 xl:order-2">
          <div className="rounded-[14px] bg-surface p-5 shadow-surface">
            <h2 className="mb-4 text-[14px] font-semibold">Configuração</h2>
            <div className="flex flex-col gap-4">
              <TextField
                value={def.displayName}
                onChange={setDisplayName}
                isRequired
              >
                <Label>Nome</Label>
                <Input placeholder="Article" />
              </TextField>
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  value={def.singularName}
                  onChange={(v) => {
                    setAutoNames(false);
                    update({ singularName: v });
                  }}
                  isDisabled={!isNew}
                  isRequired
                >
                  <Label>Singular</Label>
                  <Input
                    placeholder="article"
                    className="font-mono text-[13px]"
                  />
                </TextField>
                <TextField
                  value={def.pluralName}
                  onChange={(v) => {
                    setAutoNames(false);
                    update({ pluralName: v });
                  }}
                  isRequired
                >
                  <Label>Plural</Label>
                  <Input
                    placeholder="articles"
                    className="font-mono text-[13px]"
                  />
                </TextField>
              </div>
              <Description className="-mt-2 font-mono text-[11.5px]">
                /api/
                {(def.kind === "singleType"
                  ? def.singularName
                  : def.pluralName) || "…"}
              </Description>
              <CardChoice
                label="Tipo de modelo"
                value={def.kind}
                onChange={(k) => update({ kind: k })}
                options={[
                  {
                    id: "collectionType",
                    icon: <FileStack size={16} className="text-ember-500" />,
                    title: "Collection",
                    description: "Várias entradas",
                  },
                  {
                    id: "singleType",
                    icon: <FileIcon size={16} className="text-ember-500" />,
                    title: "Single",
                    description: "Uma só entrada",
                  },
                ]}
              />
              <div className="-my-1">
                <SwitchRow
                  label="Draft & Publish"
                  description="Rascunhos separados da versão publicada."
                  isSelected={def.draftAndPublish !== false}
                  onChange={(v) => update({ draftAndPublish: v })}
                />
              </div>
            </div>
          </div>
        </aside>
      </div>

      <FieldDialog
        isOpen={editing !== null}
        initial={editingAttr}
        models={models}
        selfUid={isNew ? undefined : uid}
        otherNames={otherNames}
        textFields={textFields}
        onClose={() => setEditing(null)}
        onSave={(a) => {
          if (editing?.index === null || editing === null)
            update({ attributes: [...def.attributes, a] });
          else
            update({
              attributes: def.attributes.map((x, j) =>
                j === editing.index ? a : x,
              ),
            });
          setEditing(null);
        }}
      />

      <MigrationDialog
        plan={plan}
        isNew={isNew}
        pending={busy}
        onClose={() => setPlan(null)}
        onApply={apply}
      />

      <Modal.Backdrop isOpen={confirmDelete} onOpenChange={setConfirmDelete}>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-[440px]">
            <Modal.Header>
              <Modal.Icon className="bg-danger/10 text-danger">
                <Trash2 size={18} />
              </Modal.Icon>
              <Modal.Heading>Apagar {original.displayName}?</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="text-sm text-muted">
                A tabela e{" "}
                <strong className="text-foreground">todo o conteúdo</strong>{" "}
                deste modelo são apagados. Esta acção não pode ser desfeita.
              </p>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="tertiary" slot="close">
                Cancelar
              </Button>
              <Button variant="danger" onPress={remove} isPending={busy}>
                Apagar modelo
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Page>
  );
}
