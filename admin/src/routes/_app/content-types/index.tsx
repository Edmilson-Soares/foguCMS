import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@heroui/react";
import { Blocks, Plus } from "lucide-react";
import { Page } from "../../../components/AppShell";
import { EmptyState } from "../../../components/ui";

export const Route = createFileRoute("/_app/content-types/")({
  component: () => (
    <Page>
      <div className="pt-16">
        <EmptyState
          icon={Blocks}
          title="Escolha ou crie um modelo"
          description="Cada alteração a um modelo gera uma migração SQL, que é mostrada para revisão antes de ser aplicada."
          action={
            <Link to="/content-types/$uid" params={{ uid: "new" }}>
              <Button>
                <Plus size={15} /> Novo modelo
              </Button>
            </Link>
          }
        />
      </div>
    </Page>
  ),
});
