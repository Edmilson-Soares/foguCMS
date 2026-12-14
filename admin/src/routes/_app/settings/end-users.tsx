import { useEffect, useState } from "react";
import { Link, createFileRoute, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { Button, FieldError, Input, Label, Modal, SearchField, TextField, toast } from "@heroui/react";
import { ChevronLeft, ChevronRight, KeyRound, Pencil, SearchX, Trash2, UserPlus, Users, Wand2 } from "lucide-react";
import { Page } from "../../../components/AppShell";
import { SelectField, SwitchRow } from "../../../components/fields";
import { PasswordField } from "../../../components/PasswordField";
import { CopyButton, EmptyState, IconButton, PageHeader } from "../../../components/ui";
import { StrengthMeter } from "../../../components/ui-account";
import { api } from "../../../lib/api";
import { describe, fieldErrors } from "../../../lib/errors";
import { relativeTime } from "../../../lib/format";
import { generatePassword, isSuperAdmin } from "../../../lib/session";
import type { EndUser, EndUserRole } from "../../../lib/types";

const PAGE_SIZE = 20;

interface UsersSearch {
  q?: string;
  page?: number;
  role?: number;
}

export const Route = createFileRoute("/_app/settings/end-users")({
  beforeLoad: ({ context }) => {
    if (!isSuperAdmin(context.me)) throw redirect({ to: "/settings" });
  },
  // pesquisa, página e papel vivem no URL (partilháveis e com "voltar")
  validateSearch: (s: Record<string, unknown>): UsersSearch => ({
    q: typeof s.q === "string" && s.q.trim() !== "" ? s.q : undefined,
    page: Number(s.page) > 1 ? Math.floor(Number(s.page)) : undefined,
    role: Number(s.role) > 0 ? Math.floor(Number(s.role)) : undefined,
  }),
  loaderDeps: ({ search }) => ({ q: search.q ?? "", page: search.page ?? 1, role: search.role }),
  loader: async ({ deps }) => {
    const [list, roles] = await Promise.all([
      api.endUsers({ q: deps.q || undefined, page: deps.page, pageSize: PAGE_SIZE, role: deps.role }),
      api.endUserRoles(),
    ]);
    return { ...list, roles };
  },
  component: EndUsers,
});

// papel de um utilizador da API: Public nunca tem contas, Authenticated é o habitual
function ApiRoleBadge({ role }: { role: EndUser["role"] }) {
  const tone = role.type === "authenticated" ? "bg-sky-500/12 text-sky-700 dark:text-sky-300" : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";
  return <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11.5px] font-medium ${tone}`}>{role.name}</span>;
}

function initialsOf(u: Pick<EndUser, "username">) {
  return (
    u.username
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

interface Draft {
  username: string;
  email: string;
  password: string;
  role: string;
  blocked: boolean;
  confirmed: boolean;
}

function UserDialog({ user, roles, onClose }: { user: EndUser | null; roles: EndUserRole[]; onClose: () => void }) {
  const router = useRouter();
  const isNew = user === null;
  // contas só fazem sentido em papéis com sessão: Public fica de fora
  const assignable = roles.filter((r) => r.type !== "public");
  const fallback = String(assignable.find((r) => r.type === "authenticated")?.id ?? assignable[0]?.id ?? "");
  const [d, setD] = useState<Draft>(() =>
    user
      ? { username: user.username, email: user.email, password: "", role: String(user.role.id), blocked: user.blocked, confirmed: user.confirmed }
      : { username: "", email: "", password: generatePassword(), role: fallback, blocked: false, confirmed: true },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [resetting, setResetting] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    if (errors[k]) setErrors(({ [k]: _drop, ...rest }) => rest);
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setPending(true);
    setErrors({});
    try {
      const data: Record<string, unknown> = {
        username: d.username.trim(),
        email: d.email.trim(),
        role: Number(d.role),
        blocked: d.blocked,
        confirmed: d.confirmed,
      };
      if (isNew) {
        data.password = d.password;
        await api.createEndUser(data);
        toast.success(`Conta ${d.username.trim()} criada`, { description: "Partilhe as credenciais por um canal seguro." });
      } else {
        if (resetting && d.password) data.password = d.password;
        await api.updateEndUser(user.id, data);
        toast.success("Utilizador actualizado");
      }
      await router.invalidate();
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.danger(describe(err));
    } finally {
      setPending(false);
    }
  };

  const endsSessions = !isNew && ((d.blocked && !user.blocked) || (resetting && d.password !== ""));

  return (
    <Modal.Backdrop isOpen onOpenChange={(o) => !o && onClose()}>
      <Modal.Container scroll="inside">
        <Modal.Dialog className="sm:max-w-[560px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{isNew ? "Novo utilizador da API" : `Editar ${user.username}`}</Modal.Heading>
            <p className="text-[13px] text-muted">
              {isNew ? "A conta entra em /api/auth/local com o nome ou o email." : `Criado ${relativeTime(user.createdAt)} · ${user.provider}`}
            </p>
          </Modal.Header>
          <Modal.Body>
            <form id="end-user-form" noValidate onSubmit={submit} className="flex flex-col gap-5">
              <div className="grid grid-cols-2 gap-3">
                <TextField value={d.username} onChange={(v) => set("username", v)} isRequired isInvalid={!!errors.username}>
                  <Label>Nome de utilizador</Label>
                  <Input autoFocus={isNew} autoComplete="off" placeholder="ana.silva" />
                  {errors.username ? <FieldError>{errors.username}</FieldError> : null}
                </TextField>
                <TextField value={d.email} onChange={(v) => set("email", v)} type="email" isRequired isInvalid={!!errors.email}>
                  <Label>Email</Label>
                  <Input autoComplete="off" placeholder="ana@exemplo.pt" />
                  {errors.email ? <FieldError>{errors.email}</FieldError> : null}
                </TextField>
              </div>

              <SelectField
                label="Papel"
                value={d.role}
                onChange={(v) => set("role", v)}
                options={assignable.map((r) => ({ id: String(r.id), label: r.name }))}
                error={errors.role}
                description="Decide o que esta conta pode fazer na API REST."
              />

              {isNew || resetting ? (
                <div className="flex flex-col gap-2">
                  <PasswordField
                    label={isNew ? "Password inicial" : "Nova password"}
                    value={d.password}
                    onChange={(v) => set("password", v)}
                    autoComplete="new-password"
                    error={errors.password}
                    description="Gerada automaticamente; pode alterá-la. A pessoa pode mudá-la em /api/auth/change-password."
                  />
                  <StrengthMeter password={d.password} />
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onPress={() => set("password", generatePassword())}>
                      <Wand2 size={14} /> Gerar outra
                    </Button>
                    <CopyButton value={d.password} label="Copiar password" />
                  </div>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="self-start"
                  onPress={() => {
                    setResetting(true);
                    set("password", generatePassword());
                  }}
                >
                  <KeyRound size={14} /> Definir nova password
                </Button>
              )}

              <div className="divide-y divide-separator rounded-xl bg-surface-secondary/60 px-4">
                <SwitchRow
                  label="Email confirmado"
                  description="Contas criadas aqui ou pelo registo ficam confirmadas."
                  isSelected={d.confirmed}
                  onChange={(v) => set("confirmed", v)}
                />
                <SwitchRow
                  label="Bloqueado"
                  description="Impede a entrada e termina as sessões abertas."
                  isSelected={d.blocked}
                  onChange={(v) => set("blocked", v)}
                />
              </div>

              {endsSessions ? (
                <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-[12.5px] text-amber-800 dark:text-amber-300">
                  Ao guardar, todas as sessões desta conta terminam: os tokens actuais deixam de valer.
                </p>
              ) : null}
            </form>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" slot="close">
              Cancelar
            </Button>
            <Button type="submit" form="end-user-form" isPending={pending}>
              {isNew ? "Criar conta" : "Guardar"}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function EndUsers() {
  const { data, pagination, roles } = Route.useLoaderData();
  const { settings } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const router = useRouter();
  const [text, setText] = useState(search.q ?? "");
  const [editing, setEditing] = useState<{ user: EndUser | null } | null>(null);
  const [removing, setRemoving] = useState<EndUser | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setText(search.q ?? ""), [search.q]);

  // pesquisa ao escrever, com uma pequena pausa
  useEffect(() => {
    const q = text.trim() || undefined;
    if (q === search.q) return;
    const t = setTimeout(() => navigate({ search: (s) => ({ ...s, q, page: undefined }), replace: true }), 300);
    return () => clearTimeout(t);
  }, [text, search.q, navigate]);

  const page = pagination.page ?? 1;
  const total = pagination.total ?? 0;
  const from = total === 0 ? 0 : (page - 1) * (pagination.pageSize ?? PAGE_SIZE) + 1;
  const to = Math.min(page * (pagination.pageSize ?? PAGE_SIZE), total);
  const go = (p: number) => navigate({ search: (s) => ({ ...s, page: p > 1 ? p : undefined }) });
  const filtered = !!search.q || !!search.role;

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await api.deleteEndUser(removing.id);
      toast.success(`${removing.username} removido`);
      setRemoving(null);
      await router.invalidate();
    } catch (e) {
      toast.danger(describe(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHeader
        title="Utilizadores da API"
        description={
          <>
            Contas que entram em <code className="font-mono text-[12.5px]">/api/auth/local</code> e usam a API com o papel que lhes for dado.
          </>
        }
        actions={
          <Button onPress={() => setEditing({ user: null })}>
            <UserPlus size={15} /> Novo utilizador
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchField value={text} onChange={setText} onClear={() => setText("")} aria-label="Pesquisar utilizadores" className="w-full max-w-sm">
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Pesquisar por nome ou email…" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
        <div className="w-56">
          <SelectField
            value={search.role ? String(search.role) : ""}
            onChange={(v) => navigate({ search: (s) => ({ ...s, role: v ? Number(v) : undefined, page: undefined }) })}
            placeholder="Todos os papéis"
            options={[{ id: "", label: "Todos os papéis" }, ...roles.filter((r) => r.type !== "public").map((r) => ({ id: String(r.id), label: r.name }))]}
          />
        </div>
        {!settings.allowRegister ? (
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-default px-2.5 py-1 text-[12px] text-muted">
            <span className="size-1.5 rounded-full bg-zinc-400" /> Registo público fechado
          </span>
        ) : null}
      </div>

      {data.length === 0 ? (
        filtered ? (
          <EmptyState icon={SearchX} title="Ninguém encontrado" description="Nenhuma conta corresponde à pesquisa ou ao papel escolhido." />
        ) : (
          <EmptyState
            icon={Users}
            title="Ainda não há utilizadores da API"
            description={
              settings.allowRegister ? (
                <>
                  As pessoas registam-se com <code className="font-mono text-[12px]">POST /api/auth/local/register</code>, ou pode criar contas aqui.
                </>
              ) : (
                <>
                  O registo público está fechado: as contas são criadas aqui. Pode abri-lo em{" "}
                  <Link to="/settings" className="text-foreground underline underline-offset-2">
                    Definições → Geral
                  </Link>
                  .
                </>
              )
            }
            action={
              <Button onPress={() => setEditing({ user: null })}>
                <UserPlus size={15} /> Novo utilizador
              </Button>
            }
          />
        )
      ) : (
        <>
          <div className="overflow-hidden rounded-[14px] bg-surface shadow-surface">
            <div className="grid grid-cols-[1fr_140px_150px_120px_76px] gap-4 border-b border-separator px-5 py-2.5 text-[12px] font-medium text-muted">
              <span>Utilizador</span>
              <span>Papel</span>
              <span>Estado</span>
              <span>Criado</span>
              <span />
            </div>
            {data.map((u, i) => (
              <div
                key={u.id}
                className={`group grid grid-cols-[1fr_140px_150px_120px_76px] items-center gap-4 px-5 py-3 transition-colors hover:bg-surface-secondary/60 ${i > 0 ? "border-t border-separator" : ""}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="inline-flex size-[34px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-300 to-indigo-500 text-[12.5px] font-semibold text-white ring-2 ring-surface"
                    aria-hidden
                  >
                    {initialsOf(u)}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-medium">{u.username}</div>
                    <div className="truncate text-[12.5px] text-muted">{u.email}</div>
                  </div>
                </div>
                <span>
                  <ApiRoleBadge role={u.role} />
                </span>
                <span className="flex flex-col gap-0.5 text-[13px]">
                  <span className={`flex items-center gap-1.5 ${u.blocked ? "text-danger" : ""}`}>
                    <span className={`size-1.5 rounded-full ${u.blocked ? "bg-danger" : "bg-emerald-500"}`} />
                    {u.blocked ? "Bloqueado" : "Activo"}
                  </span>
                  <span className="text-[11.5px] text-muted">{u.confirmed ? "Email confirmado" : "Por confirmar"}</span>
                </span>
                <span className="text-[13px] text-muted" title={new Date(u.createdAt).toLocaleString("pt-PT")}>
                  {relativeTime(u.createdAt)}
                </span>
                <span className="flex justify-end gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                  <IconButton label="Editar" icon={Pencil} onPress={() => setEditing({ user: u })} />
                  <IconButton label="Remover" icon={Trash2} onPress={() => setRemoving(u)} />
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between text-[13px] text-muted">
            <span className="tabular-nums">
              {from}–{to} de {total}
            </span>
            {pagination.pageCount > 1 ? (
              <div className="flex items-center gap-1">
                <IconButton label="Página anterior" icon={ChevronLeft} onPress={() => go(page - 1)} isDisabled={page <= 1} />
                <span className="px-2 tabular-nums">
                  {page} / {pagination.pageCount}
                </span>
                <IconButton label="Página seguinte" icon={ChevronRight} onPress={() => go(page + 1)} isDisabled={page >= pagination.pageCount} />
              </div>
            ) : null}
          </div>
        </>
      )}

      {editing ? <UserDialog key={editing.user?.id ?? "new"} user={editing.user} roles={roles} onClose={() => setEditing(null)} /> : null}

      <Modal.Backdrop isOpen={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-[420px]">
            <Modal.Header>
              <Modal.Icon className="bg-danger/10 text-danger">
                <Trash2 size={18} />
              </Modal.Icon>
              <Modal.Heading>Remover {removing?.username}?</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="text-sm text-muted">
                A conta e as sessões são apagadas e os tokens deixam de valer. Se quiser só suspender o acesso, bloqueie a conta.
              </p>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="tertiary" slot="close">
                Cancelar
              </Button>
              <Button variant="danger" onPress={remove} isPending={busy}>
                Remover
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Page>
  );
}
