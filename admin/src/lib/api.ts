// Cliente da API de administração. O painel não tem acesso directo à base de
// dados: tudo passa por aqui.
import type { AdminUser, ContentType, Dashboard, Definition, Entry, InitInfo, Pagination, Plan, Session, Settings, SignIn, ValidationIssue } from "./types";

const BASE = (import.meta.env.VITE_FOGUCMS_URL as string | undefined) ?? "http://127.0.0.1:1337";
const TOKEN_KEY = "fogucms.token";

// "manter sessão" guarda o token em localStorage; senão, só neste separador
export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null, remember = false) {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  if (token) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
}

export class ApiError extends Error {
  status: number;
  name: string;
  details: Record<string, unknown>;

  constructor(status: number, name: string, message: string, details: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.name = name;
    this.details = details;
  }

  get issues(): ValidationIssue[] {
    const errors = this.details?.errors;
    return Array.isArray(errors) ? (errors as ValidationIssue[]) : [];
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<{ data: T; meta: Record<string, unknown> }> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "NetworkError", `Não foi possível contactar o servidor em ${BASE}`, {});
  }
  if (res.status === 204) return { data: null as T, meta: {} };
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e = json?.error;
    if (res.status === 401) setToken(null);
    throw new ApiError(res.status, e?.name ?? "Error", e?.message ?? `Erro ${res.status}`, e?.details ?? {});
  }
  return { data: json.data as T, meta: json.meta ?? {} };
}

const enc = encodeURIComponent;

// filtros/ordenação/paginação no formato filters[campo][$op]=valor
export function queryString(params: Record<string, unknown>, prefix = ""): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (typeof value === "object") {
      const nested = queryString(value as Record<string, unknown>, name);
      if (nested) parts.push(nested);
    } else {
      parts.push(`${enc(name)}=${enc(String(value))}`);
    }
  }
  return parts.join("&");
}

export const api = {
  base: BASE,

  // ------------------------------------------------------------ conta (fase 2)
  init: async () => (await request<InitInfo>("GET", "/admin/init")).data,
  login: async (email: string, password: string, remember: boolean) => (await request<SignIn>("POST", "/admin/login", { email, password, remember })).data,
  registerAdmin: async (input: { email: string; password: string; firstname: string; lastname: string; remember?: boolean }) =>
    (await request<SignIn>("POST", "/admin/register-admin", input)).data,
  logout: async () => {
    await request("POST", "/admin/logout");
  },
  me: async () => (await request<AdminUser>("GET", "/admin/users/me")).data,
  updateMe: async (data: Record<string, unknown>) => (await request<AdminUser>("PUT", "/admin/users/me", { data })).data,
  sessions: async () => (await request<Session[]>("GET", "/admin/users/me/sessions")).data,
  revokeSession: async (id: string) => {
    await request("DELETE", `/admin/users/me/sessions/${enc(id)}`);
  },
  revokeOtherSessions: async () => {
    await request("POST", "/admin/users/me/sessions/revoke-others");
  },
  users: async () => (await request<AdminUser[]>("GET", "/admin/users")).data,
  createUser: async (data: Record<string, unknown>) => (await request<AdminUser>("POST", "/admin/users", { data })).data,
  updateUser: async (id: number, data: Record<string, unknown>) => (await request<AdminUser>("PUT", `/admin/users/${id}`, { data })).data,
  deleteUser: async (id: number) => {
    await request("DELETE", `/admin/users/${id}`);
  },
  settings: async () => (await request<Settings>("GET", "/admin/settings")).data,
  updateSettings: async (data: Partial<Settings>) => (await request<Settings>("PUT", "/admin/settings", { data })).data,

  dashboard: async () => (await request<Dashboard>("GET", "/admin/dashboard")).data,

  contentTypes: async () => (await request<ContentType[]>("GET", "/admin/content-types")).data,
  contentType: async (uid: string) => (await request<ContentType>("GET", `/admin/content-types/${enc(uid)}`)).data,
  plan: async (definition: Definition, uid?: string) => (await request<Plan>("POST", "/admin/content-types/plan", { data: definition, uid })).data,
  createContentType: async (definition: Definition) => (await request<Plan & { version: number }>("POST", "/admin/content-types", { data: definition })).data,
  updateContentType: async (uid: string, definition: Definition, force: boolean) =>
    (
      await request<Plan & { version: number }>("PUT", `/admin/content-types/${enc(uid)}${force ? "?force=true" : ""}`, {
        data: definition,
      })
    ).data,
  deleteContentType: async (uid: string) => (await request<Plan>("DELETE", `/admin/content-types/${enc(uid)}?force=true`)).data,

  entries: async (uid: string, params: Record<string, unknown>) => {
    const qs = queryString(params);
    const r = await request<Entry[]>("GET", `/admin/content-manager/${enc(uid)}${qs ? "?" + qs : ""}`);
    return { data: r.data, pagination: (r.meta.pagination ?? {}) as Pagination };
  },
  entry: async (uid: string, id: string) => (await request<Entry>("GET", `/admin/content-manager/${enc(uid)}/${enc(id)}?populate=*`)).data,
  createEntry: async (uid: string, data: Record<string, unknown>) => (await request<Entry>("POST", `/admin/content-manager/${enc(uid)}`, { data })).data,
  updateEntry: async (uid: string, id: string, data: Record<string, unknown>) =>
    (await request<Entry>("PUT", `/admin/content-manager/${enc(uid)}/${enc(id)}`, { data })).data,
  deleteEntry: async (uid: string, id: string) => {
    await request("DELETE", `/admin/content-manager/${enc(uid)}/${enc(id)}`);
  },
  action: async (uid: string, id: string, action: "publish" | "unpublish" | "discard") =>
    (await request<Entry>("POST", `/admin/content-manager/${enc(uid)}/${enc(id)}/actions/${action}`)).data,
};
