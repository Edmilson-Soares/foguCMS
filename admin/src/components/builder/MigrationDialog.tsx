import { Button, Modal } from "@heroui/react";
import { DatabaseZap, TriangleAlert } from "lucide-react";
import type { Plan } from "../../lib/types";

// realce mínimo de SQL: palavras-chave, identificadores entre aspas e strings
const KEYWORDS =
  /\b(CREATE|ALTER|DROP|TABLE|INDEX|UNIQUE|ADD|COLUMN|TYPE|USING|ON|WHERE|IS|NOT|NULL|PRIMARY|KEY|REFERENCES|DELETE|CASCADE|SET|DEFAULT|CONSTRAINT|FOREIGN|INSERT|INTO|SELECT|FROM|UPDATE|AND|OR|RESTRICT|IF|EXISTS|RENAME|TO)\b/g;

function highlight(sql: string) {
  const parts = sql.split(/("[^"]*"|'[^']*')/g);
  return parts.map((p, i) => {
    if (p.startsWith('"'))
      return (
        <span key={i} className="text-sky-600 dark:text-sky-400">
          {p}
        </span>
      );
    if (p.startsWith("'"))
      return (
        <span key={i} className="text-emerald-700 dark:text-emerald-400">
          {p}
        </span>
      );
    const chunks = p.split(KEYWORDS);
    return chunks.map((c, j) =>
      j % 2 === 1 ? (
        <span key={`${i}-${j}`} className="font-medium text-ember-600 dark:text-ember-400">
          {c}
        </span>
      ) : (
        c
      ),
    );
  });
}

export function MigrationDialog({
  plan,
  isNew,
  pending,
  onClose,
  onApply,
}: {
  plan: Plan | null;
  isNew: boolean;
  pending: boolean;
  onClose: () => void;
  onApply: () => void;
}) {
  const destructive = (plan?.destructive.length ?? 0) > 0;
  const n = plan?.statements.length ?? 0;
  return (
    <Modal.Backdrop isOpen={plan !== null} onOpenChange={(o) => !o && onClose()}>
      <Modal.Container size="lg" scroll="inside">
        <Modal.Dialog className="sm:max-w-[760px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <div className="flex items-center gap-3">
              <span
                className={`flex size-10 items-center justify-center rounded-xl ${destructive ? "bg-danger/10 text-danger" : "bg-ember-500/10 text-ember-600 dark:text-ember-400"}`}
              >
                {destructive ? <TriangleAlert size={19} /> : <DatabaseZap size={19} />}
              </span>
              <div>
                <Modal.Heading>Rever migração</Modal.Heading>
                <p className="text-[13px] text-muted">
                  {n === 0 ? "Só a definição muda; a base de dados fica igual." : `${n} ${n === 1 ? "instrução" : "instruções"} SQL, numa única transacção.`}
                </p>
              </div>
            </div>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            {destructive ? (
              <div className="rounded-xl bg-danger/[0.07] p-4 ring-1 ring-danger/20">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-danger">
                  <TriangleAlert size={15} /> Esta alteração apaga ou converte dados
                </div>
                <ul className="mt-2 flex flex-col gap-1 text-[13px]">
                  {plan!.destructive.map((d, i) => (
                    <li key={i} className="flex gap-2">
                      <code className="shrink-0 font-mono text-[12px] text-foreground/80">{d.path}</code>
                      <span className="text-muted">{d.message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {n > 0 ? (
              <div className="overflow-hidden rounded-xl bg-surface-secondary ring-1 ring-separator">
                <div className="flex items-center justify-between border-b border-separator px-4 py-2 text-[11.5px] text-muted">
                  <span className="font-medium tracking-wide uppercase">PostgreSQL</span>
                  <span className="font-mono">{plan?.uid}</span>
                </div>
                <ol className="max-h-[46vh] overflow-auto py-2 font-mono text-[12px] leading-relaxed">
                  {plan!.statements.map((s, i) => (
                    <li key={i} className="flex gap-4 px-4 py-1 hover:bg-default/40">
                      <span className="w-5 shrink-0 text-right text-muted/60 select-none">{i + 1}</span>
                      <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] [word-break:normal]">{highlight(s)};</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" slot="close">
              Cancelar
            </Button>
            <Button variant={destructive ? "danger" : "primary"} onPress={onApply} isPending={pending}>
              {destructive ? "Aplicar e perder dados" : isNew ? "Criar modelo" : "Aplicar alterações"}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
