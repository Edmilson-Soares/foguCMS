import { useEffect, useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { Alert, Button, Card, Checkbox, Input, Label, ListBox, Modal, Select, Spinner, Switch, TextField, toast } from "@heroui/react";
import { PageHeader } from "../components/Layout";
import { api, ApiError } from "../lib/api";
import { describe, notifyError } from "../lib/errors";
import { kebab, pluralize } from "../lib/format";
import { ATTRIBUTE_TYPES, RELATIONS, type Attribute, type ContentType, type Definition, type Plan } from "../lib/types";

const EMPTY: Definition = {
  kind: "collectionType",
  singularName: "",
  pluralName: "",
  displayName: "",
  draftAndPublish: true,
  attributes: [],
};

const TEXTUAL = ["string", "text", "richtext", "email", "password", "uid"];
const NUMERIC = ["integer", "biginteger", "float", "decimal"];

function Choice({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: string;
  options: readonly { id: string; label: string }[] | readonly string[];
  onChange: (v: string) => void;
  className?: string;
}) {
  const items = options.map((o) => (typeof o === "string" ? { id: o, label: o } : o));
  return (
    <Select className={className} value={value || null} onChange={(k) => k != null && onChange(String(k))}>
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {items.map((o) => (
            <ListBox.Item key={o.id} id={o.id} textValue={o.label}>
              {o.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

function num(v: string): number | undefined {
  if (v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function AttributeRow({
  attr,
  models,
  onChange,
  onRemove,
  onMove,
}: {
  attr: Attribute;
  models: ContentType[];
  onChange: (a: Attribute) => void;
  onRemove: () => void;
  onMove: (delta: number) => void;
}) {
  const set = (patch: Partial<Attribute>) => onChange({ ...attr, ...patch });
  return (
    <Card>
      <Card.Content className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <TextField className="w-48" value={attr.name} onChange={(v) => set({ name: v })} isRequired>
            <Label>Nome</Label>
            <Input placeholder="title" />
          </TextField>
          <Choice
            className="w-44"
            label="Tipo"
            value={attr.type}
            options={ATTRIBUTE_TYPES}
            onChange={(v) => set({ type: v as Attribute["type"] })}
          />
          {attr.type === "relation" ? (
            <>
              <Choice
                className="w-40"
                label="Relação"
                value={attr.relation ?? ""}
                options={RELATIONS}
                onChange={(v) => set({ relation: v as Attribute["relation"] })}
              />
              <Choice
                className="w-56"
                label="Modelo alvo"
                value={attr.target ?? ""}
                options={models.map((m) => ({ id: m.uid, label: m.definition.displayName }))}
                onChange={(v) => set({ target: v })}
              />
              <TextField className="w-40" value={attr.mappedBy ?? ""} onChange={(v) => set({ mappedBy: v || undefined })}>
                <Label>mappedBy</Label>
                <Input placeholder="(opcional)" />
              </TextField>
            </>
          ) : null}
          <div className="ml-auto flex gap-1">
            <Button size="sm" variant="ghost" onPress={() => onMove(-1)} aria-label="Subir">
              ↑
            </Button>
            <Button size="sm" variant="ghost" onPress={() => onMove(1)} aria-label="Descer">
              ↓
            </Button>
            <Button size="sm" variant="danger-soft" onPress={onRemove}>
              Remover
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          {attr.type !== "relation" ? (
            <>
              <Checkbox isSelected={!!attr.required} onChange={(v) => set({ required: v || undefined })}>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Checkbox.Content>
                  <Label>Obrigatório</Label>
                </Checkbox.Content>
              </Checkbox>
              <Checkbox isSelected={!!attr.unique} onChange={(v) => set({ unique: v || undefined })}>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Checkbox.Content>
                  <Label>Único</Label>
                </Checkbox.Content>
              </Checkbox>
            </>
          ) : null}
          <Checkbox isSelected={!!attr.private} onChange={(v) => set({ private: v || undefined })}>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>Privado</Label>
            </Checkbox.Content>
          </Checkbox>
          {TEXTUAL.includes(attr.type) && attr.type !== "uid" ? (
            <>
              <TextField className="w-28" value={attr.minLength?.toString() ?? ""} onChange={(v) => set({ minLength: num(v) })}>
                <Label>Mín. comp.</Label>
                <Input inputMode="numeric" />
              </TextField>
              <TextField className="w-28" value={attr.maxLength?.toString() ?? ""} onChange={(v) => set({ maxLength: num(v) })}>
                <Label>Máx. comp.</Label>
                <Input inputMode="numeric" />
              </TextField>
            </>
          ) : null}
          {NUMERIC.includes(attr.type) ? (
            <>
              <TextField className="w-28" value={attr.min?.toString() ?? ""} onChange={(v) => set({ min: num(v) })}>
                <Label>Mínimo</Label>
                <Input inputMode="decimal" />
              </TextField>
              <TextField className="w-28" value={attr.max?.toString() ?? ""} onChange={(v) => set({ max: num(v) })}>
                <Label>Máximo</Label>
                <Input inputMode="decimal" />
              </TextField>
            </>
          ) : null}
          {attr.type === "uid" ? (
            <TextField className="w-40" value={attr.targetField ?? ""} onChange={(v) => set({ targetField: v || undefined })}>
              <Label>Gerado de</Label>
              <Input placeholder="title" />
            </TextField>
          ) : null}
          {attr.type === "enumeration" ? (
            <TextField
              className="min-w-64 flex-1"
              value={(attr.enum ?? []).join(", ")}
              onChange={(v) =>
                set({
                  enum: v
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
            >
              <Label>Valores (separados por vírgula)</Label>
              <Input placeholder="news, opinion" />
            </TextField>
          ) : null}
          {attr.type === "relation" && (attr.relation === "manyToOne" || attr.relation === "oneToOne") && !attr.mappedBy ? (
            <Choice
              className="w-44"
              label="Ao apagar o alvo"
              value={attr.onDelete ?? "setNull"}
              options={["setNull", "restrict"]}
              onChange={(v) => set({ onDelete: v as Attribute["onDelete"] })}
            />
          ) : null}
        </div>
      </Card.Content>
    </Card>
  );
}

export function ContentTypeEditorPage() {
  const { uid } = useParams({ from: "/layout/content-types/$uid" });
  const navigate = useNavigate();
  const isNew = uid === "new";
  const [def, setDef] = useState<Definition | null>(isNew ? EMPTY : null);
  const [models, setModels] = useState<ContentType[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [autoNames, setAutoNames] = useState(isNew);

  useEffect(() => {
    api.contentTypes().then(setModels).catch(notifyError);
    if (isNew) {
      setDef(EMPTY);
      setAutoNames(true);
    } else {
      api
        .contentType(uid)
        .then((ct) => setDef(ct.definition))
        .catch(notifyError);
    }
    setPlan(null);
  }, [uid, isNew]);

  if (!def) return <Spinner />;

  const update = (patch: Partial<Definition>) => {
    setDef({ ...def, ...patch });
    setPlan(null);
  };

  const setDisplayName = (name: string) => {
    if (autoNames) {
      const singular = kebab(name);
      update({ displayName: name, singularName: singular, pluralName: pluralize(singular) });
    } else {
      update({ displayName: name });
    }
  };

  const setAttr = (i: number, a: Attribute) => update({ attributes: def.attributes.map((x, j) => (j === i ? a : x)) });
  const removeAttr = (i: number) => update({ attributes: def.attributes.filter((_, j) => j !== i) });
  const moveAttr = (i: number, delta: number) => {
    const j = i + delta;
    if (j < 0 || j >= def.attributes.length) return;
    const list = [...def.attributes];
    [list[i], list[j]] = [list[j], list[i]];
    update({ attributes: list });
  };

  // limpar opções que não se aplicam ao tipo escolhido antes de enviar
  const clean = (d: Definition): Definition => ({
    ...d,
    attributes: d.attributes.map((a) => {
      const out: Attribute = { name: a.name, type: a.type };
      if (a.private) out.private = true;
      if (a.type === "relation") {
        out.relation = a.relation;
        out.target = a.target;
        if (a.mappedBy) out.mappedBy = a.mappedBy;
        if (a.onDelete && !a.mappedBy && (a.relation === "manyToOne" || a.relation === "oneToOne")) out.onDelete = a.onDelete;
        return out;
      }
      if (a.required) out.required = true;
      if (a.unique) out.unique = true;
      if (TEXTUAL.includes(a.type)) {
        if (a.minLength !== undefined) out.minLength = a.minLength;
        if (a.maxLength !== undefined) out.maxLength = a.maxLength;
      }
      if (NUMERIC.includes(a.type)) {
        if (a.min !== undefined) out.min = a.min;
        if (a.max !== undefined) out.max = a.max;
      }
      if (a.type === "uid" && a.targetField) out.targetField = a.targetField;
      if (a.type === "enumeration") out.enum = a.enum ?? [];
      if (a.default !== undefined) out.default = a.default;
      if (a.description) out.description = a.description;
      return out;
    }),
  });

  const preview = async () => {
    setBusy(true);
    setPlanError(null);
    try {
      setPlan(await api.plan(clean(def), isNew ? undefined : uid));
    } catch (e) {
      setPlan(null);
      setPlanError(describe(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      if (isNew) {
        const r = await api.createContentType(clean(def));
        toast.success("Modelo criado");
        navigate({ to: "/content-types/$uid", params: { uid: r.uid } });
      } else {
        await api.updateContentType(uid, clean(def), plan.destructive.length > 0);
        toast.success("Modelo actualizado");
        setPlan(null);
      }
      setModels(await api.contentTypes());
    } catch (e) {
      if (e instanceof ApiError && e.name === "DestructiveChangeError") setPlan(null);
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.deleteContentType(uid);
      toast.success("Modelo apagado");
      navigate({ to: "/content-types" });
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  return (
    <>
      <PageHeader
        title={isNew ? "Novo modelo" : def.displayName}
        description={isNew ? "Defina o nome e os campos; veja a migração antes de aplicar." : uid}
        actions={
          !isNew ? (
            <Button variant="danger-soft" onPress={() => setConfirmDelete(true)}>
              Apagar modelo
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-6">
        <Card>
          <Card.Header>
            <Card.Title>Modelo</Card.Title>
          </Card.Header>
          <Card.Content>
            <div className="flex flex-wrap items-end gap-4">
              <TextField className="w-56" value={def.displayName} onChange={setDisplayName} isRequired>
                <Label>Nome a mostrar</Label>
                <Input placeholder="Article" />
              </TextField>
              <TextField
                className="w-48"
                value={def.singularName}
                onChange={(v) => {
                  setAutoNames(false);
                  update({ singularName: v });
                }}
                isDisabled={!isNew}
                isRequired
              >
                <Label>Singular (API)</Label>
                <Input placeholder="article" />
              </TextField>
              <TextField
                className="w-48"
                value={def.pluralName}
                onChange={(v) => {
                  setAutoNames(false);
                  update({ pluralName: v });
                }}
                isRequired
              >
                <Label>Plural (API)</Label>
                <Input placeholder="articles" />
              </TextField>
              <Choice
                className="w-48"
                label="Tipo"
                value={def.kind}
                options={[
                  { id: "collectionType", label: "Collection type" },
                  { id: "singleType", label: "Single type" },
                ]}
                onChange={(v) => update({ kind: v as Definition["kind"] })}
              />
              <Switch isSelected={def.draftAndPublish !== false} onChange={(v) => update({ draftAndPublish: v })}>
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                <Switch.Content>
                  <Label>Draft &amp; Publish</Label>
                </Switch.Content>
              </Switch>
            </div>
          </Card.Content>
        </Card>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Campos</h2>
            <Button variant="secondary" onPress={() => update({ attributes: [...def.attributes, { name: "", type: "string" }] })}>
              Adicionar campo
            </Button>
          </div>
          {def.attributes.length === 0 ? <p className="text-sm text-muted">Sem campos.</p> : null}
          {def.attributes.map((a, i) => (
            <AttributeRow
              key={i}
              attr={a}
              models={models}
              onChange={(x) => setAttr(i, x)}
              onRemove={() => removeAttr(i)}
              onMove={(d) => moveAttr(i, d)}
            />
          ))}
        </div>

        <Card>
          <Card.Header>
            <Card.Title>Migração</Card.Title>
            <Card.Description>O servidor calcula as instruções SQL; nada é alterado até confirmar.</Card.Description>
          </Card.Header>
          <Card.Content className="flex flex-col gap-3">
            {planError ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Definição inválida</Alert.Title>
                  <Alert.Description>{planError}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}
            {plan ? (
              <>
                {plan.statements.length === 0 ? (
                  <p className="text-sm text-muted">Sem alterações à base de dados.</p>
                ) : (
                  <pre className="max-h-80 overflow-auto rounded-lg bg-default p-3 text-xs">{plan.statements.join(";\n\n")};</pre>
                )}
                {plan.destructive.length > 0 ? (
                  <Alert status="warning">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Title>Alteração destrutiva</Alert.Title>
                      <Alert.Description>
                        <ul className="list-disc pl-4">
                          {plan.destructive.map((d, i) => (
                            <li key={i}>
                              <code>{d.path}</code>: {d.message}
                            </li>
                          ))}
                        </ul>
                      </Alert.Description>
                    </Alert.Content>
                  </Alert>
                ) : null}
              </>
            ) : null}
          </Card.Content>
          <Card.Footer className="flex gap-2">
            <Button variant="secondary" onPress={preview} isPending={busy && !plan}>
              Ver migração
            </Button>
            <Button
              variant={plan && plan.destructive.length > 0 ? "danger" : "primary"}
              onPress={save}
              isDisabled={!plan || busy}
              isPending={busy && !!plan}
            >
              {plan && plan.destructive.length > 0 ? "Aplicar mesmo assim" : isNew ? "Criar modelo" : "Aplicar"}
            </Button>
          </Card.Footer>
        </Card>
      </div>

      <Modal.Backdrop isOpen={confirmDelete} onOpenChange={setConfirmDelete}>
        <Modal.Container>
          <Modal.Dialog>
            <Modal.Header>
              <Modal.Heading>Apagar {def.displayName}?</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p>A tabela e todos os conteúdos deste modelo são apagados. Não é possível desfazer.</p>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" slot="close">
                Cancelar
              </Button>
              <Button variant="danger" onPress={remove} isPending={busy}>
                Apagar
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
