import { useState } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Button, Checkbox, FieldError, Input, Label, TextField } from "@heroui/react";
import { ArrowRight } from "lucide-react";
import { AuthLayout } from "../components/AuthLayout";
import { PasswordField } from "../components/PasswordField";
import { api, getToken, setToken } from "../lib/api";
import { describe, fieldErrors } from "../lib/errors";

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => ({
    redirect: typeof s.redirect === "string" && s.redirect.startsWith("/") ? s.redirect : undefined,
  }),
  beforeLoad: () => {
    if (getToken()) throw redirect({ to: "/" });
  },
  loader: async () => {
    const init = await api.init();
    // instalação nova: criar o primeiro administrador
    if (!init.hasAdmin) throw redirect({ to: "/register" });
    return init;
  },
  component: LoginPage,
});

function LoginPage() {
  const init = Route.useLoaderData();
  const search = Route.useSearch();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    setErrors({});
    try {
      const r = await api.login(email.trim(), password, remember);
      setToken(r.token, remember);
      await router.navigate({ to: search.redirect ?? "/" });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(describe(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthLayout projectName={init.projectName}>
      <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Bem-vindo de volta</h1>
      <p className="mt-1.5 text-sm text-muted">Entre com a sua conta de administrador.</p>

      <form noValidate className="mt-8 flex flex-col gap-5" onSubmit={submit}>
        <TextField value={email} onChange={(v) => (setEmail(v), setErrors({}), setError(null))} type="email" isRequired isInvalid={!!errors.email}>
          <Label>Email</Label>
          <Input placeholder="nome@empresa.pt" autoComplete="username" autoFocus />
          {errors.email ? <FieldError>{errors.email}</FieldError> : null}
        </TextField>
        <PasswordField label="Password" value={password} onChange={(v) => (setPassword(v), setError(null))} />

        <Checkbox isSelected={remember} onChange={setRemember}>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Content>
            <Label className="text-[13.5px] font-normal">Manter sessão neste dispositivo (30 dias)</Label>
          </Checkbox.Content>
        </Checkbox>

        {error && !Object.keys(errors).length ? (
          <div role="alert" className="rounded-xl bg-danger/[0.07] px-3.5 py-2.5 text-[13px] text-danger ring-1 ring-danger/20">
            {error}
          </div>
        ) : null}

        <Button type="submit" size="lg" fullWidth isPending={pending} isDisabled={!email || !password}>
          Entrar
          <ArrowRight size={16} />
        </Button>
      </form>
    </AuthLayout>
  );
}
