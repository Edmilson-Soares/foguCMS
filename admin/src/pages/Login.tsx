import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Alert, Button, Card, Description, Input, Label, TextField } from "@heroui/react";
import { api, setToken } from "../lib/api";
import { describe } from "../lib/errors";

// Entrada provisória por token (FOGUCMS_ADMIN_TOKEN) até à autenticação de
// administradores da fase 2. O token fica só na sessão do separador.
export function LoginPage() {
  const navigate = useNavigate();
  const [token, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    setToken(token.trim());
    try {
      await api.check();
      navigate({ to: "/" });
    } catch (err) {
      setToken(null);
      setError(describe(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>FoguCMS</Card.Title>
          <Card.Description>Painel de administração</Card.Description>
        </Card.Header>
        <Card.Content>
          <form className="flex flex-col gap-4" onSubmit={submit}>
            <TextField value={token} onChange={setValue} type="password" isRequired>
              <Label>Token de administração</Label>
              <Input placeholder="FOGUCMS_ADMIN_TOKEN" autoFocus />
              <Description>Definido no servidor em FOGUCMS_ADMIN_TOKEN.</Description>
            </TextField>
            {error ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Não foi possível entrar</Alert.Title>
                  <Alert.Description>{error}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}
            <Button type="submit" isPending={pending} isDisabled={token.trim().length < 32}>
              Entrar
            </Button>
          </form>
        </Card.Content>
      </Card>
    </div>
  );
}
