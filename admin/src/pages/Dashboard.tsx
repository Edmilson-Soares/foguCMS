import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Card, Chip, Spinner, Table } from "@heroui/react";
import { PageHeader } from "../components/Layout";
import { api } from "../lib/api";
import { notifyError } from "../lib/errors";
import type { Dashboard } from "../lib/types";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="min-w-44 flex-1">
      <Card.Header>
        <Card.Description>{label}</Card.Description>
        <Card.Title className="text-3xl">{value}</Card.Title>
      </Card.Header>
    </Card>
  );
}

export function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);

  useEffect(() => {
    api.dashboard().then(setData).catch(notifyError);
  }, []);

  if (!data) return <Spinner />;

  return (
    <>
      <PageHeader title="Dashboard" description="Estado dos conteúdos" />
      <div className="mb-8 flex flex-wrap gap-4">
        <Stat label="Documentos" value={data.totals.documents} />
        <Stat label="Publicados" value={data.totals.published} />
        <Stat label="Rascunhos" value={data.totals.drafts} />
        <Stat label="Modelos" value={data.contentTypes.length} />
      </div>
      <Table>
        <Table.ScrollContainer>
          <Table.Content aria-label="Modelos">
            <Table.Header>
              <Table.Column isRowHeader>Modelo</Table.Column>
              <Table.Column>Tipo</Table.Column>
              <Table.Column>Documentos</Table.Column>
              <Table.Column>Publicados</Table.Column>
              <Table.Column>Rascunhos</Table.Column>
            </Table.Header>
            <Table.Body>
              {data.contentTypes.map((t) => (
                <Table.Row key={t.uid}>
                  <Table.Cell>
                    <Link to="/content-manager/$uid" params={{ uid: t.uid }} className="font-medium hover:underline">
                      {t.displayName}
                    </Link>
                  </Table.Cell>
                  <Table.Cell>
                    <Chip size="sm">{t.kind === "singleType" ? "Single" : "Collection"}</Chip>
                  </Table.Cell>
                  <Table.Cell>{t.counts.documents}</Table.Cell>
                  <Table.Cell>{t.counts.published}</Table.Cell>
                  <Table.Cell>{t.draftAndPublish ? t.counts.drafts : "—"}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    </>
  );
}
