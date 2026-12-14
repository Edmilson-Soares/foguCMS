// Campos dinâmicos do editor de entradas.
import { useEffect, useState } from "react";
import {
  Description,
  FieldError,
  Input,
  Label,
  Switch,
  TextArea,
  TextField,
} from "@heroui/react";
import { Link2, Lock, X } from "lucide-react";
import { ApiError, api } from "../../lib/api";
import { TYPE_META } from "../../lib/attributes";
import { notifyError } from "../../lib/errors";
import { entryLabel, isToOne } from "../../lib/format";
import type { Attribute, Definition, Entry, MediaFile } from "../../lib/types";
import { SelectField } from "../fields";
import { MediaField } from "../media/MediaField";

// valor de formulário a partir do valor da API
export function toForm(a: Attribute, v: unknown): unknown {
  // campos media: os ficheiros populados (o editor mostra-os; envia só os ids)
  if (a.type === "media") {
    const list = (Array.isArray(v) ? v : v ? [v] : []) as MediaFile[];
    return a.multiple ? list : (list[0] ?? null);
  }
  if (a.type === "relation") {
    if (isToOne(a)) return (v as Entry | null)?.documentId ?? "";
    return Array.isArray(v) ? (v as Entry[]).map((e) => e.documentId) : [];
  }
  if (a.type === "boolean") return v === true;
  if (a.type === "json") return v == null ? "" : JSON.stringify(v, null, 2);
  if (a.type === "datetime" && typeof v === "string") {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return v;
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }
  if (a.type === "time" && typeof v === "string") return v.slice(0, 5);
  if (a.type === "password") return "";
  return v == null ? "" : String(v);
}

// valor para a API; sem `value` = não enviar
export function fromForm(
  a: Attribute,
  v: unknown,
): { value?: unknown; error?: string } {
  if (a.type === "media") {
    if (a.multiple)
      return { value: ((v as MediaFile[]) ?? []).map((f) => f.id) };
    return { value: (v as MediaFile | null)?.id ?? null };
  }
  if (a.type === "relation") return { value: isToOne(a) ? (v ? v : null) : v };
  if (a.type === "boolean") return { value: !!v };
  const s = String(v ?? "");
  if (a.type === "password") return s === "" ? {} : { value: s };
  if (s.trim() === "") return { value: null };
  switch (a.type) {
    case "integer":
    case "biginteger":
      return /^-?\d+$/.test(s.trim())
        ? { value: Number(s) }
        : { error: "Tem de ser um número inteiro" };
    case "float":
      return Number.isFinite(Number(s))
        ? { value: Number(s) }
        : { error: "Tem de ser um número" };
    case "decimal":
      return /^-?\d+(\.\d+)?$/.test(s.trim())
        ? { value: s.trim() }
        : { error: "Número decimal, com ponto" };
    case "datetime":
      return Number.isNaN(new Date(s).getTime())
        ? { error: "Data inválida" }
        : { value: new Date(s).toISOString() };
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

// campos que ocupam a largura toda
export function isWide(a: Attribute) {
  return (
    a.type === "text" ||
    a.type === "richtext" ||
    a.type === "json" ||
    (a.type === "relation" && !isToOne(a)) ||
    (a.type === "media" && !!a.multiple)
  );
}

function hintFor(a: Attribute, isNew: boolean): string | undefined {
  if (a.type === "uid" && a.targetField)
    return `Gerado a partir de ${a.targetField} se ficar vazio.`;
  if (a.type === "richtext") return "Markdown.";
  if (a.type === "password")
    return isNew
      ? "Guardada com hash; nunca é devolvida pela API."
      : "Deixe vazio para manter a actual.";
  if (a.type === "enumeration") return undefined;
  if (a.minLength !== undefined || a.maxLength !== undefined) {
    return `Entre ${a.minLength ?? 0} e ${a.maxLength ?? "∞"} caracteres.`;
  }
  if (a.min !== undefined || a.max !== undefined)
    return `Entre ${a.min ?? "−∞"} e ${a.max ?? "∞"}.`;
  return undefined;
}

function FieldLabel({ a, readOnly }: { a: Attribute; readOnly?: boolean }) {
  return (
    <Label className="flex items-center gap-1.5">
      <span>{a.name}</span>
      {a.required && (a.type === "media" || a.type === "relation") ? (
        <span className="text-danger" aria-hidden>
          *
        </span>
      ) : null}
      {a.private ? (
        <span className="rounded bg-default px-1 text-[10px] font-medium text-muted uppercase">
          privado
        </span>
      ) : null}
      {readOnly ? (
        <span
          className="inline-flex items-center gap-1 rounded bg-default px-1 text-[10px] font-medium text-muted uppercase"
          title="O seu papel não deixa alterar este campo"
        >
          <Lock size={9} /> só leitura
        </span>
      ) : null}
    </Label>
  );
}

function RelationField({
  attr,
  value,
  onChange,
  error,
  readOnly,
}: {
  attr: Attribute;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
  readOnly?: boolean;
}) {
  const [options, setOptions] = useState<Entry[] | null>(null);
  const [target, setTarget] = useState<Definition | undefined>();
  // o papel pode não ler o modelo relacionado: mostram-se só os ids
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (!attr.target || attr.mappedBy) return;
    api
      .contentType(attr.target)
      .then((ct) => setTarget(ct.definition), notifyError);
    api
      .entries(attr.target, {
        pagination: { pageSize: 100 },
        sort: "updatedAt:desc",
      })
      .then(
        (r) => setOptions(r.data),
        (e) => {
          if (e instanceof ApiError && e.status === 403) {
            setDenied(true);
            setOptions([]);
          } else notifyError(e);
        },
      );
  }, [attr.target, attr.mappedBy]);

  if (attr.mappedBy) {
    return (
      <div className="flex flex-col gap-1.5">
        <FieldLabel a={attr} />
        <div className="flex items-center gap-2 rounded-xl bg-surface-secondary px-3 py-2.5 text-[13px] text-muted">
          <Link2 size={14} />
          Gerida a partir de {attr.target?.split(".").pop()}.{attr.mappedBy}
        </div>
      </div>
    );
  }

  const label = (id: string) => {
    const e = options?.find((o) => o.documentId === id);
    return e ? entryLabel(target, e) : id.slice(0, 8) + "…";
  };

  const locked = readOnly || denied;
  const describeTarget = denied
    ? `Sem acesso a ${target?.displayName ?? attr.target}`
    : target
      ? `Liga a ${target.displayName}`
      : "A carregar…";

  if (isToOne(attr)) {
    const current = (value as string) || "";
    const known = (options ?? []).some((o) => o.documentId === current);
    return (
      <SelectField
        label={attr.name}
        value={current}
        onChange={onChange}
        options={[
          { id: "", label: "Nenhum" },
          ...(current && !known
            ? [{ id: current, label: label(current) }]
            : []),
          ...(options ?? []).map((o) => ({
            id: o.documentId,
            label: entryLabel(target, o),
          })),
        ]}
        description={
          readOnly ? "O seu papel não deixa alterar este campo" : describeTarget
        }
        error={error}
        isDisabled={!options || locked}
      />
    );
  }

  const selected = (value as string[]) ?? [];
  const available = (options ?? []).filter(
    (o) => !selected.includes(o.documentId),
  );
  return (
    <div className="flex flex-col gap-2">
      <FieldLabel a={attr} readOnly={readOnly} />
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl bg-field p-1.5 shadow-field">
        {selected.length === 0 ? (
          <span className="px-2 text-[13px] text-muted">Nenhuma ligação</span>
        ) : null}
        {selected.map((id) => (
          <span
            key={id}
            className="inline-flex items-center gap-1 rounded-lg bg-ember-500/10 py-1 pr-1 pl-2.5 text-[13px] text-ember-700 dark:text-ember-300"
          >
            {label(id)}
            {locked ? (
              <span className="w-1" />
            ) : (
              <button
                type="button"
                aria-label={`Remover ${label(id)}`}
                onClick={() => onChange(selected.filter((x) => x !== id))}
                className="flex size-5 items-center justify-center rounded-md hover:bg-ember-500/15"
              >
                <X size={12} />
              </button>
            )}
          </span>
        ))}
      </div>
      {locked ? (
        <span className="text-[12px] text-muted">
          {readOnly
            ? "O seu papel não deixa alterar este campo"
            : describeTarget}
        </span>
      ) : (
        <SelectField
          value=""
          placeholder={
            options
              ? available.length
                ? `Adicionar ${target?.displayName ?? ""}…`
                : "Todas as entradas já estão ligadas"
              : "A carregar…"
          }
          options={available.map((o) => ({
            id: o.documentId,
            label: entryLabel(target, o),
          }))}
          onChange={(id) => id && onChange([...selected, id])}
          isDisabled={!options || available.length === 0}
          className="max-w-xs"
        />
      )}
      {error ? <span className="text-[12px] text-danger">{error}</span> : null}
    </div>
  );
}

export function EntryField({
  attr,
  value,
  onChange,
  error,
  isNew,
  readOnly,
}: {
  attr: Attribute;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
  isNew: boolean;
  // o papel do administrador não deixa alterar o campo
  readOnly?: boolean;
}) {
  if (attr.type === "relation")
    return (
      <RelationField
        attr={attr}
        value={value}
        onChange={onChange}
        error={error}
        readOnly={readOnly}
      />
    );

  if (attr.type === "media") {
    return (
      <MediaField
        attr={attr}
        label={<FieldLabel a={attr} readOnly={readOnly} />}
        value={value}
        onChange={onChange}
        error={error}
        readOnly={readOnly}
      />
    );
  }

  if (attr.type === "boolean") {
    return (
      <div className="flex flex-col gap-1.5">
        <FieldLabel a={attr} readOnly={readOnly} />
        <div className="flex h-10 items-center gap-3">
          <Switch
            isSelected={!!value}
            onChange={onChange}
            isDisabled={readOnly}
          >
            <Switch.Content aria-label={attr.name}>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Content>
          </Switch>
          <span
            className={`text-[13.5px] select-none ${readOnly ? "text-muted" : "cursor-pointer"}`}
            onClick={() => !readOnly && onChange(!value)}
          >
            {value ? "Sim" : "Não"}
          </span>
        </div>
      </div>
    );
  }

  if (attr.type === "enumeration") {
    return (
      <SelectField
        label={attr.name}
        value={(value as string) || ""}
        onChange={onChange}
        options={[
          ...(attr.required ? [] : [{ id: "", label: "Nenhum" }]),
          ...(attr.enum ?? []).map((o) => ({ id: o, label: o })),
        ]}
        error={error}
        isRequired={attr.required}
        isDisabled={readOnly}
        description={
          readOnly ? "O seu papel não deixa alterar este campo" : undefined
        }
      />
    );
  }

  const multiline =
    attr.type === "text" || attr.type === "richtext" || attr.type === "json";
  const inputType: Record<string, string> = {
    email: "email",
    password: "password",
    date: "date",
    datetime: "datetime-local",
    time: "time",
    integer: "number",
    float: "number",
  };
  const hint = readOnly ? undefined : hintFor(attr, isNew);
  const mono = attr.type === "uid" || attr.type === "json";
  return (
    <TextField
      value={String(value ?? "")}
      onChange={onChange}
      isInvalid={!!error}
      isRequired={attr.required}
      isReadOnly={readOnly}
      type={multiline ? undefined : (inputType[attr.type] ?? "text")}
    >
      <FieldLabel a={attr} readOnly={readOnly} />
      {multiline ? (
        <TextArea
          rows={attr.type === "text" ? 3 : attr.type === "json" ? 8 : 12}
          className={`${mono ? "font-mono text-[12.5px]" : "leading-relaxed"} ${readOnly ? "text-foreground/70" : ""}`}
        />
      ) : (
        <Input
          step={attr.type === "float" ? "any" : undefined}
          className={`${mono ? "font-mono text-[13px]" : ""} ${readOnly ? "text-foreground/70" : ""}`}
          placeholder={readOnly ? undefined : TYPE_META[attr.type].label}
        />
      )}
      {error ? (
        <FieldError>{error}</FieldError>
      ) : hint ? (
        <Description>{hint}</Description>
      ) : null}
    </TextField>
  );
}
