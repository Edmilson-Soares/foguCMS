import { useEffect, useState } from "react";
import {
  Button,
  Checkbox,
  Description,
  FieldError,
  Input,
  Label,
  Modal,
  TextArea,
  TextField,
} from "@heroui/react";
import {
  ArrowLeft,
  FileAudio,
  FileImage,
  FileVideo,
  File as FileIcon,
  Image as ImageIcon,
  Images,
} from "lucide-react";
import { RELATION_META, TYPE_META, TypeBadge } from "../../lib/attributes";
import {
  ATTRIBUTE_TYPES,
  MEDIA_KINDS,
  RELATIONS,
  type Attribute,
  type AttributeType,
  type ContentType,
  type MediaKind,
  type RelationKind,
} from "../../lib/types";
import { CardChoice, SelectField, SwitchRow } from "../fields";

const TEXTUAL: AttributeType[] = [
  "string",
  "text",
  "richtext",
  "email",
  "password",
];
const NUMERIC: AttributeType[] = ["integer", "biginteger", "float", "decimal"];
const NAME = /^[a-z][a-zA-Z0-9]{0,39}$/;
const GROUPS = ["Texto", "Número", "Data", "Outros"] as const;

function num(v: string): number | undefined {
  if (v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

const MEDIA_KIND_META: Record<
  MediaKind,
  { label: string; hint: string; icon: typeof FileIcon }
> = {
  images: {
    label: "Imagens",
    hint: "JPEG, PNG, WebP, GIF, SVG…",
    icon: FileImage,
  },
  videos: { label: "Vídeos", hint: "MP4, WebM, MOV…", icon: FileVideo },
  audios: { label: "Áudios", hint: "MP3, WAV, OGG…", icon: FileAudio },
  files: {
    label: "Ficheiros",
    hint: "PDF, documentos, ZIP e outros",
    icon: FileIcon,
  },
};

function MediaOptions({
  attr,
  set,
}: {
  attr: Attribute;
  set: (p: Partial<Attribute>) => void;
}) {
  const kinds = attr.allowedTypes ?? [...MEDIA_KINDS];
  const toggle = (k: MediaKind, on: boolean) => {
    const next = MEDIA_KINDS.filter((x) => (x === k ? on : kinds.includes(x)));
    if (next.length === 0) return;
    // todos = sem restrição (omite-se na definição)
    set({
      allowedTypes: next.length === MEDIA_KINDS.length ? undefined : next,
    });
  };
  return (
    <div className="flex flex-col gap-4">
      <CardChoice
        label="Quantidade"
        value={attr.multiple ? "multiple" : "single"}
        onChange={(v) => set({ multiple: v === "multiple" ? true : undefined })}
        options={[
          {
            id: "single",
            icon: <ImageIcon size={18} className="text-pink-500" />,
            title: "Um ficheiro",
            description: "Uma capa, um avatar, um PDF.",
          },
          {
            id: "multiple",
            icon: <Images size={18} className="text-pink-500" />,
            title: "Vários ficheiros",
            description: "Galerias e anexos, com ordem.",
          },
        ]}
      />
      <div>
        <div className="mb-2 flex items-baseline justify-between gap-4">
          <span className="text-[13px] font-medium">Tipos permitidos</span>
          <span className="text-[12px] text-muted">
            {kinds.length === MEDIA_KINDS.length
              ? "Qualquer ficheiro"
              : "Pelo menos um"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {MEDIA_KINDS.map((k) => {
            const m = MEDIA_KIND_META[k];
            const Icon = m.icon;
            const on = kinds.includes(k);
            return (
              <Checkbox
                key={k}
                isSelected={on}
                onChange={(v) => toggle(k, v)}
                className={`rounded-xl p-3 transition-colors ${on ? "bg-ember-500/[0.05] shadow-[0_0_0_1px_var(--accent)]" : "bg-surface shadow-field"}`}
              >
                <Checkbox.Content
                  aria-label={m.label}
                  className="flex w-full items-center gap-3"
                >
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <Icon
                    size={16}
                    className={on ? "text-pink-500" : "text-muted"}
                  />
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-medium">
                      {m.label}
                    </span>
                    <span className="block truncate text-[12px] text-muted">
                      {m.hint}
                    </span>
                  </span>
                </Checkbox.Content>
              </Checkbox>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TypePicker({ onPick }: { onPick: (t: AttributeType) => void }) {
  return (
    <div className="flex flex-col gap-5">
      {GROUPS.map((g) => (
        <div key={g}>
          <div className="mb-2 text-[11px] font-medium tracking-[0.06em] text-muted uppercase">
            {g}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ATTRIBUTE_TYPES.filter((t) => TYPE_META[t].group === g).map(
              (t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onPick(t)}
                  className="group flex items-center gap-3 rounded-xl bg-surface p-2.5 text-left shadow-field transition-all outline-none hover:-translate-y-px hover:shadow-[0_0_0_1px_var(--accent),0_4px_12px_-4px_oklch(0.64_0.2_38/0.25)] focus-visible:ring-2 focus-visible:ring-focus/50"
                >
                  <TypeBadge type={t} />
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-medium">
                      {TYPE_META[t].label}
                    </span>
                    <span className="block truncate text-[12px] text-muted">
                      {TYPE_META[t].description}
                    </span>
                  </span>
                </button>
              ),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function FieldDialog({
  isOpen,
  initial,
  models,
  selfUid,
  otherNames,
  textFields,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  initial: Attribute | null;
  models: ContentType[];
  selfUid?: string;
  otherNames: string[];
  textFields: string[];
  onClose: () => void;
  onSave: (a: Attribute) => void;
}) {
  const [attr, setAttr] = useState<Attribute | null>(initial);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAttr(initial);
      setTouched(false);
    }
  }, [isOpen, initial]);

  const set = (patch: Partial<Attribute>) =>
    setAttr((a) => (a ? { ...a, ...patch } : a));
  const isNew = initial === null;

  const nameError = !attr
    ? undefined
    : attr.name === ""
      ? "Indique um nome"
      : !NAME.test(attr.name)
        ? "Comece por minúscula; só letras e números (camelCase)"
        : otherNames.includes(attr.name)
          ? "Já existe um campo com este nome"
          : undefined;
  const relationError =
    attr?.type === "relation" && (!attr.relation || !attr.target)
      ? "Escolha o tipo de relação e o modelo alvo"
      : undefined;
  const enumError =
    attr?.type === "enumeration" && (attr.enum ?? []).length === 0
      ? "Indique pelo menos um valor"
      : undefined;
  const invalid = !!(nameError || relationError || enumError);

  const submit = () => {
    setTouched(true);
    if (!attr || invalid) return;
    // opções que só existem num tipo (o servidor recusa-as nos outros)
    const clean: Attribute = { ...attr };
    if (clean.type !== "media") {
      delete clean.multiple;
      delete clean.allowedTypes;
    } else {
      delete clean.unique;
      delete clean.default;
      if (!clean.multiple) delete clean.multiple;
    }
    onSave(clean);
  };

  // campos de outros modelos que apontam para este (para mappedBy)
  const target = attr?.target
    ? models.find((m) => m.uid === attr.target)
    : undefined;
  const owners =
    target && selfUid
      ? target.definition.attributes.filter(
          (a) => a.type === "relation" && a.target === selfUid && !a.mappedBy,
        )
      : [];
  const toOne = attr?.relation === "manyToOne" || attr?.relation === "oneToOne";
  const stringFields = textFields;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={(o) => !o && onClose()}>
      <Modal.Container size="lg" scroll="inside">
        <Modal.Dialog className="sm:max-w-[680px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            {attr ? (
              <div className="flex items-center gap-3">
                <TypeBadge type={attr.type} size="lg" />
                <div>
                  <Modal.Heading>
                    {isNew
                      ? `Novo campo · ${TYPE_META[attr.type].label}`
                      : `Editar ${initial?.name}`}
                  </Modal.Heading>
                  <p className="text-[13px] text-muted">
                    {TYPE_META[attr.type].description}
                  </p>
                </div>
              </div>
            ) : (
              <div>
                <Modal.Heading>Adicionar campo</Modal.Heading>
                <p className="text-[13px] text-muted">
                  Escolha o tipo de dados.
                </p>
              </div>
            )}
          </Modal.Header>

          <Modal.Body className="pb-2">
            {!attr ? (
              <TypePicker
                onPick={(t) =>
                  setAttr({
                    name: "",
                    type: t,
                    ...(t === "relation"
                      ? { relation: "manyToOne" as RelationKind }
                      : {}),
                  })
                }
              />
            ) : (
              <div className="flex flex-col gap-6">
                <TextField
                  value={attr.name}
                  onChange={(v) => set({ name: v })}
                  isInvalid={touched && !!nameError}
                  isRequired
                  autoFocus
                >
                  <Label>Nome do campo</Label>
                  <Input
                    placeholder={
                      attr.type === "relation"
                        ? "category"
                        : attr.type === "media"
                          ? "cover"
                          : "title"
                    }
                    className="font-mono"
                  />
                  {touched && nameError ? (
                    <FieldError>{nameError}</FieldError>
                  ) : (
                    <Description>
                      Usado na API: camelCase, sem espaços.
                    </Description>
                  )}
                </TextField>

                {attr.type === "relation" ? (
                  <div className="flex flex-col gap-4">
                    <CardChoice
                      label="Tipo de relação"
                      columns={4}
                      value={attr.relation ?? "manyToOne"}
                      onChange={(r) =>
                        set({
                          relation: r,
                          ...(r === "manyToOne" || r === "oneToOne"
                            ? {}
                            : { onDelete: undefined }),
                        })
                      }
                      options={RELATIONS.map((r) => ({
                        id: r,
                        icon: (
                          <span className="font-mono text-[12px] font-semibold text-ember-600 dark:text-ember-400">
                            {RELATION_META[r].short}
                          </span>
                        ),
                        title: RELATION_META[r].label,
                      }))}
                    />
                    <p className="-mt-2 text-[12.5px] text-muted">
                      {RELATION_META[attr.relation ?? "manyToOne"].description}.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <SelectField
                        label="Modelo alvo"
                        value={attr.target ?? ""}
                        onChange={(v) =>
                          set({ target: v, mappedBy: undefined })
                        }
                        options={models.map((m) => ({
                          id: m.uid,
                          label: m.definition.displayName,
                          hint: m.uid,
                        }))}
                        error={
                          touched && !attr.target
                            ? "Escolha o modelo"
                            : undefined
                        }
                        isRequired
                      />
                      {selfUid && owners.length > 0 ? (
                        <SelectField
                          label="Lado inverso de"
                          value={attr.mappedBy ?? ""}
                          onChange={(v) => set({ mappedBy: v || undefined })}
                          options={[
                            { id: "", label: "Nenhum (este é o lado dono)" },
                            ...owners.map((o) => ({
                              id: o.name,
                              label: `${target?.definition.displayName}.${o.name}`,
                            })),
                          ]}
                          description="Mostra a mesma relação vista do outro lado."
                        />
                      ) : null}
                      {toOne && !attr.mappedBy ? (
                        <SelectField
                          label="Quando o alvo é apagado"
                          value={attr.onDelete ?? "setNull"}
                          onChange={(v) =>
                            set({ onDelete: v as Attribute["onDelete"] })
                          }
                          options={[
                            { id: "setNull", label: "Limpar a ligação" },
                            {
                              id: "restrict",
                              label: "Impedir que seja apagado",
                            },
                          ]}
                        />
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {attr.type === "media" ? (
                  <MediaOptions attr={attr} set={set} />
                ) : null}

                {attr.type === "enumeration" ? (
                  <TextField
                    value={(attr.enum ?? []).join("\n")}
                    onChange={(v) =>
                      set({
                        enum: v
                          .split("\n")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    isInvalid={touched && !!enumError}
                  >
                    <Label>Valores</Label>
                    <TextArea
                      rows={4}
                      placeholder={"news\nopinion\nreview"}
                      className="font-mono text-[13px]"
                    />
                    {touched && enumError ? (
                      <FieldError>{enumError}</FieldError>
                    ) : (
                      <Description>Um valor por linha.</Description>
                    )}
                  </TextField>
                ) : null}

                {attr.type === "uid" ? (
                  <SelectField
                    label="Gerado a partir de"
                    value={attr.targetField ?? ""}
                    onChange={(v) => set({ targetField: v || undefined })}
                    options={[
                      { id: "", label: "Nenhum (preenchido à mão)" },
                      ...stringFields.map((n) => ({ id: n, label: n })),
                    ]}
                    description="O slug é criado a partir deste campo quando fica vazio."
                  />
                ) : null}

                {TEXTUAL.includes(attr.type) || NUMERIC.includes(attr.type) ? (
                  <div className="grid grid-cols-2 gap-4">
                    {TEXTUAL.includes(attr.type) ? (
                      <>
                        <TextField
                          value={attr.minLength?.toString() ?? ""}
                          onChange={(v) => set({ minLength: num(v) })}
                        >
                          <Label>Comprimento mínimo</Label>
                          <Input inputMode="numeric" placeholder="—" />
                        </TextField>
                        <TextField
                          value={attr.maxLength?.toString() ?? ""}
                          onChange={(v) => set({ maxLength: num(v) })}
                        >
                          <Label>Comprimento máximo</Label>
                          <Input inputMode="numeric" placeholder="—" />
                        </TextField>
                      </>
                    ) : (
                      <>
                        <TextField
                          value={attr.min?.toString() ?? ""}
                          onChange={(v) => set({ min: num(v) })}
                        >
                          <Label>Valor mínimo</Label>
                          <Input inputMode="decimal" placeholder="—" />
                        </TextField>
                        <TextField
                          value={attr.max?.toString() ?? ""}
                          onChange={(v) => set({ max: num(v) })}
                        >
                          <Label>Valor máximo</Label>
                          <Input inputMode="decimal" placeholder="—" />
                        </TextField>
                      </>
                    )}
                  </div>
                ) : null}

                <div className="divide-y divide-separator rounded-xl bg-surface-secondary/60 px-4">
                  {attr.type !== "relation" ? (
                    <>
                      <SwitchRow
                        label="Obrigatório"
                        description={
                          attr.type === "media"
                            ? "Tem de ter pelo menos um ficheiro para publicar."
                            : "Tem de estar preenchido para publicar."
                        }
                        isSelected={!!attr.required}
                        onChange={(v) => set({ required: v || undefined })}
                      />
                      {attr.type !== "boolean" &&
                      attr.type !== "json" &&
                      attr.type !== "password" &&
                      attr.type !== "media" ? (
                        <SwitchRow
                          label="Único"
                          description="Não pode haver duas entradas com o mesmo valor."
                          isSelected={!!attr.unique}
                          onChange={(v) => set({ unique: v || undefined })}
                        />
                      ) : null}
                    </>
                  ) : null}
                  <SwitchRow
                    label="Privado"
                    description="Nunca aparece na API pública."
                    isSelected={!!attr.private}
                    onChange={(v) => set({ private: v || undefined })}
                  />
                </div>
              </div>
            )}
          </Modal.Body>

          <Modal.Footer className="flex items-center justify-between">
            {attr && isNew ? (
              <Button variant="ghost" onPress={() => setAttr(null)}>
                <ArrowLeft size={15} /> Outro tipo
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button variant="tertiary" slot="close">
                Cancelar
              </Button>
              {attr ? (
                <Button onPress={submit}>
                  {isNew ? "Adicionar campo" : "Concluir"}
                </Button>
              ) : null}
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
