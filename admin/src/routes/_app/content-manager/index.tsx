import { Link, createFileRoute, getRouteApi } from "@tanstack/react-router";
import { Button } from "@heroui/react";
import { Blocks, FileText } from "lucide-react";
import { Page } from "../../../components/AppShell";
import { EmptyState } from "../../../components/ui";

const parent = getRouteApi("/_app/content-manager");

export const Route = createFileRoute("/_app/content-manager/")({
  component: ManagerIndex,
});

function ManagerIndex() {
  const { types } = parent.useLoaderData();
  return (
    <Page>
      <div className="pt-16">
        {types.length === 0 ? (
          <EmptyState
            icon={Blocks}
            title="Ainda não há modelos"
            description="Crie um modelo no Content-Type Builder para começar a escrever conteúdo."
            action={
              <Link to="/content-types/$uid" params={{ uid: "new" }}>
                <Button>Criar modelo</Button>
              </Link>
            }
          />
        ) : (
          <EmptyState icon={FileText} title="Escolha um modelo" description="Seleccione um modelo na lista para ver e editar as entradas." />
        )}
      </div>
    </Page>
  );
}
