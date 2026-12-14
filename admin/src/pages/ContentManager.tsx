import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { Button, Chip, SearchField, Spinner, Table } from "@heroui/react";
import { PageHeader } from "../components/Layout";
import { api } from "../lib/api";
import { notifyError } from "../lib/errors";
import { dateTime, mainField } from "../lib/format";
import type { ContentType, Entry, EntryStatus, Pagination } from "../lib/types";

export function StatusChip({ status }: { status?: EntryStatus }) {
  if (!status) return null;
  const color = status === "published" ? "success" : status === "modified" ? "warning" : "default";
  const label = status === "published" ? "Publicado" : status === "modified" ? "Modificado" : "Rascunho";
  return (
    <Chip size="sm" color={color} variant="soft">
      {label}
    </Chip>
  );
}

// lista de modelos (entrada do Content Manager)
export function ContentManagerIndexPage() {
  const [types, setTypes] = useState<ContentType[] | null>(null);
  useEffect(() => {
    api.contentTypes().then(setTypes).catch(notifyError);
  }, []);
  if (!types) return <Spinner />;
  const collections = types.filter((t) => t.definition.kind === "collectionType");
  const singles = types.filter((t) => t.definition.kind === "singleType");
  const group = (title: string, list: ContentType[]) => (
    <div className="mb-6">
      <h2 className="mb-2 text-sm font-semibold uppercase text-muted">{title}</h2>
      {list.length === 0 ? (
        <p className="text-sm text-muted">Nenhum.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {list.map((t) => (
            <Link key={t.uid} to="/content-manager/$uid" params={{ uid: t.uid }}>
              <Button variant="secondary">{t.definition.displayName}</Button>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
  return (
    <>
      <PageHeader title="Content Manager" description="Escolha um modelo." />
      {group("Collection types", collections)}
      {group("Single types", singles)}
    </>
  );
}

export function ContentListPage() {
  const { uid } = useParams({ from: "/layout/content-manager/$uid" });
  const navigate = useNavigate();
  const [ct, setCt] = useState<ContentType | null>(null);
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    setCt(null);
    setRows(null);
    setPage(1);
    setSearch("");
    setQuery("");
    api.contentType(uid).then(setCt).catch(notifyError);
  }, [uid]);

  const field = useMemo(() => (ct ? mainField(ct.definition) : null), [ct]);

  useEffect(() => {
    if (!ct) return;
    const params: Record<string, unknown> = { pagination: { page, pageSize: 20 }, sort: "updatedAt:desc" };
    if (query && field) params.filters = { [field]: { $containsi: query } };
    api
      .entries(uid, params)
      .then((r) => {
        // um single type tem no máximo um documento: abrir directamente
        if (ct.definition.kind === "singleType") {
          navigate({
            to: "/content-manager/$uid/$documentId",
            params: { uid, documentId: r.data[0]?.documentId ?? "new" },
            replace: true,
          });
          return;
        }
        setRows(r.data);
        setPagination(r.pagination);
      })
      .catch(notifyError);
  }, [ct, uid, page, query, field, navigate]);

  if (!ct) return <Spinner />;
  const def = ct.definition;
  const columns = def.attributes
    .filter((a) => a.type !== "relation" && a.type !== "password" && a.type !== "json" && a.type !== "richtext")
    .slice(0, 4);

  return (
    <>
      <PageHeader
        title={def.displayName}
        description={pagination ? `${pagination.total} documento(s)` : undefined}
        actions={
          <Link to="/content-manager/$uid/$documentId" params={{ uid, documentId: "new" }}>
            <Button>Nova entrada</Button>
          </Link>
        }
      />
      {field ? (
        <div className="mb-4 max-w-sm">
          <SearchField
            value={search}
            onChange={setSearch}
            onSubmit={() => {
              setPage(1);
              setQuery(search.trim());
            }}
            onClear={() => {
              setSearch("");
              setQuery("");
            }}
            aria-label="Pesquisar"
          >
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder={`Pesquisar em ${field}…`} />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
        </div>
      ) : null}
      {rows === null ? (
        <Spinner />
      ) : (
        <Table>
          <Table.ScrollContainer>
            <Table.Content aria-label={def.displayName}>
              <Table.Header>
                <Table.Column isRowHeader>ID</Table.Column>
                {columns.map((c) => (
                  <Table.Column key={c.name}>{c.name}</Table.Column>
                ))}
                <Table.Column>Actualizado</Table.Column>
                {def.draftAndPublish !== false ? <Table.Column>Estado</Table.Column> : null}
              </Table.Header>
              <Table.Body renderEmptyState={() => <p className="p-4 text-center text-muted">Sem entradas.</p>}>
                {rows.map((r) => (
                  <Table.Row key={r.documentId}>
                    <Table.Cell>
                      <Link
                        to="/content-manager/$uid/$documentId"
                        params={{ uid, documentId: r.documentId }}
                        className="font-medium hover:underline"
                      >
                        {r.id}
                      </Link>
                    </Table.Cell>
                    {columns.map((c) => (
                      <Table.Cell key={c.name}>
                        <span className="line-clamp-1 max-w-64">{r[c.name] == null ? "—" : String(r[c.name])}</span>
                      </Table.Cell>
                    ))}
                    <Table.Cell>{dateTime(r.updatedAt)}</Table.Cell>
                    {def.draftAndPublish !== false ? (
                      <Table.Cell>
                        <StatusChip status={r.status} />
                      </Table.Cell>
                    ) : null}
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      )}
      {pagination && pagination.pageCount > 1 ? (
        <div className="mt-4 flex items-center gap-2">
          <Button size="sm" variant="secondary" isDisabled={page <= 1} onPress={() => setPage(page - 1)}>
            Anterior
          </Button>
          <span className="text-sm">
            Página {pagination.page} de {pagination.pageCount}
          </span>
          <Button size="sm" variant="secondary" isDisabled={page >= pagination.pageCount} onPress={() => setPage(page + 1)}>
            Seguinte
          </Button>
        </div>
      ) : null}
    </>
  );
}
