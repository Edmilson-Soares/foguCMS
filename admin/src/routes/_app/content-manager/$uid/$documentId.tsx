import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, redirect, useBlocker, useNavigate, useRouter } from "@tanstack/react-router";
import { Button, Kbd, Modal, toast } from "@heroui/react";
import { CloudUpload, CloudOff, Lock, RotateCcw, Trash2 } from "lucide-react";
import { Page } from "../../../../components/AppShell";
import { EntryField, fromForm, isWide, toForm } from "../../../../components/entry/EntryFields";
import { CopyButton, PageHeader, StatusBadge } from "../../../../components/ui";
import { api } from "../../../../lib/api";
import { describe, fieldErrors } from "../../../../lib/errors";
import { dateTime, entryLabel, relativeTime } from "../../../../lib/format";
import { can, covers, fullName } from "../../../../lib/session";

export const Route = createFileRoute("/_app/content-manager/$uid/$documentId")({
  beforeLoad: ({ context, params }) => {
    // sem permissão para criar, "nova entrada" volta à lista
    if (params.documentId === "new" && !can(context.permissions, "create", params.uid)) {
      throw redirect({ to: "/content-manager/$uid", params: { uid: params.uid } });
    }
  },
  loader: async ({ params }) => {
    const [ct, entry] = await Promise.all([
      api.contentType(params.uid),
      params.documentId === "new" ? Promise.resolve(null) : api.entry(params.uid, params.documentId),
    ]);
    return { ct, entry };
  },
  component: EntryRoute,
});

function EntryRoute() {
  const { documentId } = Route.useParams();
  return <EntryEditor key={documentId} />;
}

type Values = Record<string, unknown>;

function EntryEditor() {
  const { uid, documentId } = Route.useParams();
  const { ct, entry } = Route.useLoaderData();
  const { me, permissions } = Route.useRouteContext();
  const navigate = useNavigate();
  const router = useRouter();
  const def = ct.definition;
  const isNew = documentId === "new";
  const dp = def.draftAndPublish !== false;
  const isSingle = def.kind === "singleType";

  // permissões do papel; com ownOnly, só nos documentos que o próprio criou
  const own = isNew || (entry?.createdBy?.id ?? null) === me.id;
  const allowed = (action: "read" | "create" | "update" | "delete" | "publish") => {
    const r = can(permissions, action, uid);
    return r && (!r.ownOnly || own) ? r : null;
  };
  const readRule = allowed("read");
  const writeRule = isNew ? allowed("create") : allowed("update");
  const canPublish = !!allowed("publish");
  const canDelete = !!allowed("delete");
  const canWrite = !!writeRule;
  // campos visíveis: os que o papel lê (ou, numa entrada nova, os que pode criar)
  const shown = def.attributes.filter((a) => covers(readRule, a.name) || (isNew && covers(writeRule, a.name)));
  const editable = (name: string) => covers(writeRule, name);
  const restricted = shown.some((a) => !editable(a.name));

  const initial = useMemo(() => {
    const v: Values = {};
    for (const a of def.attributes) v[a.name] = toForm(a, entry ? entry[a.name] : a.default);
    return v;
  }, [def, entry]);

  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => setValues(initial), [initial]);

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  useBlocker({
    shouldBlockFn: () => dirty && !leaving && !window.confirm("Há alterações por guardar. Sair mesmo assim?"),
    enableBeforeUnload: () => dirty && !leaving,
  });

  const payload = (): Values | null => {
    const out: Values = {};
    const errs: Record<string, string> = {};
    for (const a of def.attributes) {
      if (a.type === "relation" && a.mappedBy) continue;
      // campos fora da permissão não se enviam (o servidor também os ignora)
      if (!editable(a.name)) continue;
      const r = fromForm(a, values[a.name]);
      if (r.error) errs[a.name] = r.error;
      else if (r.value !== undefined) out[a.name] = r.value;
    }
    setErrors(errs);
    return Object.keys(errs).length > 0 ? null : out;
  };

  const save = useCallback(async () => {
    const data = payload();
    if (!data) return;
    setBusy("save");
    try {
      if (isNew) {
        const e = await api.createEntry(uid, data);
        setLeaving(true);
        toast.success(dp ? "Rascunho criado" : "Entrada criada");
        await router.invalidate();
        await navigate({ to: "/content-manager/$uid/$documentId", params: { uid, documentId: e.documentId }, replace: true });
      } else {
        await api.updateEntry(uid, documentId, data);
        toast.success(dp ? "Rascunho guardado" : "Guardado");
        setErrors({});
        await router.invalidate();
      }
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.danger(describe(e));
    } finally {
      setBusy(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, isNew, uid, documentId]);

  // Ctrl/⌘+S guarda
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!busy && canWrite) void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save, busy, canWrite]);

  const act = async (action: "publish" | "unpublish" | "discard") => {
    if (dirty && action === "publish") {
      toast.warning("Guarde as alterações antes de publicar");
      return;
    }
    setBusy(action);
    try {
      await api.action(uid, documentId, action);
      toast.success(action === "publish" ? "Publicado" : action === "unpublish" ? "Removido da publicação" : "Alterações descartadas");
      setErrors({});
      await router.invalidate();
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.danger(describe(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("delete");
    try {
      await api.deleteEntry(uid, documentId);
      setLeaving(true);
      toast.success("Entrada apagada");
      await router.invalidate();
      await navigate(isSingle ? { to: "/content-manager" } : { to: "/content-manager/$uid", params: { uid } });
    } catch (e) {
      toast.danger(describe(e));
    } finally {
      setBusy(null);
      setConfirmDelete(false);
    }
  };

  const set = (name: string) => (v: unknown) => setValues((prev) => ({ ...prev, [name]: v }));
  const title = isNew ? (isSingle ? def.displayName : "Nova entrada") : entry ? entryLabel(def, entry) : def.displayName;
  const status = entry?.status;

  return (
    <Page wide>
      <PageHeader
        crumbs={[
          { label: "Content Manager", to: "/content-manager" },
          ...(isSingle ? [] : [{ label: def.displayName, to: "/content-manager/$uid", params: { uid } }]),
          { label: isNew ? "Nova" : `#${entry?.id}` },
        ]}
        title={title}
        badge={
          <>
            {dp && entry ? <StatusBadge status={status} /> : null}
            {dirty ? <span className="text-[12px] text-muted">· alterações por guardar</span> : null}
          </>
        }
        actions={
          canWrite ? (
            <Button onPress={save} isPending={busy === "save"} isDisabled={!!busy || (!dirty && !isNew)}>
              {dp ? "Guardar rascunho" : "Guardar"}
              <Kbd className="ml-1 hidden bg-white/15 text-[10px] text-current sm:inline-flex">Ctrl S</Kbd>
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-default px-3 py-1.5 text-[12.5px] text-muted">
              <Lock size={13} /> Só leitura
            </span>
          )
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_300px]">
        <div className="rounded-[14px] bg-surface p-6 shadow-surface">
          {restricted && canWrite ? (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-surface-secondary px-3.5 py-2.5 text-[13px] text-muted">
              <Lock size={14} className="mt-0.5 shrink-0" />
              <span>O seu papel só deixa alterar alguns campos; os outros aparecem só para leitura.</span>
            </div>
          ) : null}
          {shown.length === 0 ? (
            <p className="text-sm text-muted">
              {def.attributes.length === 0 ? "Este modelo ainda não tem campos." : "O seu papel não dá acesso a nenhum campo deste modelo."}
            </p>
          ) : (
            <div className="grid gap-x-5 gap-y-6 md:grid-cols-2">
              {shown.map((a) => (
                <div key={a.name} className={isWide(a) ? "md:col-span-2" : undefined}>
                  <EntryField attr={a} value={values[a.name]} onChange={set(a.name)} error={errors[a.name]} isNew={isNew} readOnly={!editable(a.name)} />
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          {dp && (canPublish || (canWrite && status === "modified")) ? (
            <div className="rounded-[14px] bg-surface p-5 shadow-surface">
              <h2 className="text-[14px] font-semibold">Publicação</h2>
              <p className="mt-1 text-[13px] text-muted">
                {isNew
                  ? "Guarde o rascunho para poder publicar."
                  : status === "published"
                    ? "A versão publicada coincide com o rascunho."
                    : status === "modified"
                      ? "O rascunho tem alterações que ainda não estão publicadas."
                      : "Ainda não publicado: não aparece na API pública."}
              </p>
              <div className="mt-4 flex flex-col gap-2">
                {canPublish ? (
                  <Button fullWidth onPress={() => act("publish")} isPending={busy === "publish"} isDisabled={isNew || !!busy || status === "published"}>
                    <CloudUpload size={15} /> {status === "modified" ? "Publicar alterações" : "Publicar"}
                  </Button>
                ) : null}
                {status === "modified" && canWrite ? (
                  <Button fullWidth variant="secondary" onPress={() => act("discard")} isPending={busy === "discard"} isDisabled={!!busy}>
                    <RotateCcw size={15} /> Descartar alterações
                  </Button>
                ) : null}
                {status && status !== "draft" && canPublish ? (
                  <Button fullWidth variant="tertiary" onPress={() => act("unpublish")} isPending={busy === "unpublish"} isDisabled={!!busy}>
                    <CloudOff size={15} /> Despublicar
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          {entry ? (
            <div className="rounded-[14px] bg-surface p-5 shadow-surface">
              <h2 className="mb-3 text-[14px] font-semibold">Informação</h2>
              <dl className="flex flex-col gap-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted">documentId</dt>
                  <dd className="flex min-w-0 items-center gap-0.5">
                    <code className="truncate font-mono text-[11.5px]">{entry.documentId.slice(0, 13)}…</code>
                    <CopyButton value={entry.documentId} label="Copiar documentId" />
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Criado</dt>
                  <dd title={dateTime(entry.createdAt)}>{relativeTime(entry.createdAt)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Criado por</dt>
                  <dd className="truncate">{entry.createdBy ? fullName(entry.createdBy) : <span className="text-muted">—</span>}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Actualizado</dt>
                  <dd title={dateTime(entry.updatedAt)}>{relativeTime(entry.updatedAt)}</dd>
                </div>
              </dl>
            </div>
          ) : null}

          {entry && canDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex items-center justify-center gap-2 rounded-[14px] px-4 py-2.5 text-[13px] text-danger transition-colors hover:bg-danger/[0.07]"
            >
              <Trash2 size={14} /> Apagar entrada
            </button>
          ) : null}
        </aside>
      </div>

      <Modal.Backdrop isOpen={confirmDelete} onOpenChange={setConfirmDelete}>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-[420px]">
            <Modal.Header>
              <Modal.Icon className="bg-danger/10 text-danger">
                <Trash2 size={18} />
              </Modal.Icon>
              <Modal.Heading>Apagar “{title}”?</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="text-sm text-muted">O rascunho e a versão publicada são apagados. Esta acção não pode ser desfeita.</p>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="tertiary" slot="close">
                Cancelar
              </Button>
              <Button variant="danger" onPress={remove} isPending={busy === "delete"}>
                Apagar
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Page>
  );
}
