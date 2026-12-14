// Tipos da API de administração do FoguCMS.

export type Kind = "collectionType" | "singleType";

export const ATTRIBUTE_TYPES = [
  "string",
  "text",
  "richtext",
  "email",
  "password",
  "uid",
  "enumeration",
  "integer",
  "biginteger",
  "float",
  "decimal",
  "boolean",
  "date",
  "datetime",
  "time",
  "json",
  "relation",
] as const;

export type AttributeType = (typeof ATTRIBUTE_TYPES)[number];

export const RELATIONS = ["manyToOne", "oneToOne", "oneToMany", "manyToMany"] as const;
export type RelationKind = (typeof RELATIONS)[number];

export interface Attribute {
  name: string;
  type: AttributeType;
  required?: boolean;
  unique?: boolean;
  private?: boolean;
  default?: unknown;
  description?: string;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  enum?: string[];
  targetField?: string;
  relation?: RelationKind;
  target?: string;
  mappedBy?: string;
  onDelete?: "setNull" | "restrict";
}

export interface Definition {
  kind: Kind;
  singularName: string;
  pluralName: string;
  displayName: string;
  description?: string;
  draftAndPublish?: boolean;
  attributes: Attribute[];
}

export interface ContentType {
  uid: string;
  definition: Definition;
}

export interface Plan {
  uid: string;
  operation: "create" | "update" | "delete";
  statements: string[];
  destructive: { path: string; message: string }[];
}

export type EntryStatus = "draft" | "published" | "modified";

export interface Entry {
  id: number;
  documentId: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  status?: EntryStatus;
  [field: string]: unknown;
}

export interface Pagination {
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
}

export interface Dashboard {
  totals: { documents: number; drafts: number; published: number };
  contentTypes: {
    uid: string;
    displayName: string;
    kind: Kind;
    draftAndPublish: boolean;
    counts: { documents: number; drafts: number; published: number };
  }[];
}

export interface ValidationIssue {
  path: string | string[];
  message: string;
}
