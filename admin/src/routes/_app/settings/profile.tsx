import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Button, FieldError, Input, Label, TextField, toast } from "@heroui/react";
import { Page } from "../../../components/AppShell";
import { PasswordField } from "../../../components/PasswordField";
import { PageHeader, Section } from "../../../components/ui";
import { RoleBadge, StrengthMeter, UserAvatar } from "../../../components/ui-account";
import { api } from "../../../lib/api";
import { describe, fieldErrors } from "../../../lib/errors";
import { relativeTime } from "../../../lib/format";
import { fullName } from "../../../lib/session";

export const Route = createFileRoute("/_app/settings/profile")({
  component: Profile,
});

function Profile() {
  const { me } = Route.useRouteContext();
  const router = useRouter();
  const [info, setInfo] = useState({ firstname: me.firstname, lastname: me.lastname, email: me.email ?? "" });
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const infoDirty = info.firstname !== me.firstname || info.lastname !== me.lastname || info.email !== (me.email ?? "");

  if (me.service) {
    return (
      <Page>
        <PageHeader title="Perfil" />
        <p className="text-sm text-muted">Está a usar o token de serviço, que não tem perfil. Entre com uma conta de administrador.</p>
      </Page>
    );
  }

  const saveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("info");
    setErrors({});
    try {
      await api.updateMe({ firstname: info.firstname, lastname: info.lastname, email: info.email });
      toast.success("Perfil actualizado");
      await router.invalidate();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.danger(describe(err));
    } finally {
      setBusy(null);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.next !== pw.confirm) {
      setErrors({ confirm: "As passwords não coincidem" });
      return;
    }
    setBusy("password");
    setErrors({});
    try {
      await api.updateMe({ currentPassword: pw.current, newPassword: pw.next });
      setPw({ current: "", next: "", confirm: "" });
      toast.success("Password alterada", { description: "As outras sessões foram terminadas." });
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.danger(describe(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Page>
      <PageHeader title="Perfil" description="Os seus dados de administrador." />
      <div className="flex max-w-3xl flex-col gap-6">
        <div className="flex items-center gap-4 rounded-[14px] bg-surface p-5 shadow-surface">
          <UserAvatar user={info} size={52} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-[16px] font-semibold">{fullName(info) || "—"}</span>
              <RoleBadge role={me.role} />
            </div>
            <div className="mt-0.5 truncate text-[13px] text-muted">{me.email}</div>
          </div>
          <div className="hidden text-right text-[12px] text-muted sm:block">
            Membro {relativeTime(me.createdAt)}
            <br />
            Último acesso {relativeTime(me.lastLoginAt)}
          </div>
        </div>

        <form noValidate onSubmit={saveInfo}>
          <Section title="Dados pessoais">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField value={info.firstname} onChange={(v) => setInfo({ ...info, firstname: v })} isRequired isInvalid={!!errors.firstname}>
                <Label>Nome</Label>
                <Input autoComplete="given-name" />
                {errors.firstname ? <FieldError>{errors.firstname}</FieldError> : null}
              </TextField>
              <TextField value={info.lastname} onChange={(v) => setInfo({ ...info, lastname: v })} isInvalid={!!errors.lastname}>
                <Label>Apelido</Label>
                <Input autoComplete="family-name" />
                {errors.lastname ? <FieldError>{errors.lastname}</FieldError> : null}
              </TextField>
              <TextField
                value={info.email}
                onChange={(v) => setInfo({ ...info, email: v })}
                type="email"
                isRequired
                isInvalid={!!errors.email}
                className="sm:col-span-2"
              >
                <Label>Email</Label>
                <Input autoComplete="email" />
                {errors.email ? <FieldError>{errors.email}</FieldError> : null}
              </TextField>
            </div>
            <div className="mt-5 flex justify-end">
              <Button type="submit" isPending={busy === "info"} isDisabled={!infoDirty || !!busy}>
                Guardar
              </Button>
            </div>
          </Section>
        </form>

        <form noValidate onSubmit={savePassword}>
          <Section title="Password" description="Ao mudar a password, as sessões noutros dispositivos são terminadas.">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2 sm:max-w-[calc(50%-0.5rem)]">
                <PasswordField
                  label="Password actual"
                  value={pw.current}
                  onChange={(v) => (setPw({ ...pw, current: v }), setErrors({}))}
                  error={errors.currentPassword}
                />
              </div>
              <div className="flex flex-col gap-2">
                <PasswordField
                  label="Nova password"
                  value={pw.next}
                  onChange={(v) => (setPw({ ...pw, next: v }), setErrors({}))}
                  autoComplete="new-password"
                  error={errors.newPassword}
                />
                <StrengthMeter password={pw.next} />
              </div>
              <PasswordField
                label="Confirmar"
                value={pw.confirm}
                onChange={(v) => (setPw({ ...pw, confirm: v }), setErrors({}))}
                autoComplete="new-password"
                error={errors.confirm}
              />
            </div>
            <div className="mt-5 flex justify-end">
              <Button type="submit" variant="secondary" isPending={busy === "password"} isDisabled={!pw.current || !pw.next || !!busy}>
                Mudar password
              </Button>
            </div>
          </Section>
        </form>
      </div>
    </Page>
  );
}
