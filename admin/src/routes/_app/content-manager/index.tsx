import { Link, createFileRoute, getRouteApi } from "@tanstack/react-router";
import { Button } from "@heroui/react";
import { Blocks, FileText, Lock } from "lucide-react";
import { Page } from "../../../components/AppShell";
import { EmptyState } from "../../../components/ui";
import { isSuperAdmin } from "../../../lib/session";

const parent = getRouteApi("/_app/content-manager");
const app = getRouteApi("/_app");

export const Route = createFileRoute("/_app/content-manager/")({
  component: ManagerIndex,
});

function ManagerIndex() {
  const { types, total } = parent.useLoaderData();
  const { me } = app.useRouteContext();
  return (
    <Page>
      <div className="pt-16">
        {types.length === 0 && total > 0 ? (
          <EmptyState
            icon={Lock}
            title="Sem acesso a conteúdos"
            description="O seu papel ainda não dá acesso a nenhum modelo. Peça a um super admin que lhe atribua permissões."
          />
        ) : types.length === 0 ? (
          <EmptyState
            icon={Blocks}
            title="Ainda não há modelos"
            description={
              isSuperAdmin(me)
                ? "Crie um modelo no Content-Type Builder para começar a escrever conteúdo."
                : "Um super admin tem de criar os modelos antes de poder escrever conteúdo."
            }
            action={
              isSuperAdmin(me) ? (
                <Link to="/content-types/$uid" params={{ uid: "new" }}>
                  <Button>Criar modelo</Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <EmptyState icon={FileText} title="Escolha um modelo" description="Seleccione um modelo na lista para ver e editar as entradas." />
        )}
      </div>
    </Page>
  );
}
