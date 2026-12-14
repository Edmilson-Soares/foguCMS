import { useEffect, useState } from "react";
import {
  Link,
  createFileRoute,
  redirect,
  useNavigate,
} from "@tanstack/react-router";
import { Button, SearchField, Table } from "@heroui/react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Lock,
  Plus,
  SearchX,
  UserRound,
} from "lucide-react";
import { Page } from "../../../../components/AppShell";
import {
  EmptyState,
  IconButton,
  PageHeader,
  StatusBadge,
} from "../../../../components/ui";
import { api } from "../../../../lib/api";
import { mainField, relativeTime } from "../../../../lib/format";
import { can, covers, fullName } from "../../../../lib/session";
import {
  fileIcon,
  fileTone,
  isPreviewable,
  previewUrl,
} from "../../../../lib/media";
import type { Attribute, MediaFile } from "../../../../lib/types";

const PAGE_SIZE = 20;

interface ListSearch {
  page?: number;
  q?: string;
}

export const Route = createFileRoute("/_app/content-manager/$uid/")({
  beforeLoad: ({ context, params }) => {
    if (!can(context.permissions, "read", params.uid))
      throw redirect({ to: "/content-manager" });
  },
  // a página e a pesquisa vivem no URL (partilháveis e com "voltar" do browser)
  validateSearch: (s: Record<string, unknown>): ListSearch => ({
    page: Number(s.page) > 1 ? Math.floor(Number(s.page)) : undefined,
    q: typeof s.q === "string" && s.q.trim() !== "" ? s.q : undefined,
  }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1, q: search.q ?? "" }),
  loader: async ({ params, deps }) => {
    const ct = await api.contentType(params.uid);
    const field = mainField(ct.definition);
    const query: Record<string, unknown> = {
      pagination: { page: deps.page, pageSize: PAGE_SIZE },
      sort: "updatedAt:desc",
    };
    if (deps.q && field) query.filters = { [field]: { $containsi: deps.q } };
    // miniatura na lista: o primeiro campo media
    const media = ct.definition.attributes.find(
      (a) => a.type === "media" && !a.private,
    );
    if (media) query.populate = { [media.name]: true };
    const list = await api.entries(params.uid, query);
    // um single type tem no máximo um documento: abrir directamente
    if (ct.definition.kind === "singleType") {
      throw redirect({
        to: "/content-manager/$uid/$documentId",
        params: {
          uid: params.uid,
          documentId: list.data[0]?.documentId ?? "new",
        },
        replace: true,
      });
    }
    return { ct, field, media: media?.name ?? null, ...list };
  },
  component: ListPage,
});

const SHOWN: Attribute["type"][] = [
  "string",
  "email",
  "uid",
  "enumeration",
  "integer",
  "biginteger",
  "float",
  "decimal",
  "boolean",
  "date",
  "datetime",
  "time",
];

function cell(a: Attribute, v: unknown) {
  if (v === null || v === undefined || v === "")
    return <span className="text-muted/60">—</span>;
  if (a.type === "boolean") return v ? "Sim" : "Não";
  if (a.type === "datetime")
    return new Date(String(v)).toLocaleString("pt-PT", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  if (a.type === "uid")
    return <span className="font-mono text-[12.5px]">{String(v)}</span>;
  if (a.type === "enumeration")
    return (
      <span className="rounded-md bg-default px-1.5 py-0.5 text-[12px]">
        {String(v)}
      </span>
    );
  return String(v);
}

// primeiro ficheiro de um campo media, em miniatura
function Thumb({ value }: { value: unknown }) {
  const list = (
    Array.isArray(value) ? value : value ? [value] : []
  ) as MediaFile[];
  const f = list[0];
  if (!f)
    return (
      <span className="size-8 shrink-0 rounded-md bg-default/60" aria-hidden />
    );
  if (isPreviewable(f)) {
    return (
      <img
        src={previewUrl(f, 64)}
        alt={f.alternativeText ?? ""}
        loading="lazy"
        className="size-8 shrink-0 rounded-md bg-default object-cover"
      />
    );
  }
  const Icon = fileIcon(f);
  return (
    <span
      className="flex size-8 shrink-0 items-center justify-center rounded-md bg-default"
      title={f.name}
    >
      <Icon size={15} className={fileTone(f)} />
    </span>
  );
}

function ListPage() {
  const { uid } = Route.useParams();
  const search = Route.useSearch();
  const { ct, field, media, data, pagination } = Route.useLoaderData();
  const { permissions } = Route.useRouteContext();
  const readRule = can(permissions, "read", uid);
  const canCreate = !!can(permissions, "create", uid);
  const navigate = useNavigate({ from: Route.fullPath });
  const [text, setText] = useState(search.q ?? "");
  const def = ct.definition;
  const dp = def.draftAndPublish !== false;

  useEffect(() => setText(search.q ?? ""), [search.q, uid]);

  const primary = def.attributes.find((a) => a.name === field);
  const extra = def.attributes
    .filter(
      (a) =>
        a.name !== field &&
        !a.private &&
        SHOWN.includes(a.type) &&
        covers(readRule, a.name),
    )
    .slice(0, 3);
  const page = pagination.page ?? 1;
  const from =
    pagination.total === 0
      ? 0
      : (page - 1) * (pagination.pageSize ?? PAGE_SIZE) + 1;
  const to = Math.min(
    page * (pagination.pageSize ?? PAGE_SIZE),
    pagination.total,
  );

  const go = (p: number) =>
    navigate({ search: (s) => ({ ...s, page: p > 1 ? p : undefined }) });

  return (
    <Page wide>
      <PageHeader
        crumbs={[
          { label: "Content Manager", to: "/content-manager" },
          { label: def.displayName },
        ]}
        title={def.displayName}
        description={`${pagination.total} ${pagination.total === 1 ? "entrada" : "entradas"}${search.q ? ` com “${search.q}”` : ""}`}
        badge={
          readRule?.ownOnly ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-default px-2 py-0.5 text-[11.5px] text-muted"
              title="O seu papel só mostra as entradas que criou"
            >
              <Lock size={11} /> só as suas
            </span>
          ) : undefined
        }
        actions={
          canCreate ? (
            <Link
              to="/content-manager/$uid/$documentId"
              params={{ uid, documentId: "new" }}
            >
              <Button>
                <Plus size={15} /> Nova entrada
              </Button>
            </Link>
          ) : undefined
        }
      />

      {field ? (
        <div className="mb-4 max-w-sm">
          <SearchField
            value={text}
            onChange={setText}
            onSubmit={() =>
              navigate({ search: { q: text.trim() || undefined } })
            }
            onClear={() => navigate({ search: {} })}
            aria-label={`Pesquisar em ${field}`}
          >
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder={`Pesquisar por ${field}…  ↵`} />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
        </div>
      ) : null}

      {data.length === 0 ? (
        search.q ? (
          <EmptyState
            icon={SearchX}
            title="Nada encontrado"
            description={`Nenhuma entrada com “${search.q}” em ${field}.`}
          />
        ) : (
          <EmptyState
            icon={FileText}
            title={`Ainda não há ${def.pluralName}`}
            description={
              canCreate
                ? readRule?.ownOnly
                  ? "Ainda não criou entradas neste modelo. Pode guardar como rascunho e publicar mais tarde."
                  : "Crie a primeira entrada; pode guardá-la como rascunho e publicar quando estiver pronta."
                : "Não há entradas que o seu papel possa ver."
            }
            action={
              canCreate ? (
                <Link
                  to="/content-manager/$uid/$documentId"
                  params={{ uid, documentId: "new" }}
                >
                  <Button>
                    <Plus size={15} /> Nova entrada
                  </Button>
                </Link>
              ) : undefined
            }
          />
        )
      ) : (
        <>
          <Table>
            <Table.ScrollContainer>
              <Table.Content
                aria-label={def.displayName}
                onRowAction={(key) =>
                  navigate({
                    to: "/content-manager/$uid/$documentId",
                    params: { uid, documentId: String(key) },
                  })
                }
              >
                <Table.Header>
                  <Table.Column isRowHeader>
                    {primary ? primary.name : "Entrada"}
                  </Table.Column>
                  {extra.map((a) => (
                    <Table.Column key={a.name}>{a.name}</Table.Column>
                  ))}
                  {dp ? <Table.Column>Estado</Table.Column> : null}
                  <Table.Column>Criado por</Table.Column>
                  <Table.Column className="text-right">
                    Actualizado
                  </Table.Column>
                </Table.Header>
                <Table.Body>
                  {data.map((r) => (
                    <Table.Row
                      key={r.documentId}
                      id={r.documentId}
                      className="cursor-pointer"
                    >
                      <Table.Cell>
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="w-8 shrink-0 font-mono text-[11.5px] text-muted tabular-nums">
                            #{r.id}
                          </span>
                          {media && covers(readRule, media) ? (
                            <Thumb value={r[media]} />
                          ) : null}
                          <span className="max-w-[28rem] truncate font-medium">
                            {primary && r[primary.name] ? (
                              String(r[primary.name])
                            ) : (
                              <span className="text-muted italic">
                                Sem {primary?.name ?? "título"}
                              </span>
                            )}
                          </span>
                        </div>
                      </Table.Cell>
                      {extra.map((a) => (
                        <Table.Cell key={a.name}>
                          <span className="block max-w-56 truncate">
                            {cell(a, r[a.name])}
                          </span>
                        </Table.Cell>
                      ))}
                      {dp ? (
                        <Table.Cell>
                          <StatusBadge status={r.status} />
                        </Table.Cell>
                      ) : null}
                      <Table.Cell>
                        {r.createdBy ? (
                          <span className="inline-flex max-w-40 items-center gap-1.5 truncate text-foreground/80">
                            <UserRound
                              size={13}
                              className="shrink-0 text-muted"
                            />
                            {fullName(r.createdBy)}
                          </span>
                        ) : (
                          <span className="text-muted/60">—</span>
                        )}
                      </Table.Cell>
                      <Table.Cell className="text-right text-muted">
                        <span
                          title={new Date(r.updatedAt).toLocaleString("pt-PT")}
                        >
                          {relativeTime(r.updatedAt)}
                        </span>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>

          <div className="mt-4 flex items-center justify-between text-[13px] text-muted">
            <span className="tabular-nums">
              {from}–{to} de {pagination.total}
            </span>
            {pagination.pageCount > 1 ? (
              <div className="flex items-center gap-1">
                <IconButton
                  label="Página anterior"
                  icon={ChevronLeft}
                  onPress={() => go(page - 1)}
                  isDisabled={page <= 1}
                />
                <span className="px-2 tabular-nums">
                  {page} / {pagination.pageCount}
                </span>
                <IconButton
                  label="Página seguinte"
                  icon={ChevronRight}
                  onPress={() => go(page + 1)}
                  isDisabled={page >= pagination.pageCount}
                />
              </div>
            ) : null}
          </div>
        </>
      )}
    </Page>
  );
}
