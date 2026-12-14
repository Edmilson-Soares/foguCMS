import { useState } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Button, FieldError, Input, Label, TextField, toast } from "@heroui/react";
import { ArrowRight, Sparkles } from "lucide-react";
import { AuthLayout } from "../components/AuthLayout";
import { PasswordField } from "../components/PasswordField";
import { StrengthMeter } from "../components/ui-account";
import { api, getToken, setToken } from "../lib/api";
import { describe, fieldErrors } from "../lib/errors";

export const Route = createFileRoute("/register")({
  beforeLoad: () => {
    if (getToken()) throw redirect({ to: "/" });
  },
  loader: async () => {
    const init = await api.init();
    if (init.hasAdmin) throw redirect({ to: "/login" });
    return init;
  },
  component: RegisterPage,
});

function RegisterPage() {
  const init = Route.useLoaderData();
  const router = useRouter();
  const [form, setForm] = useState({ firstname: "", lastname: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] || e.form ? { ...e, [k]: "", form: "" } : e));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      setErrors({ confirm: "As passwords não coincidem" });
      return;
    }
    setPending(true);
    setErrors({});
    try {
      const r = await api.registerAdmin({ firstname: form.firstname, lastname: form.lastname, email: form.email, password: form.password, remember: true });
      setToken(r.token, true);
      toast.success(`Bem-vindo, ${r.user.firstname}`, { description: "A sua conta de super admin está pronta." });
      await router.navigate({ to: "/" });
    } catch (err) {
      const f = fieldErrors(err);
      setErrors(Object.keys(f).length ? f : { form: describe(err) });
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthLayout projectName={init.projectName}>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-ember-500/10 px-2.5 py-1 text-[12px] font-medium text-ember-700 dark:text-ember-300">
        <Sparkles size={13} /> Primeira configuração
      </span>
      <h1 className="mt-4 text-[26px] font-semibold tracking-[-0.02em]">Crie a conta de administrador</h1>
      <p className="mt-1.5 text-sm text-muted">Será o super admin deste servidor. Pode convidar outras pessoas depois.</p>

      <form noValidate className="mt-8 flex flex-col gap-5" onSubmit={submit}>
        <div className="grid grid-cols-2 gap-3">
          <TextField value={form.firstname} onChange={set("firstname")} isRequired isInvalid={!!errors.firstname}>
            <Label>Nome</Label>
            <Input autoComplete="given-name" autoFocus />
            {errors.firstname ? <FieldError>{errors.firstname}</FieldError> : null}
          </TextField>
          <TextField value={form.lastname} onChange={set("lastname")} isInvalid={!!errors.lastname}>
            <Label>Apelido</Label>
            <Input autoComplete="family-name" />
            {errors.lastname ? <FieldError>{errors.lastname}</FieldError> : null}
          </TextField>
        </div>
        <TextField value={form.email} onChange={set("email")} type="email" isRequired isInvalid={!!errors.email}>
          <Label>Email</Label>
          <Input placeholder="nome@empresa.pt" autoComplete="email" />
          {errors.email ? <FieldError>{errors.email}</FieldError> : null}
        </TextField>
        <div className="flex flex-col gap-2">
          <PasswordField
            label="Password"
            value={form.password}
            onChange={set("password")}
            autoComplete="new-password"
            error={errors.password}
            description="Pelo menos 8 caracteres, com letras e números."
          />
          <StrengthMeter password={form.password} />
        </div>
        <PasswordField label="Confirmar password" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" error={errors.confirm} />

        {errors.form ? (
          <div role="alert" className="rounded-xl bg-danger/[0.07] px-3.5 py-2.5 text-[13px] text-danger ring-1 ring-danger/20">
            {errors.form}
          </div>
        ) : null}

        <Button type="submit" size="lg" fullWidth isPending={pending}>
          Criar conta e entrar
          <ArrowRight size={16} />
        </Button>
      </form>
    </AuthLayout>
  );
}
