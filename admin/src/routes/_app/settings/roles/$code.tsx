import { Fragment, useMemo, useState } from "react";
import {
  createFileRoute,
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
import {
  ChevronDown,
  Image as ImageIcon,
  Infinity as AllIcon,
  Lock,
  Shapes,
  ShieldCheck,
} from "lucide-react";
import { Page } from "../../../../components/AppShell";
import { SwitchRow } from "../../../../components/fields";
import { PageHeader, Section } from "../../../../components/ui";
import { api } from "../../../../lib/api";
import { TypeBadge } from "../../../../lib/attributes";
import { describe, fieldErrors } from "../../../../lib/errors";
import { isSuperAdmin } from "../../../../lib/session";
import {
  ADMIN_ACTIONS,
  UPLOAD_ADMIN_ACTIONS,
  UPLOAD_SUBJECT,
  type AdminAction,
  type AdminRole,
  type ContentType,
  type Permission,
} from "../../../../lib/types";

export const Route = createFileRoute("/_app/settings/roles/$code")({
  beforeLoad: ({ context }) => {
    if (!isSuperAdmin(context.me)) throw redirect({ to: "/settings" });
  },
  loader: async ({ params }) => {
    const [role, types] = await Promise.all([
      api.role(params.code),
      api.contentTypes(),
    ]);
    return {
      role,
      types: [...types].sort((a, b) =>
        a.definition.displayName.localeCompare(b.definition.displayName),
      ),
    };
  },
  component: RoleRoute,
});

const ALL = "*";
const SUPER = "super-admin";

const ACTION_LABEL: Record<AdminAction, string> = {
  read: "Ler",
  create: "Criar",
  update: "Editar",
  delete: "Apagar",
  publish: "Publicar",
};
const ACTION_HINT: Record<AdminAction, string> = {
  read: "Ver a lista e os documentos",
  create: "Criar documentos novos",
  update: "Alterar documentos e descartar rascunhos",
  delete: "Apagar documentos",
  publish: "Publicar e despublicar",
};
// Media Library: acções próprias (sem publicar nem campos); «só os seus» vale para editar e apagar
const UPLOAD_LABEL: Record<
  (typeof UPLOAD_ADMIN_ACTIONS)[number],
  { label: string; hint: string }
> = {
  read: {
    label: "Ver",
    hint: "Ver ficheiros e pastas, e escolhê-los nos campos media",
  },
  create: { label: "Carregar", hint: "Carregar ficheiros e criar pastas" },
  update: {
    label: "Editar",
    hint: "Renomear, mover e alterar texto alternativo e legenda",
  },
  delete: { label: "Apagar", hint: "Apagar ficheiros e pastas" },
};
const UPLOAD_OWN: AdminAction[] = ["update", "delete"];

// acções em que se escolhem campos
const FIELD_ACTIONS: AdminAction[] = ["read", "create", "update"];

// estado do editor: permissões por "acção|subject" e "só os próprios" por subject
type Grants = Record<string, { fields: string[] | null }>;
interface Draft {
  name: string;
  description: string;
  grants: Grants;
  own: Record<string, boolean>;
}

const key = (action: AdminAction, subject: string) => `${action}|${subject}`;

function toDraft(role: AdminRole): Draft {
  const grants: Grants = {};
  const own: Record<string, boolean> = {};
  for (const p of role.permissions ?? []) {
    grants[key(p.action, p.subject)] = { fields: p.fields };
    if (p.ownOnly) own[p.subject] = true;
  }
  return { name: role.name, description: role.description, grants, own };
}

// lista para a API, por uma ordem estável (para comparar e guardar)
function toPermissions(d: Draft, known: Set<string>): Permission[] {
  const out: Permission[] = [];
  for (const [k, g] of Object.entries(d.grants)) {
    const [action, subject] = k.split("|") as [AdminAction, string];
    if (subject === UPLOAD_SUBJECT) {
      out.push({
        action,
        subject,
        fields: null,
        ownOnly: UPLOAD_OWN.includes(action) && !!d.own[subject],
      });
      continue;
    }
    if (subject !== ALL && !known.has(subject)) continue;
    out.push({
      action,
      subject,
      fields: g.fields ? [...g.fields].sort() : null,
      ownOnly: action !== "create" && !!d.own[subject],
    });
  }
  return out.sort((a, b) =>
    (a.subject + a.action).localeCompare(b.subject + b.action),
  );
}

function RoleRoute() {
  const { role, types } = Route.useLoaderData();
  // estado novo depois de cada gravação (o loader devolve o papel actualizado)
  return role.code === SUPER ? (
    <SuperAdminRole role={role} />
  ) : (
    <RoleEditor key={role.updatedAt} role={role} types={types} />
  );
}

function SuperAdminRole({ role }: { role: AdminRole }) {
  return (
    <Page>
      <PageHeader
        crumbs={[
          { label: "Papéis", to: "/settings/roles" },
          { label: role.name },
        ]}
        title={role.name}
        badge={
          <span className="inline-flex items-center gap-1 rounded-md bg-ember-500/10 px-1.5 py-0.5 text-[11.5px] font-medium text-ember-700 dark:text-ember-300">
            <Lock size={12} /> Acesso total
          </span>
        }
        description={role.description}
      />
      <div className="relative overflow-hidden rounded-[14px] bg-surface p-8 shadow-surface">
        <div className="absolute -top-20 -right-16 size-64 rounded-full bg-[var(--app-glow)] blur-3xl" />
        <div className="relative max-w-xl">
          <span className="mb-4 flex size-11 items-center justify-center rounded-2xl bg-ember-500/12 text-ember-600 dark:text-ember-300">
            <ShieldCheck size={20} />
          </span>
          <h2 className="text-[16px] font-semibold">
            Este papel não se configura
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            O Super Admin tem sempre todas as permissões, incluindo as de
            modelos que ainda não existem. É também o único que usa o
            Content-Type Builder e gere administradores, papéis e definições.
          </p>
          <ul className="mt-5 grid grid-cols-2 gap-2 text-[13px]">
            {[
              "Todos os conteúdos, todos os campos",
              "Publicar e despublicar",
              "Content-Type Builder",
              "Administradores e papéis",
              "Utilizadores e papéis da API",
              "Definições do projecto",
            ].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-ember-500" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Page>
  );
}

function Box({
  checked,
  indeterminate,
  disabled,
  locked,
  label,
  onChange,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  locked?: string;
  label: string;
  onChange?: (v: boolean) => void;
}) {
  const box = (
    <Checkbox
      isSelected={checked}
      isIndeterminate={indeterminate}
      isDisabled={disabled || !!locked}
      onChange={onChange}
      aria-label={label}
    >
      <Checkbox.Content>
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
      </Checkbox.Content>
    </Checkbox>
  );
  if (!locked) return box;
  return (
    <Tooltip delay={250} closeDelay={0}>
      <Tooltip.Trigger>
        <span className="inline-flex cursor-help opacity-70">{box}</span>
      </Tooltip.Trigger>
      <Tooltip.Content>{locked}</Tooltip.Content>
    </Tooltip>
  );
}

const GRID =
  "grid grid-cols-[minmax(0,1fr)_repeat(5,72px)_40px] items-center gap-2";

function RoleEditor({
  role,
  types,
}: {
  role: AdminRole;
  types: ContentType[];
}) {
  const router = useRouter();
  const known = useMemo(() => new Set(types.map((t) => t.uid)), [types]);
  const initial = useMemo(() => toDraft(role), [role]);
  const [d, setD] = useState<Draft>(initial);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const snapshot = (x: Draft) =>
    JSON.stringify([
      x.name.trim(),
      x.description.trim(),
      toPermissions(x, known),
    ]);
  const dirty = snapshot(d) !== snapshot(initial);

  useBlocker({
    shouldBlockFn: () =>
      dirty &&
      !saved &&
      !window.confirm(
        "Há alterações por guardar neste papel. Sair mesmo assim?",
      ),
    enableBeforeUnload: () => dirty && !saved,
  });

  const has = (action: AdminAction, subject: string) =>
    key(action, subject) in d.grants;
  const inherited = (action: AdminAction, subject: string) =>
    subject !== ALL && !has(action, subject) && has(action, ALL);
  const applies = (action: AdminAction, t: ContentType | null) =>
    action !== "publish" ||
    t === null ||
    t.definition.draftAndPublish !== false;

  const setGrant = (action: AdminAction, subject: string, on: boolean) =>
    setD((x) => {
      const grants = { ...x.grants };
      if (on)
        grants[key(action, subject)] = grants[key(action, subject)] ?? {
          fields: null,
        };
      else delete grants[key(action, subject)];
      return { ...x, grants };
    });

  const setField = (
    action: AdminAction,
    t: ContentType,
    field: string,
    on: boolean,
  ) =>
    setD((x) => {
      const k = key(action, t.uid);
      const g = x.grants[k];
      if (!g) return x;
      const all = t.definition.attributes.map((a) => a.name);
      const current = new Set(g.fields ?? all);
      if (on) current.add(field);
      else current.delete(field);
      const fields = all.every((n) => current.has(n))
        ? null
        : all.filter((n) => current.has(n));
      return { ...x, grants: { ...x.grants, [k]: { fields } } };
    });

  // cabeçalho da coluna: marca ou desmarca a acção em todos os modelos onde se aplica
  const toggleColumn = (action: AdminAction) => {
    const targets = types.filter(
      (t) => applies(action, t) && !inherited(action, t.uid),
    );
    const allOn =
      targets.length > 0 && targets.every((t) => has(action, t.uid));
    setD((x) => {
      const grants = { ...x.grants };
      for (const t of targets) {
        if (allOn) delete grants[key(action, t.uid)];
        else
          grants[key(action, t.uid)] = grants[key(action, t.uid)] ?? {
            fields: null,
          };
      }
      return { ...x, grants };
    });
  };

  const save = async () => {
    setSaving(true);
    setErrors({});
    try {
      await api.updateRole(role.code, {
        name: d.name,
        description: d.description,
        permissions: toPermissions(d, known),
      });
      setSaved(true);
      toast.success("Papel guardado", {
        description:
          "As permissões valem já para os administradores com este papel.",
      });
      await router.invalidate();
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.danger(describe(e));
    } finally {
      setSaving(false);
    }
  };

  const grantedCount = toPermissions(d, known).length;

  const ownSwitch = (subject: string, specific: boolean) => (
    <SwitchRow
      label="Só documentos criados pelo próprio"
      description={
        specific
          ? "Ler, editar, apagar e publicar ficam limitados aos documentos que o administrador criou. Criar não muda."
          : subject === ALL
            ? "Dê primeiro alguma permissão em «Todos os modelos»."
            : "Este modelo segue «Todos os modelos». Marque aqui uma acção para a configurar à parte."
      }
      isSelected={!!d.own[subject]}
      isDisabled={!specific}
      onChange={(v) => setD((x) => ({ ...x, own: { ...x.own, [subject]: v } }))}
    />
  );

  const row = (t: ContentType | null) => {
    const subject = t ? t.uid : ALL;
    const isOpen = !!open[subject];
    const specific = ADMIN_ACTIONS.some(
      (a) => a !== "create" && has(a, subject),
    );
    const ownBadge = d.own[subject] && specific;
    const restricted =
      t !== null &&
      FIELD_ACTIONS.some((a) => d.grants[key(a, subject)]?.fields);
    return (
      <Fragment key={subject}>
        <div
          className={`${GRID} border-t border-separator px-5 py-3 ${isOpen ? "bg-surface-secondary/50" : ""}`}
        >
          <button
            type="button"
            className="flex min-w-0 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-focus/50"
            onClick={() => setOpen((o) => ({ ...o, [subject]: !o[subject] }))}
          >
            <span
              className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${t ? "bg-default text-foreground/70" : "bg-ember-500/12 text-ember-600 dark:text-ember-300"}`}
            >
              {t ? <Shapes size={15} /> : <AllIcon size={16} />}
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-2">
                <span className="truncate text-[13.5px] font-medium">
                  {t ? t.definition.displayName : "Todos os modelos"}
                </span>
                {ownBadge ? (
                  <span className="rounded bg-violet-500/12 px-1.5 text-[10.5px] font-medium text-violet-700 dark:text-violet-300">
                    só os seus
                  </span>
                ) : null}
                {restricted ? (
                  <span className="rounded bg-sky-500/12 px-1.5 text-[10.5px] font-medium text-sky-700 dark:text-sky-300">
                    campos limitados
                  </span>
                ) : null}
              </span>
              <span
                className={`block truncate text-[11.5px] text-muted ${t ? "font-mono" : ""}`}
              >
                {t ? t.uid : "Incluindo os que forem criados depois"}
              </span>
            </span>
          </button>
          {ADMIN_ACTIONS.map((a) => (
            <div key={a} className="flex justify-center">
              {!applies(a, t) ? (
                <Tooltip delay={250} closeDelay={0}>
                  <Tooltip.Trigger>
                    <span className="cursor-help text-[12px] text-muted/60">
                      —
                    </span>
                  </Tooltip.Trigger>
                  <Tooltip.Content>
                    Este modelo não usa rascunhos: publica ao guardar
                  </Tooltip.Content>
                </Tooltip>
              ) : (
                <Box
                  label={`${ACTION_LABEL[a]} ${t ? t.definition.displayName : "todos os modelos"}`}
                  checked={has(a, subject) || inherited(a, subject)}
                  indeterminate={
                    t !== null &&
                    FIELD_ACTIONS.includes(a) &&
                    !!d.grants[key(a, subject)]?.fields
                  }
                  locked={
                    inherited(a, subject)
                      ? "Dado por «Todos os modelos»"
                      : undefined
                  }
                  onChange={(v) => setGrant(a, subject, v)}
                />
              )}
            </div>
          ))}
          <button
            type="button"
            aria-label={isOpen ? "Fechar detalhes" : "Ver campos e condições"}
            aria-expanded={isOpen}
            className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors outline-none hover:bg-default hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus/50"
            onClick={() => setOpen((o) => ({ ...o, [subject]: !o[subject] }))}
          >
            <ChevronDown
              size={16}
              className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
            />
          </button>
        </div>
        {isOpen ? (
          <div className="border-t border-separator bg-surface-secondary/50 px-5 pt-1 pb-5 pl-[64px]">
            <div className="max-w-[620px]">{ownSwitch(subject, specific)}</div>
            {t ? (
              <FieldGrid
                t={t}
                d={d}
                inherited={inherited}
                setField={setField}
              />
            ) : null}
          </div>
        ) : null}
      </Fragment>
    );
  };

  return (
    <Page wide>
      <PageHeader
        crumbs={[
          { label: "Papéis", to: "/settings/roles" },
          { label: role.name },
        ]}
        title={role.name}
        badge={
          <span className="font-mono text-[12px] text-muted">{role.code}</span>
        }
        description={`${role.userCount === 0 ? "Nenhum administrador tem" : role.userCount === 1 ? "1 administrador tem" : `${role.userCount} administradores têm`} este papel · ${grantedCount} ${grantedCount === 1 ? "permissão" : "permissões"}`}
        actions={
          <>
            {dirty ? (
              <Button
                variant="tertiary"
                onPress={() => setD(initial)}
                isDisabled={saving}
              >
                Descartar
              </Button>
            ) : null}
            <Button onPress={save} isPending={saving} isDisabled={!dirty}>
              Guardar alterações
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-6">
        <Section
          title="Identificação"
          description="O nome aparece ao escolher o papel de um administrador."
        >
          <form
            noValidate
            className="grid gap-4 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]"
            onSubmit={(e) => {
              e.preventDefault();
              if (dirty) void save();
            }}
          >
            <TextField
              value={d.name}
              onChange={(v) => {
                setD((x) => ({ ...x, name: v }));
                setErrors((x) => ({ ...x, name: "" }));
              }}
              isRequired
              isInvalid={!!errors.name}
            >
              <Label>Nome</Label>
              <Input />
              {errors.name ? <FieldError>{errors.name}</FieldError> : null}
            </TextField>
            <TextField
              value={d.description}
              onChange={(v) => setD((x) => ({ ...x, description: v }))}
              isInvalid={!!errors.description}
            >
              <Label>Descrição</Label>
              <TextArea rows={1} className="min-h-10" />
              {errors.description ? (
                <FieldError>{errors.description}</FieldError>
              ) : (
                <Description>Opcional.</Description>
              )}
            </TextField>
            <button type="submit" hidden />
          </form>
        </Section>

        <section className="overflow-hidden rounded-[14px] bg-surface shadow-surface">
          <div className="flex items-start justify-between gap-4 px-5 py-4">
            <div>
              <h2 className="text-[14px] font-semibold">Content Manager</h2>
              <p className="mt-0.5 max-w-2xl text-[13px] text-muted">
                Marque o que este papel pode fazer em cada modelo. Uma permissão
                num modelo sobrepõe-se a «Todos os modelos». Abra uma linha para
                escolher campos ou limitar aos documentos do próprio.
              </p>
            </div>
          </div>
          <div
            className={`${GRID} border-t border-separator bg-surface-secondary/40 px-5 py-2 text-[12px] font-medium text-muted`}
          >
            <span>Modelo</span>
            {ADMIN_ACTIONS.map((a) => (
              <Tooltip key={a} delay={300} closeDelay={0}>
                <Tooltip.Trigger>
                  <button
                    type="button"
                    className="mx-auto rounded-md px-1.5 py-0.5 transition-colors outline-none hover:bg-default hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus/50"
                    onClick={() => toggleColumn(a)}
                  >
                    {ACTION_LABEL[a]}
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Content>
                  {ACTION_HINT[a]}. Clique para marcar ou desmarcar em todos os
                  modelos.
                </Tooltip.Content>
              </Tooltip>
            ))}
            <span />
          </div>
          {row(null)}
          {types.length === 0 ? (
            <div className="border-t border-separator px-5 py-8 text-center text-[13px] text-muted">
              Ainda não há modelos. As permissões em «Todos os modelos» valem
              também para os que forem criados.
            </div>
          ) : (
            types.map((t) => row(t))
          )}
        </section>

        <MediaPermissions
          has={(a) => has(a, UPLOAD_SUBJECT)}
          own={!!d.own[UPLOAD_SUBJECT]}
          onGrant={(a, v) => setGrant(a, UPLOAD_SUBJECT, v)}
          onOwn={(v) =>
            setD((x) => ({ ...x, own: { ...x.own, [UPLOAD_SUBJECT]: v } }))
          }
        />
      </div>
    </Page>
  );
}

function FieldGrid({
  t,
  d,
  inherited,
  setField,
}: {
  t: ContentType;
  d: Draft;
  inherited: (a: AdminAction, s: string) => boolean;
  setField: (
    a: AdminAction,
    t: ContentType,
    field: string,
    on: boolean,
  ) => void;
}) {
  const attrs = t.definition.attributes;
  const anySpecific = FIELD_ACTIONS.some((a) => d.grants[key(a, t.uid)]);
  return (
    <div className="mt-2 max-w-[620px]">
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h3 className="text-[13px] font-medium">Campos</h3>
        <span className="text-[12px] text-muted">
          {anySpecific
            ? "Desmarque os campos que este papel não deve ver ou alterar."
            : "Marque Ler, Criar ou Editar neste modelo para escolher campos."}
        </span>
      </div>
      {attrs.length === 0 ? (
        <p className="text-[12.5px] text-muted">
          Este modelo ainda não tem campos.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl bg-surface shadow-field">
          <div className="grid grid-cols-[minmax(0,1fr)_repeat(3,64px)] items-center gap-2 border-b border-separator px-4 py-2 text-[11.5px] font-medium text-muted">
            <span>Campo</span>
            {FIELD_ACTIONS.map((a) => (
              <span key={a} className="text-center">
                {ACTION_LABEL[a]}
              </span>
            ))}
          </div>
          {attrs.map((attr, i) => (
            <div
              key={attr.name}
              className={`grid grid-cols-[minmax(0,1fr)_repeat(3,64px)] items-center gap-2 px-4 py-2 ${i > 0 ? "border-t border-separator" : ""}`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <TypeBadge type={attr.type} size="sm" />
                <span className="truncate font-mono text-[12.5px]">
                  {attr.name}
                </span>
              </span>
              {FIELD_ACTIONS.map((a) => {
                const g = d.grants[key(a, t.uid)];
                const via = inherited(a, t.uid);
                return (
                  <div key={a} className="flex justify-center">
                    <Box
                      label={`${ACTION_LABEL[a]} ${attr.name}`}
                      checked={
                        via ||
                        (!!g &&
                          (g.fields === null || g.fields.includes(attr.name)))
                      }
                      disabled={!g && !via}
                      locked={
                        via
                          ? "Dado por «Todos os modelos»: todos os campos"
                          : undefined
                      }
                      onChange={(v) => setField(a, t, attr.name, v)}
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MediaPermissions({
  has,
  own,
  onGrant,
  onOwn,
}: {
  has: (a: AdminAction) => boolean;
  own: boolean;
  onGrant: (a: AdminAction, v: boolean) => void;
  onOwn: (v: boolean) => void;
}) {
  const ownApplies = UPLOAD_OWN.some((a) => has(a));
  const grid =
    "grid grid-cols-[minmax(0,1fr)_repeat(4,72px)] items-center gap-2";
  return (
    <section className="overflow-hidden rounded-[14px] bg-surface shadow-surface">
      <div className="px-5 py-4">
        <h2 className="text-[14px] font-semibold">Media Library</h2>
        <p className="mt-0.5 max-w-2xl text-[13px] text-muted">
          Ficheiros e pastas têm permissões próprias: «Todos os modelos» não as
          inclui. Sem «Ver», os campos media mostram os ficheiros já escolhidos
          mas não deixam escolher outros.
        </p>
      </div>
      <div
        className={`${grid} border-t border-separator bg-surface-secondary/40 px-5 py-2 text-[12px] font-medium text-muted`}
      >
        <span>Recurso</span>
        {UPLOAD_ADMIN_ACTIONS.map((a) => (
          <Tooltip key={a} delay={300} closeDelay={0}>
            <Tooltip.Trigger>
              <span className="mx-auto cursor-help rounded-md px-1.5 py-0.5">
                {UPLOAD_LABEL[a].label}
              </span>
            </Tooltip.Trigger>
            <Tooltip.Content>{UPLOAD_LABEL[a].hint}</Tooltip.Content>
          </Tooltip>
        ))}
      </div>
      <div className={`${grid} border-t border-separator px-5 py-3`}>
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-pink-500/10 text-pink-600 dark:text-pink-400">
            <ImageIcon size={15} />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="truncate text-[13.5px] font-medium">
                Ficheiros e pastas
              </span>
              {own && ownApplies ? (
                <span className="rounded bg-violet-500/12 px-1.5 text-[10.5px] font-medium text-violet-700 dark:text-violet-300">
                  só os seus
                </span>
              ) : null}
            </span>
            <span className="block truncate font-mono text-[11.5px] text-muted">
              {UPLOAD_SUBJECT}
            </span>
          </span>
        </span>
        {UPLOAD_ADMIN_ACTIONS.map((a) => (
          <div key={a} className="flex justify-center">
            <Box
              label={`${UPLOAD_LABEL[a].label} na Media Library`}
              checked={has(a)}
              onChange={(v) => onGrant(a, v)}
            />
          </div>
        ))}
      </div>
      <div className="border-t border-separator px-5 pb-1 pl-[64px]">
        <div className="max-w-[620px]">
          <SwitchRow
            label="Editar e apagar só o que o próprio carregou"
            description={
              ownApplies
                ? "Ver e carregar não mudam. Pastas com ficheiros de outros não se podem mover nem apagar."
                : "Marque Editar ou Apagar para usar esta condição."
            }
            isSelected={own}
            isDisabled={!ownApplies}
            onChange={onOwn}
          />
        </div>
      </div>
    </section>
  );
}
