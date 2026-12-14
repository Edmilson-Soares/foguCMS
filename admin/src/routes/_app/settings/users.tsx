import { useState } from "react";
import { Link, createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Button, FieldError, Input, Label, Modal, TextField, toast } from "@heroui/react";
import { KeyRound, Pencil, Trash2, UserPlus, Wand2 } from "lucide-react";
import { Page } from "../../../components/AppShell";
import { CardChoice, SwitchRow } from "../../../components/fields";
import { PasswordField } from "../../../components/PasswordField";
import { CopyButton, IconButton, PageHeader } from "../../../components/ui";
import { RoleBadge, StrengthMeter, UserAvatar } from "../../../components/ui-account";
import { api } from "../../../lib/api";
import { describe, fieldErrors } from "../../../lib/errors";
import { relativeTime } from "../../../lib/format";
import { fullName, generatePassword, isSuperAdmin } from "../../../lib/session";
import type { AdminRole, AdminUser, Role } from "../../../lib/types";

export const Route = createFileRoute("/_app/settings/users")({
  beforeLoad: ({ context }) => {
    if (!isSuperAdmin(context.me)) throw redirect({ to: "/settings" });
  },
  loader: async () => {
    const [users, roles] = await Promise.all([api.users(), api.roles()]);
    return { users, roles };
  },
  component: Users,
});

interface Draft {
  firstname: string;
  lastname: string;
  email: string;
  role: Role;
  isActive: boolean;
  password: string;
}

function UserDialog({ user, roles, isOpen, onClose }: { user: AdminUser | null; roles: AdminRole[]; isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const isNew = user === null;
  const [d, setD] = useState<Draft>(() =>
    user
      ? { firstname: user.firstname, lastname: user.lastname, email: user.email ?? "", role: user.role, isActive: user.isActive, password: "" }
      : { firstname: "", lastname: "", email: "", role: "editor", isActive: true, password: generatePassword() },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [resetting, setResetting] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const submit = async () => {
    setPending(true);
    setErrors({});
    try {
      if (isNew) {
        await api.createUser({ firstname: d.firstname, lastname: d.lastname, email: d.email, role: d.role, password: d.password });
        toast.success(`${d.firstname} pode entrar no painel`, { description: "Partilhe o email e a password por um canal seguro." });
      } else {
        const data: Record<string, unknown> = { firstname: d.firstname, lastname: d.lastname, email: d.email, role: d.role, isActive: d.isActive };
        if (resetting && d.password) data.password = d.password;
        await api.updateUser(user.id!, data);
        toast.success("Administrador actualizado");
      }
      await router.invalidate();
      onClose();
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.danger(describe(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={(o) => !o && onClose()}>
      <Modal.Container scroll="inside">
        <Modal.Dialog className="sm:max-w-[560px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{isNew ? "Convidar administrador" : `Editar ${fullName(user)}`}</Modal.Heading>
            <p className="text-[13px] text-muted">{isNew ? "Crie a conta e partilhe as credenciais com a pessoa." : user.email}</p>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-3">
              <TextField value={d.firstname} onChange={(v) => set("firstname", v)} isRequired isInvalid={!!errors.firstname}>
                <Label>Nome</Label>
                <Input autoFocus={isNew} />
                {errors.firstname ? <FieldError>{errors.firstname}</FieldError> : null}
              </TextField>
              <TextField value={d.lastname} onChange={(v) => set("lastname", v)} isInvalid={!!errors.lastname}>
                <Label>Apelido</Label>
                <Input />
              </TextField>
            </div>
            <TextField value={d.email} onChange={(v) => set("email", v)} type="email" isRequired isInvalid={!!errors.email}>
              <Label>Email</Label>
              <Input placeholder="nome@empresa.pt" />
              {errors.email ? <FieldError>{errors.email}</FieldError> : null}
            </TextField>

            <div>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <span className="text-[13px] font-medium">Papel</span>
                <Link to="/settings/roles" className="text-[12px] text-muted transition-colors hover:text-foreground" onClick={onClose}>
                  Gerir papéis →
                </Link>
              </div>
              <CardChoice
                label="Papel"
                value={d.role}
                onChange={(r) => set("role", r)}
                columns={2}
                options={roles.map((r) => ({ id: r.code, title: r.name, description: r.description || "Papel personalizado." }))}
              />
              {errors.role ? <p className="mt-1 text-[12px] text-danger">{errors.role}</p> : null}
            </div>

            {isNew || resetting ? (
              <div className="flex flex-col gap-2">
                <PasswordField
                  label={isNew ? "Password inicial" : "Nova password"}
                  value={d.password}
                  onChange={(v) => set("password", v)}
                  autoComplete="new-password"
                  error={errors.password}
                  description="Gerada automaticamente; pode alterá-la. A pessoa pode mudá-la no perfil."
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

            {!isNew ? (
              <div className="rounded-xl bg-surface-secondary/60 px-4">
                <SwitchRow
                  label="Conta activa"
                  description="Desactivar termina as sessões e impede a entrada."
                  isSelected={d.isActive}
                  onChange={(v) => set("isActive", v)}
                />
              </div>
            ) : null}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" slot="close">
              Cancelar
            </Button>
            <Button onPress={submit} isPending={pending}>
              {isNew ? "Criar conta" : "Guardar"}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function Users() {
  const { users, roles } = Route.useLoaderData();
  const { me } = Route.useRouteContext();
  const router = useRouter();
  const [editing, setEditing] = useState<{ user: AdminUser | null } | null>(null);
  const [removing, setRemoving] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await api.deleteUser(removing.id!);
      toast.success(`${fullName(removing)} removido`);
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
        title="Administradores"
        description={`${users.length} ${users.length === 1 ? "pessoa tem" : "pessoas têm"} acesso ao painel.`}
        actions={
          <Button onPress={() => setEditing({ user: null })}>
            <UserPlus size={15} /> Convidar administrador
          </Button>
        }
      />

      <div className="overflow-hidden rounded-[14px] bg-surface shadow-surface">
        <div className="grid grid-cols-[1fr_160px_110px_130px_76px] gap-4 border-b border-separator px-5 py-2.5 text-[12px] font-medium text-muted">
          <span>Nome</span>
          <span>Papel</span>
          <span>Estado</span>
          <span>Último acesso</span>
          <span />
        </div>
        {users.map((u, i) => (
          <div
            key={u.id}
            className={`group grid grid-cols-[1fr_160px_110px_130px_76px] items-center gap-4 px-5 py-3 transition-colors hover:bg-surface-secondary/60 ${i > 0 ? "border-t border-separator" : ""}`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <UserAvatar user={u} size={34} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[14px] font-medium">{fullName(u)}</span>
                  {u.id === me.id ? <span className="text-[11.5px] text-muted">(você)</span> : null}
                </div>
                <div className="truncate text-[12.5px] text-muted">{u.email}</div>
              </div>
            </div>
            <span className="min-w-0 truncate">
              <RoleBadge role={u.role} name={u.roleName ?? roles.find((r) => r.code === u.role)?.name} />
            </span>
            <span className={`flex items-center gap-1.5 text-[13px] ${u.isActive ? "" : "text-muted"}`}>
              <span className={`size-1.5 rounded-full ${u.isActive ? "bg-emerald-500" : "bg-zinc-400"}`} />
              {u.isActive ? "Activo" : "Desactivado"}
            </span>
            <span className="text-[13px] text-muted">{u.lastLoginAt ? relativeTime(u.lastLoginAt) : "Nunca entrou"}</span>
            <span className="flex justify-end gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
              <IconButton label="Editar" icon={Pencil} onPress={() => setEditing({ user: u })} />
              <IconButton label="Remover" icon={Trash2} onPress={() => setRemoving(u)} isDisabled={u.id === me.id} />
            </span>
          </div>
        ))}
      </div>

      {editing ? <UserDialog key={editing.user?.id ?? "new"} user={editing.user} roles={roles} isOpen onClose={() => setEditing(null)} /> : null}

      <Modal.Backdrop isOpen={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-[420px]">
            <Modal.Header>
              <Modal.Icon className="bg-danger/10 text-danger">
                <Trash2 size={18} />
              </Modal.Icon>
              <Modal.Heading>Remover {removing ? fullName(removing) : ""}?</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="text-sm text-muted">
                A conta e as sessões são apagadas. O conteúdo que criou mantém-se. Se quiser só suspender o acesso, desactive a conta.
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
