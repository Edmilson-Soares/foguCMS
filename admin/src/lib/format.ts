import type { Attribute, Definition, Entry } from "./types";

const DISPLAYABLE = ["string", "text", "email", "uid", "enumeration"];

// atributo que identifica uma entrada nas listas (o primeiro de texto curto)
export function mainField(def: Definition): string | null {
  const a = def.attributes.find((x) => DISPLAYABLE.includes(x.type) && !x.private);
  return a ? a.name : null;
}

export function entryLabel(def: Definition | undefined, entry: Entry): string {
  const f = def ? mainField(def) : null;
  const v = f ? entry[f] : null;
  return typeof v === "string" && v !== "" ? v : `#${entry.id}`;
}

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("pt-PT");
}

// "Blog Post" → "blog-post"
export function kebab(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function pluralize(word: string): string {
  if (word === "") return "";
  if (/(s|x|z|ch|sh)$/.test(word)) return word + "es";
  if (/[^aeiou]y$/.test(word)) return word.slice(0, -1) + "ies";
  return word + "s";
}

export function isRelation(a: Attribute) {
  return a.type === "relation";
}

export function isToOne(a: Attribute) {
  return a.relation === "manyToOne" || a.relation === "oneToOne";
}
