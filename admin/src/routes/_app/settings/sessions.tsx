import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Button, toast } from "@heroui/react";
import { Laptop, LogOut, Smartphone } from "lucide-react";
import { Page } from "../../../components/AppShell";
import { PageHeader } from "../../../components/ui";
import { api } from "../../../lib/api";
import { describe } from "../../../lib/errors";
import { dateTime, relativeTime } from "../../../lib/format";
import { describeAgent } from "../../../lib/session";

export const Route = createFileRoute("/_app/settings/sessions")({
  loader: async ({ context }) => (context.me.service ? [] : api.sessions()),
  component: Sessions,
});

function Sessions() {
  const sessions = Route.useLoaderData();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const others = sessions.filter((s) => !s.current);

  const run = async (key: string, work: () => Promise<void>, done: string) => {
    setBusy(key);
    try {
      await work();
      toast.success(done);
      await router.invalidate();
    } catch (e) {
      toast.danger(describe(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Page>
      <PageHeader
        title="Sessões"
        description="Dispositivos com sessão aberta na sua conta. Termine as que não reconhece."
        actions={
          others.length > 0 ? (
            <Button variant="secondary" isPending={busy === "others"} onPress={() => run("others", api.revokeOtherSessions, "Outras sessões terminadas")}>
              <LogOut size={15} /> Terminar as outras ({others.length})
            </Button>
          ) : null
        }
      />
      <ul className="max-w-3xl overflow-hidden rounded-[14px] bg-surface shadow-surface">
        {sessions.length === 0 ? <li className="px-5 py-6 text-sm text-muted">Sem sessões (token de serviço).</li> : null}
        {sessions.map((s, i) => {
          const mobile = /Android|iPhone|iPad/.test(s.userAgent);
          const Icon = mobile ? Smartphone : Laptop;
          return (
            <li key={s.id} className={`flex items-center gap-4 px-5 py-4 ${i > 0 ? "border-t border-separator" : ""}`}>
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${s.current ? "bg-emerald-500/10 text-emerald-600" : "bg-default text-foreground/70"}`}
              >
                <Icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[14px] font-medium">{describeAgent(s.userAgent)}</span>
                  {s.current ? (
                    <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      Esta sessão
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 text-[12.5px] text-muted">
                  Activa {relativeTime(s.lastSeenAt)} · iniciada <span title={dateTime(s.createdAt)}>{relativeTime(s.createdAt)}</span> · expira{" "}
                  <span title={dateTime(s.expiresAt)}>{relativeTime(s.expiresAt)}</span>
                </div>
              </div>
              {!s.current ? (
                <Button size="sm" variant="tertiary" isPending={busy === s.id} onPress={() => run(s.id, () => api.revokeSession(s.id), "Sessão terminada")}>
                  Terminar
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
