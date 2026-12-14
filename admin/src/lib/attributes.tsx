// Metadados de apresentação dos tipos de campo: ícone, nome e descrição.
import {
  Binary,
  Braces,
  Calendar,
  CalendarClock,
  Clock,
  Hash,
  KeyRound,
  Link2,
  List,
  Mail,
  Percent,
  Pilcrow,
  Sigma,
  ToggleRight,
  Type,
  Fingerprint,
  Image as ImageIcon,
  AlignLeft,
  type LucideIcon,
} from "lucide-react";
import type { AttributeType, RelationKind } from "./types";

export interface TypeMeta {
  label: string;
  description: string;
  icon: LucideIcon;
  group: "Texto" | "Número" | "Data" | "Outros";
  tone: string; // classes do distintivo
}

const TONES = {
  text: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  number: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  date: "bg-amber-500/12 text-amber-700 dark:text-amber-400",
  bool: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  relation: "bg-ember-500/12 text-ember-600 dark:text-ember-400",
  misc: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-300",
  media: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
};

export const TYPE_META: Record<AttributeType, TypeMeta> = {
  string: { label: "Texto curto", description: "Títulos, nomes, etiquetas", icon: Type, group: "Texto", tone: TONES.text },
  text: { label: "Texto longo", description: "Descrições e parágrafos", icon: AlignLeft, group: "Texto", tone: TONES.text },
  richtext: { label: "Rich text", description: "Conteúdo em Markdown", icon: Pilcrow, group: "Texto", tone: TONES.text },
  email: { label: "Email", description: "Endereço validado", icon: Mail, group: "Texto", tone: TONES.text },
  password: { label: "Password", description: "Guardada com hash argon2id", icon: KeyRound, group: "Texto", tone: TONES.misc },
  uid: { label: "UID / slug", description: "Identificador único para URLs", icon: Fingerprint, group: "Texto", tone: TONES.text },
  enumeration: { label: "Enumeração", description: "Um valor de uma lista fixa", icon: List, group: "Outros", tone: TONES.misc },
  integer: { label: "Inteiro", description: "Números inteiros (32 bits)", icon: Hash, group: "Número", tone: TONES.number },
  biginteger: { label: "Inteiro grande", description: "Inteiros de 64 bits", icon: Binary, group: "Número", tone: TONES.number },
  float: { label: "Decimal (float)", description: "Vírgula flutuante", icon: Sigma, group: "Número", tone: TONES.number },
  decimal: { label: "Decimal exacto", description: "Valores monetários", icon: Percent, group: "Número", tone: TONES.number },
  boolean: { label: "Booleano", description: "Sim ou não", icon: ToggleRight, group: "Outros", tone: TONES.bool },
  date: { label: "Data", description: "Dia do calendário", icon: Calendar, group: "Data", tone: TONES.date },
  datetime: { label: "Data e hora", description: "Instante com fuso horário", icon: CalendarClock, group: "Data", tone: TONES.date },
  time: { label: "Hora", description: "Hora do dia", icon: Clock, group: "Data", tone: TONES.date },
  json: { label: "JSON", description: "Dados estruturados livres", icon: Braces, group: "Outros", tone: TONES.misc },
  relation: { label: "Relação", description: "Liga a outro modelo", icon: Link2, group: "Outros", tone: TONES.relation },
  media: { label: "Media", description: "Imagens, vídeos e ficheiros", icon: ImageIcon, group: "Outros", tone: TONES.media },
};

export const RELATION_META: Record<RelationKind, { label: string; short: string; description: string }> = {
  oneToOne: { label: "Um para um", short: "1 — 1", description: "Cada entrada liga a uma só entrada do alvo" },
  manyToOne: { label: "Muitos para um", short: "N — 1", description: "Várias entradas apontam para a mesma do alvo" },
  oneToMany: { label: "Um para muitos", short: "1 — N", description: "Uma entrada liga a várias do alvo" },
  manyToMany: { label: "Muitos para muitos", short: "N — N", description: "Ligações livres nos dois sentidos" },
};

export function TypeBadge({ type, size = "md" }: { type: AttributeType; size?: "sm" | "md" | "lg" }) {
  const meta = TYPE_META[type];
  const Icon = meta.icon;
  const box = size === "lg" ? "size-10 rounded-xl" : size === "sm" ? "size-6 rounded-md" : "size-8 rounded-lg";
  const icon = size === "lg" ? 20 : size === "sm" ? 13 : 16;
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${box} ${meta.tone}`} aria-hidden>
      <Icon size={icon} strokeWidth={2} />
    </span>
  );
}
