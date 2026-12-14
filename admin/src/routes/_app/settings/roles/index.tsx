import { useState } from "react";
import { Link, createFileRoute, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { Button, Description, FieldError, Input, Label, Modal, TextArea, TextField, toast } from "@heroui/react";
import { ChevronRight, Lock, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Page } from "../../../../components/AppShell";
import { SelectField } from "../../../../components/fields";
import { IconButton, PageHeader } from "../../../../components/ui";
import { api } from "../../../../lib/api";
import { describe, fieldErrors } from "../../../../lib/errors";
import { isSuperAdmin, roleMeta } from "../../../../lib/session";
import type { AdminRole } from "../../../../lib/types";

export const Route = createFileRoute("/_app/settings/roles/")({
  beforeLoad: ({ context }) => {
    if (!isSuperAdmin(context.me)) throw redirect({ to: "/settings" });
  },
  loader: () => api.roles(),
  component: Roles,
});

const SUPER = "super-admin";

function adminCount(n: number) {
  if (n === 0) return "Sem administradores";
  return n === 1 ? "1 administrador" : `${n} administradores`;
}

function NewRoleDialog({ roles, onClose }: { roles: AdminRole[]; onClose: () => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [copyFrom, setCopyFrom] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setPending(true);
    setErrors({});
    try {
      const permissions = copyFrom ? ((await api.role(copyFrom)).permissions ?? []) : [];
      const role = await api.createRole({ name, description, permissions });
      toast.success(`Papel «${role.name}» criado`, { description: "Escolha agora o que este papel pode fazer." });
      onClose();
      await navigate({ to: "/settings/roles/$code", params: { code: role.code } });
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.danger(describe(e));
    } finally {
      setPending(false);
    }
  };

  const sources = roles.filter((r) => r.code !== SUPER);

  return (
    <Modal.Backdrop isOpen onOpenChange={(o) => !o && onClose()}>
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-[480px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Novo papel</Modal.Heading>
            <p className="text-[13px] text-muted">Um papel agrupa permissões; depois atribui-o a administradores.</p>
          </Modal.Header>
          <Modal.Body>
            <form
              noValidate
              className="flex flex-col gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <TextField
                value={name}
                onChange={(v) => {
                  setName(v);
                  setErrors((x) => ({ ...x, name: "" }));
                }}
                isRequired
                isInvalid={!!errors.name}
              >
                <Label>Nome</Label>
                <Input autoFocus placeholder="Revisor de conteúdos" />
                {errors.name ? <FieldError>{errors.name}</FieldError> : null}
              </TextField>
              <TextField value={description} onChange={setDescription} isInvalid={!!errors.description}>
                <Label>Descrição</Label>
                <TextArea rows={2} placeholder="Para que serve este papel" />
                {errors.description ? <FieldError>{errors.description}</FieldError> : <Description>Opcional. Aparece ao escolher o papel.</Description>}
              </TextField>
              <SelectField
                label="Copiar permissões de"
                value={copyFrom}
                onChange={setCopyFrom}
                options={[{ id: "", label: "Nenhum (começar vazio)" }, ...sources.map((r) => ({ id: r.code, label: r.name }))]}
                description="Ponto de partida; pode ajustar tudo a seguir."
              />
              <button type="submit" hidden />
            </form>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" slot="close">
              Cancelar
            </Button>
            <Button onPress={submit} isPending={pending}>
              Criar e configurar
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function Roles() {
  const roles = Route.useLoaderData();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<AdminRole | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await api.deleteRole(removing.code);
      toast.success(`Papel «${removing.name}» apagado`);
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
        title="Papéis"
        description="O que cada administrador pode fazer no Content Manager: por modelo, por campo e só nos seus documentos."
        actions={
          <Button onPress={() => setCreating(true)}>
            <Plus size={15} /> Novo papel
          </Button>
        }
      />

      <div className="overflow-hidden rounded-[14px] bg-surface shadow-surface">
        {roles.map((r, i) => {
          const locked = r.code === SUPER;
          const meta = roleMeta(r.code, r.name);
          return (
            <div
              key={r.code}
              className={`group relative flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-secondary/60 ${i > 0 ? "border-t border-separator" : ""}`}
            >
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${meta.tone}`}>
                {locked ? <Lock size={16} /> : <ShieldCheck size={16} />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Link
                    to="/settings/roles/$code"
                    params={{ code: r.code }}
                    className="truncate text-[14px] font-medium outline-none after:absolute after:inset-0 focus-visible:underline"
                  >
                    {r.name}
                  </Link>
                  <span className="font-mono text-[11.5px] text-muted">{r.code}</span>
                  {locked ? (
                    <span className="rounded-md bg-ember-500/10 px-1.5 py-0.5 text-[11px] font-medium text-ember-700 dark:text-ember-300">Acesso total</span>
                  ) : null}
                </div>
                <p className="truncate text-[12.5px] text-muted">{r.description || "Sem descrição."}</p>
              </div>
              <span className="w-36 shrink-0 text-right text-[13px] text-muted tabular-nums">{adminCount(r.userCount)}</span>
              <span className="relative z-10 flex w-9 justify-end opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                {locked ? null : <IconButton label="Apagar papel" icon={Trash2} onPress={() => setRemoving(r)} />}
              </span>
              <ChevronRight size={16} className="shrink-0 text-muted/60" />
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-[12.5px] text-muted">
        O Content-Type Builder, os administradores, os papéis e as definições são sempre exclusivos do Super Admin.
      </p>

      {creating ? <NewRoleDialog roles={roles} onClose={() => setCreating(false)} /> : null}

      <Modal.Backdrop isOpen={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-[420px]">
            <Modal.Header>
              <Modal.Icon className="bg-danger/10 text-danger">
                <Trash2 size={18} />
              </Modal.Icon>
              <Modal.Heading>Apagar o papel «{removing?.name}»?</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="text-sm text-muted">
                {removing && removing.userCount > 0
                  ? `${adminCount(removing.userCount)} ainda ${removing.userCount === 1 ? "tem" : "têm"} este papel. Mude-lhes o papel em Administradores antes de o apagar.`
                  : "As permissões deste papel são apagadas. Nenhum administrador o usa."}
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
