import { Link, useRouter } from "@tanstack/react-router";
import { Button, Spinner } from "@heroui/react";
import { CircleAlert, Compass } from "lucide-react";
import { ApiError } from "../lib/api";
import { describe } from "../lib/errors";

export function NotFound() {
  return (
    <div className="flex h-full min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <Compass size={28} className="text-muted" />
      <h1 className="text-lg font-semibold">Página não encontrada</h1>
      <Link to="/" className="text-sm text-ember-600 hover:underline">
        Voltar à visão geral
      </Link>
    </div>
  );
}

// erro de um loader ou de uma página
export function RouteError({ error }: { error: unknown }) {
  const router = useRouter();
  const unauthorized = error instanceof ApiError && error.status === 401;
  return (
    <div className="flex h-full min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex size-11 items-center justify-center rounded-2xl bg-danger/10 text-danger">
        <CircleAlert size={22} />
      </div>
      <div>
        <h1 className="text-lg font-semibold">{unauthorized ? "A sessão expirou" : "Não foi possível carregar esta página"}</h1>
        <p className="mt-1 max-w-md text-sm text-muted">{describe(error)}</p>
      </div>
      {unauthorized ? (
        <Button onPress={() => router.navigate({ to: "/login" })}>Entrar de novo</Button>
      ) : (
        <Button variant="secondary" onPress={() => router.invalidate()}>
          Tentar de novo
        </Button>
      )}
    </div>
  );
}

export function PagePending() {
  return (
    <div className="flex h-full min-h-[40vh] items-center justify-center">
      <Spinner size="sm" />
    </div>
  );
}
