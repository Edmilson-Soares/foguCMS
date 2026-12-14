import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@heroui/react";
import {
  ArrowUpRight,
  Blocks,
  CheckCircle2,
  Circle,
  Database,
  FilePen,
  FileText,
  Image as ImageIcon,
  Plus,
  Send,
  type LucideIcon,
} from "lucide-react";
import { Page } from "../../components/AppShell";
import { CopyButton, EmptyState, PageHeader, Pill } from "../../components/ui";
import { api } from "../../lib/api";
import { formatKb } from "../../lib/media";
import { can, isSuperAdmin } from "../../lib/session";
import { UPLOAD_SUBJECT, type MediaStats } from "../../lib/types";

export const Route = createFileRoute("/_app/")({
  loader: async ({ context }) => {
    const media = can(context.permissions, "read", UPLOAD_SUBJECT)
      ? api.mediaStats().catch(() => null)
      : Promise.resolve(null);
    const [dashboard, types, mediaStats] = await Promise.all([
      api.dashboard(),
      api.contentTypes(),
      media,
    ]);
    return { dashboard, types, mediaStats };
  },
  component: Overview,
});

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div className="rounded-[14px] bg-surface p-5 shadow-surface">
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-muted">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-lg bg-default text-foreground/70">
          <Icon size={15} />
        </span>
      </div>
      <div className="mt-3 text-[30px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
        {value.toLocaleString("pt-PT")}
      </div>
      {hint ? <div className="mt-2 text-[12px] text-muted">{hint}</div> : null}
    </div>
  );
}

const MEDIA_PARTS: { key: keyof MediaStats; label: string; color: string }[] = [
  { key: "images", label: "Imagens", color: "bg-pink-500" },
  { key: "videos", label: "Vídeos", color: "bg-violet-500" },
  { key: "audios", label: "Áudios", color: "bg-amber-500" },
  { key: "others", label: "Outros", color: "bg-foreground/25" },
];

function MediaCard({ stats }: { stats: MediaStats }) {
  return (
    <Link
      to="/media"
      className="group block rounded-[14px] bg-surface p-5 shadow-surface transition-colors hover:bg-surface-secondary/60"
    >
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold">
          <span className="flex size-7 items-center justify-center rounded-lg bg-pink-500/10 text-pink-600 dark:text-pink-400">
            <ImageIcon size={14} />
          </span>
          Media Library
        </h2>
        <ArrowUpRight
          size={16}
          className="text-muted transition-colors group-hover:text-foreground"
        />
      </div>
      {stats.files === 0 ? (
        <p className="mt-3 text-[13px] text-muted">
          Ainda não há ficheiros. Carregue imagens, vídeos e documentos para os
          usar nos campos media.
        </p>
      ) : (
        <>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[22px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
              {stats.files.toLocaleString("pt-PT")}
            </span>
            <span className="text-[13px] text-muted">
              {stats.files === 1 ? "ficheiro" : "ficheiros"} ·{" "}
              {formatKb(stats.size)}
              {stats.folders > 0
                ? ` · ${stats.folders} ${stats.folders === 1 ? "pasta" : "pastas"}`
                : ""}
            </span>
          </div>
          <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-default">
            {MEDIA_PARTS.map((p) =>
              stats[p.key] ? (
                <div
                  key={p.key}
                  className={p.color}
                  style={{ width: `${(stats[p.key] / stats.files) * 100}%` }}
                />
              ) : null,
            )}
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] text-muted">
            {MEDIA_PARTS.filter((p) => stats[p.key] > 0).map((p) => (
              <li key={p.key} className="flex items-center gap-1.5">
                <span className={`size-1.5 rounded-full ${p.color}`} />
                {p.label}
                <span className="ml-auto text-foreground/70 tabular-nums">
                  {stats[p.key]}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Link>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 20 ? "Boa tarde" : "Boa noite";
}

function Overview() {
  const { dashboard, types: all, mediaStats } = Route.useLoaderData();
  const { me, permissions } = Route.useRouteContext();
  const builder = isSuperAdmin(me);
  // só os modelos que o papel pode ler (o dashboard já vem filtrado pelo servidor)
  const types = all.filter((t) => can(permissions, "read", t.uid));
  const canCreate = types.some((t) => can(permissions, "create", t.uid));
  const { totals } = dashboard;
  const plural = new Map(
    types.map((t) => [
      t.uid,
      t.definition.kind === "singleType"
        ? t.definition.singularName
        : t.definition.pluralName,
    ]),
  );
  const firstApi = types[0]
    ? `${api.base}/api/${plural.get(types[0].uid)}`
    : null;

  const steps = [
    {
      done: types.length > 0,
      label: "Criar o primeiro modelo",
      to: (builder ? "/content-types" : "/") as "/content-types" | "/",
    },
    {
      done: totals.documents > 0,
      label: "Escrever conteúdo",
      to: "/content-manager" as const,
    },
    {
      done: totals.published > 0,
      label: "Publicar um documento",
      to: "/content-manager" as const,
    },
  ];
  const progress = steps.filter((s) => s.done).length;
  const unpublished = dashboard.contentTypes
    .filter((t) => t.draftAndPublish)
    .reduce(
      (n, t) => n + Math.max(0, t.counts.documents - t.counts.published),
      0,
    );

  return (
    <Page>
      <PageHeader
        title={me.service ? greeting() : `${greeting()}, ${me.firstname}`}
        description="Resumo dos conteúdos e dos modelos deste servidor."
        actions={
          <>
            {builder ? (
              <Link to="/content-types/$uid" params={{ uid: "new" }}>
                <Button variant="secondary">
                  <Blocks size={15} />
                  Novo modelo
                </Button>
              </Link>
            ) : null}
            {canCreate ? (
              <Link to="/content-manager">
                <Button>
                  <Plus size={15} />
                  Criar conteúdo
                </Button>
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          icon={Database}
          label="Modelos"
          value={types.length}
          hint={`${types.filter((t) => t.definition.kind === "singleType").length} single types`}
        />
        <Stat icon={FileText} label="Documentos" value={totals.documents} />
        <Stat icon={Send} label="Publicados" value={totals.published} />
        <Stat
          icon={FilePen}
          label="Por publicar"
          value={unpublished}
          hint="Documentos que ainda não estão na API pública"
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Modelos</h2>
            {builder ? (
              <Link
                to="/content-types"
                className="flex items-center gap-1 text-[13px] text-muted hover:text-foreground"
              >
                Content-Type Builder <ArrowUpRight size={14} />
              </Link>
            ) : null}
          </div>
          {dashboard.contentTypes.length === 0 ? (
            <EmptyState
              icon={Blocks}
              title="Ainda não há modelos"
              description={
                builder
                  ? "Um modelo define a forma do conteúdo: campos, validações e relações."
                  : "Um super admin tem de criar os modelos antes de poder escrever conteúdo."
              }
              action={
                builder ? (
                  <Link to="/content-types/$uid" params={{ uid: "new" }}>
                    <Button>
                      <Plus size={15} /> Criar modelo
                    </Button>
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-hidden rounded-[14px] bg-surface shadow-surface">
              {dashboard.contentTypes.map((t, i) => {
                const pct = t.counts.documents
                  ? Math.round((t.counts.published / t.counts.documents) * 100)
                  : 0;
                return (
                  <Link
                    key={t.uid}
                    to="/content-manager/$uid"
                    params={{ uid: t.uid }}
                    className={`group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-secondary ${i > 0 ? "border-t border-separator" : ""}`}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ember-500/10 text-[13px] font-semibold text-ember-600 uppercase dark:text-ember-400">
                      {t.displayName.slice(0, 2)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-medium">
                          {t.displayName}
                        </span>
                        {t.kind === "singleType" ? <Pill>Single</Pill> : null}
                      </div>
                      <div className="mt-0.5 font-mono text-[11.5px] text-muted">
                        /api/{plural.get(t.uid)}
                      </div>
                    </div>
                    <div className="hidden w-40 sm:block">
                      <div className="mb-1.5 flex justify-between text-[11.5px] text-muted">
                        <span>
                          {t.draftAndPublish
                            ? `${t.counts.published} ${t.counts.published === 1 ? "publicado" : "publicados"}`
                            : "publicação directa"}
                        </span>
                        <span className="tabular-nums">
                          {t.counts.documents}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-default">
                        <div
                          className={`h-full rounded-full transition-[width] ${t.draftAndPublish ? "bg-gradient-to-r from-ember-400 to-ember-500" : "bg-foreground/15"}`}
                          style={{ width: `${t.draftAndPublish ? pct : 100}%` }}
                        />
                      </div>
                    </div>
                    <ArrowUpRight
                      size={16}
                      className="text-muted opacity-0 transition-opacity group-hover:opacity-100"
                    />
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          <div className="rounded-[14px] bg-surface p-5 shadow-surface">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold">Primeiros passos</h2>
              <span className="text-[12px] text-muted tabular-nums">
                {progress}/{steps.length}
              </span>
            </div>
            <div className="mt-3 h-1 overflow-hidden rounded-full bg-default">
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width]"
                style={{ width: `${(progress / steps.length) * 100}%` }}
              />
            </div>
            <ul className="mt-4 flex flex-col gap-1">
              {steps.map((s) => (
                <li key={s.label}>
                  <Link
                    to={s.to}
                    className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] hover:bg-surface-secondary"
                  >
                    {s.done ? (
                      <CheckCircle2 size={16} className="text-emerald-500" />
                    ) : (
                      <Circle size={16} className="text-muted/60" />
                    )}
                    <span
                      className={
                        s.done
                          ? "text-muted line-through decoration-muted/40"
                          : ""
                      }
                    >
                      {s.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {mediaStats ? <MediaCard stats={mediaStats} /> : null}

          <div className="rounded-[14px] bg-surface p-5 shadow-surface">
            <h2 className="text-[14px] font-semibold">Consumir a API</h2>
            <p className="mt-1 text-[13px] text-muted">
              Conteúdo publicado. Quem pode ler cada modelo sem sessão define-se
              no papel{" "}
              {builder ? (
                <Link
                  to="/settings/api-roles"
                  className="text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground"
                >
                  Public
                </Link>
              ) : (
                "Public"
              )}
              .
            </p>
            {firstApi ? (
              <div className="mt-3 flex items-center gap-1 rounded-lg bg-surface-secondary py-1 pr-1 pl-3">
                <code className="min-w-0 flex-1 truncate font-mono text-[12px]">
                  <span className="text-emerald-600 dark:text-emerald-400">
                    GET
                  </span>{" "}
                  {firstApi.replace(api.base, "")}
                </code>
                <CopyButton value={firstApi} label="Copiar URL" />
              </div>
            ) : (
              <p className="mt-3 text-[13px] text-muted">
                Crie um modelo para ver o endpoint.
              </p>
            )}
            <div className="mt-3 font-mono text-[11.5px] leading-relaxed text-muted">
              ?filters[campo][$eq]=…
              <br />
              &amp;sort=createdAt:desc&amp;populate=*
            </div>
          </div>
        </aside>
      </div>
    </Page>
  );
}
