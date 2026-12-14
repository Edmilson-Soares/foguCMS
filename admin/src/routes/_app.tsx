import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "../components/AppShell";
import { ApiError, api, getToken, setToken } from "../lib/api";

// rota de layout sem caminho: tudo o que está dentro exige uma sessão.
// O administrador, as suas permissões e as definições ficam no contexto do router.
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ location }) => {
    if (!getToken()) throw redirect({ to: "/login", search: { redirect: location.href } });
    try {
      const [me, settings, permissions] = await Promise.all([api.me(), api.settings(), api.myPermissions()]);
      return { me, settings, permissions };
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setToken(null);
        throw redirect({ to: "/login", search: { redirect: location.href } });
      }
      throw e;
    }
  },
  component: AppShell,
});
