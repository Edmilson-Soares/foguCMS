import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button, Chip, Spinner, Table } from "@heroui/react";
import { PageHeader } from "../components/Layout";
import { api } from "../lib/api";
import { notifyError } from "../lib/errors";
import type { ContentType } from "../lib/types";

export function ContentTypesPage() {
  const [types, setTypes] = useState<ContentType[] | null>(null);

  useEffect(() => {
    api.contentTypes().then(setTypes).catch(notifyError);
  }, []);

  return (
    <>
      <PageHeader
        title="Content-Type Builder"
        description="Modelos de conteúdo. Cada alteração gera uma migração, que é mostrada antes de ser aplicada."
        actions={
          <Link to="/content-types/$uid" params={{ uid: "new" }}>
            <Button>Novo modelo</Button>
          </Link>
        }
      />
      {types === null ? (
        <Spinner />
      ) : types.length === 0 ? (
        <p className="text-muted">Ainda não há modelos. Crie o primeiro.</p>
      ) : (
        <Table>
          <Table.ScrollContainer>
            <Table.Content aria-label="Modelos">
              <Table.Header>
                <Table.Column isRowHeader>Nome</Table.Column>
                <Table.Column>UID</Table.Column>
                <Table.Column>Tipo</Table.Column>
                <Table.Column>Campos</Table.Column>
                <Table.Column>Draft &amp; Publish</Table.Column>
              </Table.Header>
              <Table.Body>
                {types.map((t) => (
                  <Table.Row key={t.uid}>
                    <Table.Cell>
                      <Link to="/content-types/$uid" params={{ uid: t.uid }} className="font-medium hover:underline">
                        {t.definition.displayName}
                      </Link>
                    </Table.Cell>
                    <Table.Cell>
                      <code className="text-xs">{t.uid}</code>
                    </Table.Cell>
                    <Table.Cell>
                      <Chip size="sm">{t.definition.kind === "singleType" ? "Single" : "Collection"}</Chip>
                    </Table.Cell>
                    <Table.Cell>{t.definition.attributes.length}</Table.Cell>
                    <Table.Cell>{t.definition.draftAndPublish === false ? "não" : "sim"}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      )}
    </>
  );
}
