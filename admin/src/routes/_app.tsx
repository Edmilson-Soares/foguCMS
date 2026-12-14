import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "../components/AppShell";
import { getToken } from "../lib/api";

// rota de layout sem caminho: tudo o que está dentro exige o token
export const Route = createFileRoute("/_app")({
  beforeLoad: () => {
    if (!getToken()) throw redirect({ to: "/login" });
  },
  component: AppShell,
});
