import { useMemo, useState } from "react";
import {
  Link,
  createFileRoute,
  notFound,
  redirect,
  useBlocker,
  useRouter,
} from "@tanstack/react-router";
import {
  Button,
  Checkbox,
  Description,
  FieldError,
  Input,
  Label,
  TextArea,
  TextField,
  Tooltip,
  toast,
} from "@heroui/react";
import { Blocks, Globe, Image as ImageIcon, Info } from "lucide-react";
import { Page } from "../../../../components/AppShell";
import {
  EmptyState,
  PageHeader,
  Pill,
  Section,
} from "../../../../components/ui";
import { api } from "../../../../lib/api";
import { describe, fieldErrors } from "../../../../lib/errors";
import { isSuperAdmin } from "../../../../lib/session";
import {
  API_COLLECTION_ACTIONS,
  API_SINGLE_ACTIONS,
  UPLOAD_API_ACTIONS,
  UPLOAD_SUBJECT,
  type ApiAction,
  type ContentType,
} from "../../../../lib/types";

export const Route = createFileRoute("/_app/settings/api-roles/$id")({
  beforeLoad: ({ context }) => {
    if (!isSuperAdmin(context.me)) throw redirect({ to: "/settings" });
  },
  loader: async ({ params }) => {
    const id = Number(params.id);
    if (!Number.isInteger(id) || id < 1) throw notFound();
    const [role, types] = await Promise.all([
      api.endUserRole(id),
      api.contentTypes(),
    ]);
    return {
      role,
      types: [...types].sort((a, b) =>
        a.definition.displayName.localeCompare(b.definition.displayName, "pt"),
      ),
    };
  },
  component: EditorRoute,
});

const LABEL: Record<ApiAction, string> = {
  find: "Listar",
  findOne: "Ver um",
  create: "Criar",
  update: "Alterar",
  delete: "Apagar",
};

function actionsOf(ct: ContentType): readonly ApiAction[] {
  return ct.definition.kind === "singleType"
    ? API_SINGLE_ACTIONS
    : API_COLLECTION_ACTIONS;
}

// "GET /api/articles/:documentId"
function endpoint(ct: ContentType, action: ApiAction) {
  const d = ct.definition;
  if (d.kind === "singleType") {
    const path = `/api/${d.singularName}`;
    return {
      find: `GET ${path}`,
      update: `PUT ${path}`,
      delete: `DELETE ${path}`,
    }[action as "find" | "update" | "delete"];
  }
  const path = `/api/${d.pluralName}`;
  return {
    find: `GET ${path}`,
    findOne: `GET ${path}/:documentId`,
    create: `POST ${path}`,
    update: `PUT ${path}/:documentId`,
    delete: `DELETE ${path}/:documentId`,
  }[action];
}

const key = (ct: ContentType, action: ApiAction) => `${ct.uid}.${action}`;

// Media Library: "plugin::upload.<acção>"
type UploadAction = (typeof UPLOAD_API_ACTIONS)[number];
const UPLOAD_META: Record<UploadAction, { label: string; endpoint: string }> = {
  find: { label: "Listar", endpoint: "GET /api/upload/files" },
  findOne: { label: "Ver um", endpoint: "GET /api/upload/files/:id" },
  create: { label: "Carregar", endpoint: "POST /api/upload" },
  delete: { label: "Apagar", endpoint: "DELETE /api/upload/files/:id" },
};
const uploadKey = (a: UploadAction) => `${UPLOAD_SUBJECT}.${a}`;

function EditorRoute() {
  const { id } = Route.useParams();
  // estado novo sempre que se muda de papel
  return <Editor key={id} />;
}

// caixa de selecção com estado parcial (linha/coluna)
function Tick({
  label,
  selected,
  partial,
  onChange,
}: {
  label: string;
  selected: boolean;
  partial?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Checkbox
      aria-label={label}
      isSelected={selected}
      isIndeterminate={!selected && partial}
      onChange={onChange}
    >
      {/* o CheckboxButton (Content) é que tem o input e recebe o clique */}
      <Checkbox.Content aria-label={label}>
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
      </Checkbox.Content>
    </Checkbox>
  );
}

function Editor() {
  const { role, types } = Route.useLoaderData();
  const router = useRouter();
  const [base, setBase] = useState(() => ({
    name: role.name,
    description: role.description,
    permissions: [...(role.permissions ?? [])].sort(),
  }));
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description);
  const [perms, setPerms] = useState<Set<string>>(
    () => new Set(role.permissions ?? []),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const sorted = useMemo(() => [...perms].sort(), [perms]);
  const dirty =
    name !== base.name ||
    description !== base.description ||
    sorted.join("|") !== base.permissions.join("|");
  const isPublic = role.type === "public";
  const builtIn = role.type === "public" || role.type === "authenticated";

  useBlocker({
    shouldBlockFn: () =>
      dirty &&
      !window.confirm(
        "Há alterações por guardar neste papel. Sair mesmo assim?",
      ),
    enableBeforeUnload: () => dirty,
  });

  const toggle = (keys: string[], on: boolean) =>
    setPerms((s) => {
      const next = new Set(s);
      for (const k of keys) on ? next.add(k) : next.delete(k);
      return next;
    });

  const allKeys = types.flatMap((ct) => actionsOf(ct).map((a) => key(ct, a)));
  const column = (a: ApiAction) =>
    types.filter((ct) => actionsOf(ct).includes(a)).map((ct) => key(ct, a));
  const state = (keys: string[]) => {
    const n = keys.filter((k) => perms.has(k)).length;
    return { all: keys.length > 0 && n === keys.length, some: n > 0 };
  };

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setPending(true);
    setErrors({});
    try {
      const r = await api.updateEndUserRole(role.id, {
        name: name.trim(),
        description: description.trim(),
        permissions: sorted,
      });
      setBase({
        name: r.name,
        description: r.description,
        permissions: [...(r.permissions ?? [])].sort(),
      });
      setName(r.name);
      setDescription(r.description);
      setPerms(new Set(r.permissions ?? []));
      toast.success(`Papel ${r.name} guardado`, {
        description: "As permissões valem já para os pedidos seguintes.",
      });
      await router.invalidate();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.danger(describe(err));
    } finally {
      setPending(false);
    }
  };

  const reset = () => {
    setName(base.name);
    setDescription(base.description);
    setPerms(new Set(base.permissions));
    setErrors({});
  };

  const count = perms.size;
  const total = state(allKeys);

  return (
    <Page>
      <PageHeader
        crumbs={[
          { label: "Papéis da API", to: "/settings/api-roles" },
          { label: role.name },
        ]}
        title={role.name}
        badge={builtIn ? <Pill>de origem</Pill> : null}
        description={
          isPublic
            ? "Aplica-se a todos os pedidos sem token."
            : role.type === "authenticated"
              ? "O papel de quem se regista. Não herda as permissões de Public."
              : role.description || "Papel personalizado."
        }
        actions={
          <>
            <Button
              variant="tertiary"
              onPress={reset}
              isDisabled={!dirty || pending}
            >
              Repor
            </Button>
            <Button
              type="submit"
              form="api-role-editor"
              isPending={pending}
              isDisabled={!dirty}
            >
              Guardar alterações
            </Button>
          </>
        }
      />

      <form
        id="api-role-editor"
        noValidate
        onSubmit={save}
        className="flex flex-col gap-6"
      >
        {isPublic ? (
          <div className="flex items-start gap-3 rounded-xl bg-amber-500/10 px-4 py-3 text-[13px] text-amber-900 dark:text-amber-200">
            <Globe size={16} className="mt-0.5 shrink-0" />
            <p>
              <span className="font-medium">Qualquer pessoa, sem sessão.</span>{" "}
              O que marcar aqui fica aberto na internet: normalmente só Listar e
              Ver um, e só em conteúdo que é mesmo público.
            </p>
          </div>
        ) : null}

        <Section title="Detalhes">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <TextField
              value={name}
              onChange={setName}
              isRequired
              isInvalid={!!errors.name}
            >
              <Label>Nome</Label>
              <Input maxLength={60} />
              {errors.name ? (
                <FieldError>{errors.name}</FieldError>
              ) : (
                <Description>Tipo interno: {role.type}</Description>
              )}
            </TextField>
            <TextField
              value={description}
              onChange={setDescription}
              isInvalid={!!errors.description}
            >
              <Label>Descrição</Label>
              <TextArea rows={2} maxLength={200} />
              {errors.description ? (
                <FieldError>{errors.description}</FieldError>
              ) : null}
            </TextField>
          </div>
        </Section>

        <Section
          title="Permissões"
          description="O que este papel pode fazer em cada modelo, pela API REST."
          aside={
            <span className="shrink-0 pt-0.5 text-[12.5px] text-muted tabular-nums">
              {count === 1 ? "1 acção" : `${count} acções`}
            </span>
          }
        >
          {types.length === 0 ? (
            <EmptyState
              icon={Blocks}
              title="Ainda não há modelos"
              description="Crie um modelo no Content-Type Builder; depois escolha aqui quem o pode usar."
              action={
                <Link to="/content-types">
                  <Button variant="secondary">Abrir o Builder</Button>
                </Link>
              }
            />
          ) : (
            <div className="-mx-5 -my-5 overflow-x-auto">
              <div className="min-w-[680px]">
                <div className="grid grid-cols-[minmax(200px,1fr)_repeat(5,76px)_64px] items-center gap-2 border-b border-separator px-5 py-2.5 text-[12px] font-medium text-muted">
                  <span className="flex items-center gap-3">
                    <Tick
                      label="Todas as permissões"
                      selected={total.all}
                      partial={total.some}
                      onChange={(v) => toggle(allKeys, v)}
                    />
                    Modelo
                  </span>
                  {API_COLLECTION_ACTIONS.map((a) => {
                    const st = state(column(a));
                    return (
                      <span
                        key={a}
                        className="flex flex-col items-center gap-1.5"
                      >
                        <span>{LABEL[a]}</span>
                        <Tick
                          label={`${LABEL[a]} em todos os modelos`}
                          selected={st.all}
                          partial={st.some}
                          onChange={(v) => toggle(column(a), v)}
                        />
                      </span>
                    );
                  })}
                  <span className="text-center">Todas</span>
                </div>
                {types.map((ct, i) => {
                  const own = actionsOf(ct);
                  const keys = own.map((a) => key(ct, a));
                  const st = state(keys);
                  const single = ct.definition.kind === "singleType";
                  return (
                    <div
                      key={ct.uid}
                      className={`grid grid-cols-[minmax(200px,1fr)_repeat(5,76px)_64px] items-center gap-2 px-5 py-3 transition-colors hover:bg-surface-secondary/50 ${i > 0 ? "border-t border-separator" : ""}`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[13.5px] font-medium">
                            {ct.definition.displayName}
                          </span>
                          {single ? <Pill>single</Pill> : null}
                        </div>
                        <code className="block truncate font-mono text-[11.5px] text-muted">
                          /api/
                          {single
                            ? ct.definition.singularName
                            : ct.definition.pluralName}
                        </code>
                      </div>
                      {API_COLLECTION_ACTIONS.map((a) =>
                        own.includes(a) ? (
                          <span key={a} className="flex justify-center">
                            <Tooltip delay={300} closeDelay={0}>
                              <Tooltip.Trigger>
                                <span className="inline-flex">
                                  <Tick
                                    label={`${LABEL[a]} ${ct.definition.displayName}`}
                                    selected={perms.has(key(ct, a))}
                                    onChange={(v) => toggle([key(ct, a)], v)}
                                  />
                                </span>
                              </Tooltip.Trigger>
                              <Tooltip.Content>
                                <code className="font-mono text-[11.5px]">
                                  {endpoint(ct, a)}
                                </code>
                              </Tooltip.Content>
                            </Tooltip>
                          </span>
                        ) : (
                          <span
                            key={a}
                            className="text-center text-muted/50"
                            aria-label="Não se aplica"
                          >
                            —
                          </span>
                        ),
                      )}
                      <span className="flex justify-center">
                        <Tick
                          label={`Todas em ${ct.definition.displayName}`}
                          selected={st.all}
                          partial={st.some}
                          onChange={(v) => toggle(keys, v)}
                        />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Section>

        <Section
          title="Media Library"
          description="Ficheiros carregados, pela API REST. Os campos media de um modelo populam-se com as permissões do modelo; estas são para os endpoints /api/upload."
        >
          <div className="-mx-5 -my-5 overflow-x-auto">
            <div className="min-w-[560px]">
              <div className="grid grid-cols-[minmax(200px,1fr)_repeat(4,76px)] items-center gap-2 border-b border-separator px-5 py-2.5 text-[12px] font-medium text-muted">
                <span>Recurso</span>
                {UPLOAD_API_ACTIONS.map((a) => (
                  <span key={a} className="text-center">
                    {UPLOAD_META[a].label}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-[minmax(200px,1fr)_repeat(4,76px)] items-center gap-2 px-5 py-3 transition-colors hover:bg-surface-secondary/50">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-pink-500/10 text-pink-600 dark:text-pink-400">
                    <ImageIcon size={15} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-medium">
                      Ficheiros
                    </div>
                    <code className="block truncate font-mono text-[11.5px] text-muted">
                      /api/upload
                    </code>
                  </div>
                </div>
                {UPLOAD_API_ACTIONS.map((a) => (
                  <span key={a} className="flex justify-center">
                    <Tooltip delay={300} closeDelay={0}>
                      <Tooltip.Trigger>
                        <span className="inline-flex">
                          <Tick
                            label={`${UPLOAD_META[a].label} ficheiros`}
                            selected={perms.has(uploadKey(a))}
                            onChange={(v) => toggle([uploadKey(a)], v)}
                          />
                        </span>
                      </Tooltip.Trigger>
                      <Tooltip.Content>
                        <code className="font-mono text-[11.5px]">
                          {UPLOAD_META[a].endpoint}
                        </code>
                      </Tooltip.Content>
                    </Tooltip>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {isPublic &&
        (perms.has(uploadKey("create")) || perms.has(uploadKey("delete"))) ? (
          <div className="-mt-3 flex items-start gap-3 rounded-xl bg-danger/10 px-4 py-3 text-[13px] text-danger">
            <Globe size={16} className="mt-0.5 shrink-0" />
            <p>
              Com Carregar ou Apagar no papel Public, qualquer pessoa na
              internet pode encher ou esvaziar a Media Library.
            </p>
          </div>
        ) : null}

        <p className="flex items-start gap-2 text-[12.5px] text-muted">
          <Info size={14} className="mt-0.5 shrink-0" />
          Num single type não há Ver um nem Criar: Alterar cria o documento se
          ainda não existir. Para incluir relações com populate, o papel tem de
          poder Listar o modelo relacionado; senão a relação mostra só o id.
        </p>
      </form>
    </Page>
  );
}
