import { useState } from "react";
import { Link, createFileRoute, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { Button, Description, FieldError, Input, Label, Modal, TextArea, TextField, toast } from "@heroui/react";
import { ChevronRight, Globe, KeyRound, Plus, Trash2, UserCheck } from "lucide-react";
import { Page } from "../../../../components/AppShell";
import { IconButton, PageHeader, Pill } from "../../../../components/ui";
import { api } from "../../../../lib/api";
import { describe, fieldErrors } from "../../../../lib/errors";
import { isSuperAdmin } from "../../../../lib/session";
import type { EndUserRole } from "../../../../lib/types";

export const Route = createFileRoute("/_app/settings/api-roles/")({
  beforeLoad: ({ context }) => {
    if (!isSuperAdmin(context.me)) throw redirect({ to: "/settings" });
  },
  loader: () => api.endUserRoles(),
  component: ApiRoles,
});

// papéis de origem: o que significam
const BUILT_IN: Record<string, { icon: typeof Globe; hint: string }> = {
  public: { icon: Globe, hint: "Pedidos sem token: qualquer pessoa, sem sessão." },
  authenticated: { icon: UserCheck, hint: "Papel de quem se regista em /api/auth/local/register." },
};

function NewRoleDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setPending(true);
    setErrors({});
    try {
      const role = await api.createEndUserRole({ name: name.trim(), description: description.trim() });
      toast.success(`Papel ${role.name} criado`, { description: "Escolha agora o que pode fazer na API." });
      onClose();
      await navigate({ to: "/settings/api-roles/$id", params: { id: String(role.id) } });
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.danger(describe(err));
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
            <Modal.Heading>Novo papel da API</Modal.Heading>
            <p className="text-[13px] text-muted">Começa sem permissões; escolha-as no passo seguinte.</p>
          </Modal.Header>
          <Modal.Body>
            <form id="api-role-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
              <TextField
                value={name}
                onChange={(v) => {
                  setName(v);
                  setErrors({});
                }}
                isRequired
                isInvalid={!!errors.name}
              >
                <Label>Nome</Label>
                <Input autoFocus maxLength={60} placeholder="Assinantes" />
                {errors.name ? <FieldError>{errors.name}</FieldError> : null}
              </TextField>
              <TextField value={description} onChange={setDescription} isInvalid={!!errors.description}>
                <Label>Descrição</Label>
                <TextArea rows={2} maxLength={200} placeholder="Leitores com assinatura paga" />
                {errors.description ? <FieldError>{errors.description}</FieldError> : <Description>Opcional. Ajuda a lembrar para que serve.</Description>}
              </TextField>
            </form>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" slot="close">
              Cancelar
            </Button>
            <Button type="submit" form="api-role-form" isPending={pending} isDisabled={name.trim() === ""}>
              Criar e configurar
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function RoleRow({ role, first, onRemove }: { role: EndUserRole; first: boolean; onRemove: () => void }) {
  const builtIn = BUILT_IN[role.type];
  const Icon = builtIn?.icon ?? KeyRound;
  const users = role.type === "public" ? "Sem contas" : role.userCount === 1 ? "1 utilizador" : `${role.userCount} utilizadores`;
  return (
    <div
      className={`group relative flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-secondary/60 ${first ? "" : "border-t border-separator"}`}
    >
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${builtIn ? "bg-ember-500/10 text-ember-600 dark:text-ember-400" : "bg-default text-foreground/70"}`}
      >
        <Icon size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link
            to="/settings/api-roles/$id"
            params={{ id: String(role.id) }}
            className="truncate text-[14px] font-medium outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline"
          >
            {role.name}
          </Link>
          {builtIn ? <Pill>de origem</Pill> : null}
        </div>
        <p className="truncate text-[12.5px] text-muted">{builtIn?.hint ?? (role.description || "Papel personalizado.")}</p>
      </div>
      <span className="w-28 text-right text-[13px] text-muted tabular-nums">{users}</span>
      <span className="relative z-10 flex w-[68px] justify-end gap-0.5">
        {!builtIn ? (
          <span className="opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
            <IconButton label="Apagar papel" icon={Trash2} onPress={onRemove} />
          </span>
        ) : null}
        <ChevronRight size={16} className="self-center text-muted" />
      </span>
    </div>
  );
}

function ApiRoles() {
  const roles = Route.useLoaderData();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<EndUserRole | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await api.deleteEndUserRole(removing.id);
      toast.success(`Papel ${removing.name} apagado`);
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
        title="Papéis da API"
        description="O que cada tipo de pedido pode fazer na API REST. Um modelo novo começa fechado: abra-o aqui."
        actions={
          <Button onPress={() => setCreating(true)}>
            <Plus size={15} /> Novo papel
          </Button>
        }
      />

      <div className="overflow-hidden rounded-[14px] bg-surface shadow-surface">
        {roles.map((r, i) => (
          <RoleRow key={r.id} role={r} first={i === 0} onRemove={() => setRemoving(r)} />
        ))}
      </div>

      <p className="mt-4 text-[12.5px] text-muted">
        Os administradores não usam estes papéis: na API usam as permissões do seu papel do painel, em{" "}
        <Link to="/settings/roles" className="text-foreground/80 underline underline-offset-2 hover:text-foreground">
          Papéis
        </Link>
        .
      </p>

      {creating ? <NewRoleDialog onClose={() => setCreating(false)} /> : null}

      <Modal.Backdrop isOpen={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-[440px]">
            <Modal.Header>
              <Modal.Icon className="bg-danger/10 text-danger">
                <Trash2 size={18} />
              </Modal.Icon>
              <Modal.Heading>Apagar o papel {removing?.name}?</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="text-sm text-muted">
                {removing && removing.userCount > 0
                  ? `${removing.userCount === 1 ? "O utilizador com este papel passa" : `Os ${removing.userCount} utilizadores com este papel passam`} para Authenticated.`
                  : "Nenhum utilizador tem este papel."}{" "}
                As permissões do papel são apagadas.
              </p>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="tertiary" slot="close">
                Cancelar
              </Button>
              <Button variant="danger" onPress={remove} isPending={busy}>
                Apagar
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Page>
  );
}
