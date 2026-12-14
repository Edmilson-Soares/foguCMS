import { useState } from "react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { Button, Description, FieldError, Input, Label, TextField, toast } from "@heroui/react";
import { Lock } from "lucide-react";
import { Page } from "../../../components/AppShell";
import { SwitchRow } from "../../../components/fields";
import { CopyButton, PageHeader, Section } from "../../../components/ui";
import { api } from "../../../lib/api";
import { describe, fieldErrors } from "../../../lib/errors";
import { isSuperAdmin } from "../../../lib/session";

export const Route = createFileRoute("/_app/settings/")({
  component: GeneralSettings,
});

function GeneralSettings() {
  const { me, settings } = Route.useRouteContext();
  const router = useRouter();
  const canEdit = isSuperAdmin(me);
  const [name, setName] = useState(settings.projectName);
  const [pageSize, setPageSize] = useState(String(settings.defaultPageSize));
  const [allowRegister, setAllowRegister] = useState(settings.allowRegister);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const dirty = name !== settings.projectName || pageSize !== String(settings.defaultPageSize) || allowRegister !== settings.allowRegister;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const size = Number(pageSize);
    if (!Number.isInteger(size)) {
      setErrors({ defaultPageSize: "Indique um número inteiro" });
      return;
    }
    setPending(true);
    setErrors({});
    try {
      await api.updateSettings({ projectName: name.trim(), defaultPageSize: size, allowRegister });
      toast.success("Definições guardadas");
      await router.invalidate();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.danger(describe(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <Page>
      <PageHeader title="Geral" description="Definições do projecto, partilhadas por todos os administradores." />
      <form noValidate onSubmit={save} className="flex max-w-3xl flex-col gap-6">
        {!canEdit ? (
          <div className="flex items-center gap-2.5 rounded-xl bg-surface-secondary px-4 py-3 text-[13px] text-muted">
            <Lock size={15} /> Só um super admin pode alterar estas definições.
          </div>
        ) : null}
        <Section title="Projecto" description="Como o painel se apresenta.">
          <TextField value={name} onChange={setName} isDisabled={!canEdit} isInvalid={!!errors.projectName} isRequired>
            <Label>Nome do projecto</Label>
            <Input maxLength={60} />
            {errors.projectName ? <FieldError>{errors.projectName}</FieldError> : <Description>Aparece na barra lateral e no ecrã de entrada.</Description>}
          </TextField>
        </Section>

        <Section title="API REST" description="Comportamento por omissão dos endpoints /api.">
          <div className="flex flex-col gap-5">
            <TextField value={pageSize} onChange={setPageSize} isDisabled={!canEdit} isInvalid={!!errors.defaultPageSize} className="max-w-xs">
              <Label>Entradas por página</Label>
              <Input inputMode="numeric" />
              {errors.defaultPageSize ? (
                <FieldError>{errors.defaultPageSize}</FieldError>
              ) : (
                <Description>Quando o pedido não indica pagination[pageSize]. De 1 a 100.</Description>
              )}
            </TextField>
            <div>
              <div className="mb-1.5 text-[13px] font-medium">Endereço base</div>
              <div className="flex max-w-md items-center gap-1 rounded-lg bg-surface-secondary py-1 pr-1 pl-3">
                <code className="min-w-0 flex-1 truncate font-mono text-[12.5px]">{api.base}/api</code>
                <CopyButton value={`${api.base}/api`} label="Copiar endereço" />
              </div>
            </div>
          </div>
        </Section>

        <Section title="Utilizadores da API" description="Contas finais que usam a API pública com sessão.">
          <div className="-my-3">
            <SwitchRow
              label="Permitir registo público"
              description="Qualquer pessoa pode criar conta em POST /api/auth/local/register e fica com o papel Authenticated."
              isSelected={allowRegister}
              onChange={setAllowRegister}
              isDisabled={!canEdit}
            />
          </div>
          {canEdit ? (
            <p className="mt-3 border-t border-separator pt-3 text-[12.5px] text-muted">
              Gerir{" "}
              <Link to="/settings/end-users" className="text-foreground/80 underline underline-offset-2 hover:text-foreground">
                utilizadores
              </Link>{" "}
              e{" "}
              <Link to="/settings/api-roles" className="text-foreground/80 underline underline-offset-2 hover:text-foreground">
                papéis da API
              </Link>
              .
            </p>
          ) : null}
        </Section>

        {canEdit ? (
          <div className="flex justify-end gap-2">
            <Button
              variant="tertiary"
              isDisabled={!dirty || pending}
              onPress={() => {
                setName(settings.projectName);
                setPageSize(String(settings.defaultPageSize));
                setAllowRegister(settings.allowRegister);
                setErrors({});
              }}
            >
              Repor
            </Button>
            <Button type="submit" isPending={pending} isDisabled={!dirty}>
              Guardar alterações
            </Button>
          </div>
        ) : null}
      </form>
    </Page>
  );
}
