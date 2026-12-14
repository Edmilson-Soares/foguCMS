import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import {
  Button,
  Card,
  Checkbox,
  Description,
  FieldError,
  Input,
  Label,
  ListBox,
  Modal,
  Select,
  Spinner,
  Switch,
  TextArea,
  TextField,
  toast,
} from "@heroui/react";
import { PageHeader } from "../components/Layout";
import { api } from "../lib/api";
import { describe, fieldErrors, notifyError } from "../lib/errors";
import { dateTime, entryLabel, isToOne } from "../lib/format";
import type { Attribute, ContentType, Definition, Entry } from "../lib/types";
import { StatusChip } from "./ContentManager";

type Values = Record<string, unknown>;

// valor de formulário (texto) a partir do valor da API
function toForm(a: Attribute, v: unknown): unknown {
  if (a.type === "relation") {
    if (isToOne(a)) return (v as Entry | null)?.documentId ?? "";
    return Array.isArray(v) ? (v as Entry[]).map((e) => e.documentId) : [];
  }
  if (a.type === "boolean") return v === true;
  if (a.type === "json") return v == null ? "" : JSON.stringify(v, null, 2);
  if (a.type === "datetime" && typeof v === "string") {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return v;
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }
  if (a.type === "password") return "";
  return v == null ? "" : String(v);
}

// valor para a API; undefined = não enviar
function fromForm(a: Attribute, v: unknown): { value?: unknown; error?: string } {
  if (a.type === "relation") return { value: isToOne(a) ? (v ? v : null) : v };
  if (a.type === "boolean") return { value: !!v };
  const s = String(v ?? "");
  if (a.type === "password") return s === "" ? {} : { value: s };
  if (s.trim() === "") return { value: null };
  switch (a.type) {
    case "integer":
    case "biginteger":
      return /^-?\d+$/.test(s.trim()) ? { value: Number(s) } : { error: "número inteiro" };
    case "float":
      return Number.isFinite(Number(s)) ? { value: Number(s) } : { error: "número" };
    case "decimal":
      return { value: s.trim() };
    case "datetime":
      return Number.isNaN(new Date(s).getTime()) ? { error: "data inválida" } : { value: new Date(s).toISOString() };
    case "json":
      try {
        return { value: JSON.parse(s) };
      } catch {
        return { error: "JSON inválido" };
      }
    default:
      return { value: s };
  }
}

function RelationField({
  attr,
  value,
  onChange,
  error,
}: {
  attr: Attribute;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
}) {
  const [options, setOptions] = useState<Entry[] | null>(null);
  const [target, setTarget] = useState<Definition | undefined>();

  useEffect(() => {
    if (!attr.target) return;
    api
      .contentType(attr.target)
      .then((ct) => setTarget(ct.definition))
      .catch(() => undefined);
    api
      .entries(attr.target, { pagination: { pageSize: 100 }, sort: "updatedAt:desc" })
      .then((r) => setOptions(r.data))
      .catch(notifyError);
  }, [attr.target]);

  if (attr.mappedBy) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">{attr.name}</span>
        <span className="text-xs text-muted">
          Lado inverso de {attr.target}.{attr.mappedBy}: altere-o no outro modelo.
        </span>
      </div>
    );
  }
  if (!options) return <Spinner size="sm" />;

  if (isToOne(attr)) {
    const items = [
      { documentId: "", label: "(nenhum)" },
      ...options.map((o) => ({ documentId: o.documentId, label: entryLabel(target, o) })),
    ];
    return (
      <Select value={(value as string) || ""} onChange={(k) => onChange(k == null ? "" : String(k))} isInvalid={!!error}>
        <Label>{attr.name}</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {items.map((o) => (
              <ListBox.Item key={o.documentId || "none"} id={o.documentId} textValue={o.label}>
                {o.label}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
        <Description>{attr.target}</Description>
        {error ? <FieldError>{error}</FieldError> : null}
      </Select>
    );
  }

  const selected = new Set((value as string[]) ?? []);
  const toggle = (id: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    onChange([...next]);
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">
        {attr.name} <span className="text-xs text-muted">({attr.target})</span>
      </legend>
      {options.length === 0 ? <span className="text-sm text-muted">Sem entradas em {attr.target}.</span> : null}
      <div className="flex max-h-48 flex-col gap-1 overflow-auto">
        {options.map((o) => (
          <Checkbox key={o.documentId} isSelected={selected.has(o.documentId)} onChange={(on) => toggle(o.documentId, on)}>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>{entryLabel(target, o)}</Label>
            </Checkbox.Content>
          </Checkbox>
        ))}
      </div>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </fieldset>
  );
}

function ScalarField({
  attr,
  value,
  onChange,
  error,
  isNew,
}: {
  attr: Attribute;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
  isNew: boolean;
}) {
  if (attr.type === "boolean") {
    return (
      <Switch isSelected={!!value} onChange={onChange}>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Switch.Content>
          <Label>{attr.name}</Label>
        </Switch.Content>
      </Switch>
    );
  }
  if (attr.type === "enumeration") {
    const items = ["", ...(attr.enum ?? [])];
    return (
      <Select
        value={(value as string) || ""}
        onChange={(k) => onChange(k == null ? "" : String(k))}
        isInvalid={!!error}
        isRequired={attr.required}
      >
        <Label>{attr.name}</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {items.map((o) => (
              <ListBox.Item key={o || "none"} id={o} textValue={o || "(nenhum)"}>
                {o || "(nenhum)"}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
        {error ? <FieldError>{error}</FieldError> : null}
      </Select>
    );
  }
  const multiline = attr.type === "text" || attr.type === "richtext" || attr.type === "json";
  const inputType: Record<string, string> = {
    email: "email",
    password: "password",
    date: "date",
    datetime: "datetime-local",
    time: "time",
    integer: "number",
    biginteger: "text",
    float: "number",
  };
  const hint =
    attr.type === "uid" && attr.targetField
      ? `Gerado de "${attr.targetField}" se ficar vazio.`
      : attr.type === "richtext"
        ? "Markdown."
        : attr.type === "password"
          ? isNew
            ? "Guardada com hash."
            : "Deixe vazio para manter a actual."
          : undefined;
  return (
    <TextField
      value={String(value ?? "")}
      onChange={onChange}
      isInvalid={!!error}
      isRequired={attr.required}
      type={multiline ? undefined : (inputType[attr.type] ?? "text")}
    >
      <Label>{attr.name}</Label>
      {multiline ? (
        <TextArea rows={attr.type === "text" ? 3 : 10} className={attr.type === "json" ? "font-mono text-xs" : undefined} />
      ) : (
        <Input step={attr.type === "float" ? "any" : undefined} />
      )}
      {hint ? <Description>{hint}</Description> : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </TextField>
  );
}

export function EntryEditorPage() {
  const { uid, documentId } = useParams({ from: "/layout/content-manager/$uid/$documentId" });
  const navigate = useNavigate();
  const isNew = documentId === "new";
  const [ct, setCt] = useState<ContentType | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = async () => {
    try {
      const t = await api.contentType(uid);
      setCt(t);
      const e = isNew ? null : await api.entry(uid, documentId);
      setEntry(e);
      const v: Values = {};
      for (const a of t.definition.attributes) v[a.name] = toForm(a, e ? e[a.name] : a.default);
      setValues(v);
      setErrors({});
    } catch (err) {
      notifyError(err);
    }
  };

  useEffect(() => {
    setCt(null);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, documentId]);

  if (!ct) return <Spinner />;
  const def = ct.definition;
  const draftAndPublish = def.draftAndPublish !== false;
  const isSingle = def.kind === "singleType";
  const backTo = isSingle ? "/content-manager" : "/content-manager/$uid";

  const payload = (): Values | null => {
    const out: Values = {};
    const errs: Record<string, string> = {};
    for (const a of def.attributes) {
      if (a.type === "relation" && a.mappedBy) continue;
      const r = fromForm(a, values[a.name]);
      if (r.error) errs[a.name] = r.error;
      else if (r.value !== undefined) out[a.name] = r.value;
    }
    setErrors(errs);
    return Object.keys(errs).length > 0 ? null : out;
  };

  const save = async () => {
    const data = payload();
    if (!data) return;
    setBusy("save");
    try {
      if (isNew) {
        const e = await api.createEntry(uid, data);
        toast.success("Entrada criada");
        navigate({ to: "/content-manager/$uid/$documentId", params: { uid, documentId: e.documentId }, replace: true });
      } else {
        await api.updateEntry(uid, documentId, data);
        toast.success("Guardado");
        await load();
      }
    } catch (e) {
      setErrors(fieldErrors(e));
      notifyError(e);
    } finally {
      setBusy(null);
    }
  };

  const act = async (action: "publish" | "unpublish" | "discard") => {
    setBusy(action);
    try {
      await api.action(uid, documentId, action);
      toast.success(action === "publish" ? "Publicado" : action === "unpublish" ? "Despublicado" : "Rascunho descartado");
      await load();
    } catch (e) {
      setErrors(fieldErrors(e));
      notifyError(e);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("delete");
    try {
      await api.deleteEntry(uid, documentId);
      toast.success("Apagado");
      navigate(isSingle ? { to: "/content-manager" } : { to: "/content-manager/$uid", params: { uid } });
    } catch (e) {
      toast.danger(describe(e));
    } finally {
      setBusy(null);
      setConfirmDelete(false);
    }
  };

  const set = (name: string) => (v: unknown) => setValues((prev) => ({ ...prev, [name]: v }));

  return (
    <>
      <div className="mb-2 text-sm">
        <Link to={backTo} params={{ uid }} className="text-muted hover:underline">
          ← {def.displayName}
        </Link>
      </div>
      <PageHeader
        title={isNew ? `Nova entrada — ${def.displayName}` : entry ? entryLabel(def, entry) : def.displayName}
        description={entry ? entry.documentId : undefined}
        actions={
          <>
            <Button onPress={save} isPending={busy === "save"} isDisabled={!!busy}>
              Guardar
            </Button>
            {!isNew && draftAndPublish ? (
              <>
                <Button
                  variant="secondary"
                  onPress={() => act("publish")}
                  isPending={busy === "publish"}
                  isDisabled={!!busy || entry?.status === "published"}
                >
                  Publicar
                </Button>
                {entry?.status !== "draft" ? (
                  <Button variant="outline" onPress={() => act("unpublish")} isPending={busy === "unpublish"} isDisabled={!!busy}>
                    Despublicar
                  </Button>
                ) : null}
                {entry?.status === "modified" ? (
                  <Button variant="ghost" onPress={() => act("discard")} isPending={busy === "discard"} isDisabled={!!busy}>
                    Descartar alterações
                  </Button>
                ) : null}
              </>
            ) : null}
            {!isNew ? (
              <Button variant="danger-soft" onPress={() => setConfirmDelete(true)} isDisabled={!!busy}>
                Apagar
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <Card>
          <Card.Content className="flex flex-col gap-5">
            {def.attributes.length === 0 ? <p className="text-muted">Este modelo não tem campos.</p> : null}
            {def.attributes.map((a) =>
              a.type === "relation" ? (
                <RelationField key={a.name} attr={a} value={values[a.name]} onChange={set(a.name)} error={errors[a.name]} />
              ) : (
                <ScalarField key={a.name} attr={a} value={values[a.name]} onChange={set(a.name)} error={errors[a.name]} isNew={isNew} />
              ),
            )}
          </Card.Content>
        </Card>
        <Card className="h-fit">
          <Card.Header>
            <Card.Title>Informação</Card.Title>
          </Card.Header>
          <Card.Content className="flex flex-col gap-2 text-sm">
            {draftAndPublish ? (
              <div className="flex items-center justify-between">
                <span className="text-muted">Estado</span>
                {entry ? <StatusChip status={entry.status} /> : <span>novo</span>}
              </div>
            ) : null}
            <div className="flex justify-between gap-2">
              <span className="text-muted">Criado</span>
              <span>{dateTime(entry?.createdAt)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted">Actualizado</span>
              <span>{dateTime(entry?.updatedAt)}</span>
            </div>
            {entry?.publishedAt ? (
              <div className="flex justify-between gap-2">
                <span className="text-muted">Publicado</span>
                <span>{dateTime(entry?.publishedAt)}</span>
              </div>
            ) : null}
          </Card.Content>
        </Card>
      </div>

      <Modal.Backdrop isOpen={confirmDelete} onOpenChange={setConfirmDelete}>
        <Modal.Container>
          <Modal.Dialog>
            <Modal.Header>
              <Modal.Heading>Apagar esta entrada?</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p>O rascunho e a versão publicada são apagados.</p>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" slot="close">
                Cancelar
              </Button>
              <Button variant="danger" onPress={remove} isPending={busy === "delete"}>
                Apagar
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
