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
  "media",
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
  multiple?: boolean;
  allowedTypes?: MediaKind[];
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
  createdBy?: { id: number; firstname: string; lastname: string } | null;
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

// ---------------------------------------------------------------- fase 2

// código do papel: super-admin, editor, author ou um papel criado em Definições → Papéis
export type Role = string;

export interface AdminUser {
  id: number | null;
  email: string | null;
  firstname: string;
  lastname: string;
  role: Role;
  roleName?: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  service?: boolean;
}

export interface Session {
  id: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  current: boolean;
}

export interface Settings {
  projectName: string;
  defaultPageSize: number;
  allowRegister: boolean;
}

export interface InitInfo {
  hasAdmin: boolean;
  projectName: string;
}

export interface SignIn {
  token: string;
  expiresAt: string;
  user: AdminUser;
}

// ---------------------------------------------------------------- fase 3

export const ADMIN_ACTIONS = ["read", "create", "update", "delete", "publish"] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];

// subject: uid de um modelo, ou "*" para todos (incluindo os futuros)
export interface Permission {
  action: AdminAction;
  subject: string;
  fields: string[] | null;
  ownOnly: boolean;
}

export interface MyPermissions {
  superAdmin: boolean;
  permissions: Permission[];
}

export interface AdminRole {
  code: string;
  name: string;
  description: string;
  userCount: number;
  createdAt: string;
  updatedAt: string;
  permissions?: Permission[];
}

export const API_COLLECTION_ACTIONS = ["find", "findOne", "create", "update", "delete"] as const;
export const API_SINGLE_ACTIONS = ["find", "update", "delete"] as const;
export type ApiAction = (typeof API_COLLECTION_ACTIONS)[number];

export interface EndUserRole {
  id: number;
  type: string;
  name: string;
  description: string;
  userCount: number;
  createdAt: string;
  updatedAt: string;
  // "<uid>.<acção>"
  permissions?: string[];
}

export interface EndUser {
  id: number;
  documentId: string;
  username: string;
  email: string;
  provider: string;
  confirmed: boolean;
  blocked: boolean;
  createdAt: string;
  updatedAt: string;
  role: { id: number; type: string; name: string };
}

// ---------------------------------------------------------------- fase 4: Media Library

export const MEDIA_KINDS = ["images", "videos", "audios", "files"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

// sujeito das permissões da Media Library (o "*" não o cobre)
export const UPLOAD_SUBJECT = "plugin::upload";
export const UPLOAD_ADMIN_ACTIONS = ["read", "create", "update", "delete"] as const;
export const UPLOAD_API_ACTIONS = ["find", "findOne", "create", "delete"] as const;

export interface MediaFormat {
  name: string;
  hash: string;
  ext: string;
  mime: string;
  width: number;
  height: number;
  size: number; // KB
  sizeInBytes: number;
  url: string;
}

export interface MediaFile {
  id: number;
  documentId: string;
  name: string;
  alternativeText: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  formats: Partial<Record<"thumbnail" | "small" | "medium" | "large", MediaFormat>> | null;
  hash: string;
  ext: string;
  mime: string;
  size: number; // KB
  url: string; // relativo (/uploads/…) no disco local, absoluto no S3
  provider: string;
  folderId: number | null;
  folder?: { id: number; name: string } | null;
  folderPath?: { id: number; name: string }[];
  createdBy?: { id: number; firstname: string; lastname: string } | null;
  usage?: MediaUsage[];
  createdAt: string;
  updatedAt: string;
}

export interface MediaUsage {
  uid: string;
  displayName: string;
  kind: Kind;
  documentId: string;
  field: string;
  published: boolean;
}

export interface MediaFolder {
  id: number;
  name: string;
  parentId: number | null;
  fileCount: number;
  folderCount: number;
  path?: { id: number; name: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface MediaStats {
  files: number;
  folders: number;
  size: number; // KB
  images: number;
  videos: number;
  audios: number;
  others: number;
}

export type MediaSort =
  | "createdAt:desc"
  | "createdAt:asc"
  | "updatedAt:desc"
  | "updatedAt:asc"
  | "name:asc"
  | "name:desc"
  | "size:desc"
  | "size:asc";

export interface MediaQuery {
  page?: number;
  pageSize?: number;
  q?: string;
  // ausente: todas as pastas (pesquisa); null: raiz
  folder?: number | null;
  type?: MediaKind | "";
  sort?: MediaSort;
}
