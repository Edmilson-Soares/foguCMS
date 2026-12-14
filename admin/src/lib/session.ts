import { UPLOAD_SUBJECT, type AdminAction, type AdminUser, type MyPermissions, type Permission, type Role } from "./types";

// papéis de origem; os papéis criados em Definições → Papéis usam CUSTOM_ROLE
export const ROLE_META: Record<string, { label: string; description: string; tone: string }> = {
  "super-admin": {
    label: "Super admin",
    description: "Tudo: modelos, administradores e definições.",
    tone: "bg-ember-500/12 text-ember-700 dark:text-ember-300",
  },
  editor: {
    label: "Editor",
    description: "Cria, edita e publica todo o conteúdo.",
    tone: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  },
  author: {
    label: "Autor",
    description: "Cria conteúdo e gere só o seu. Não publica.",
    tone: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  },
};

export const CUSTOM_ROLE_TONE = "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";

// rótulo e cor de um papel; `name` vem da API para papéis personalizados
export function roleMeta(role: Role, name?: string) {
  return ROLE_META[role] ?? { label: name ?? role, description: "Papel personalizado.", tone: CUSTOM_ROLE_TONE };
}

// ---------------------------------------------------------------- permissões

export interface Rule {
  fields: string[] | null;
  ownOnly: boolean;
}

const FULL: Rule = { fields: null, ownOnly: false };

// a regra que deixa fazer `action` no modelo `uid` (igual ao servidor: a
// permissão do modelo concreto sobrepõe-se à de "*"), ou null
export function can(perms: MyPermissions | null | undefined, action: AdminAction, uid: string): Rule | null {
  if (!perms) return null;
  if (perms.superAdmin) return FULL;
  let wildcard: Permission | undefined;
  for (const p of perms.permissions) {
    if (p.action !== action) continue;
    if (p.subject === uid) return { fields: p.fields, ownOnly: p.ownOnly };
    // a Media Library tem um sujeito próprio, que "*" não cobre
    if (p.subject === "*" && uid !== UPLOAD_SUBJECT) wildcard = p;
  }
  return wildcard ? { fields: wildcard.fields, ownOnly: wildcard.ownOnly } : null;
}

// o campo `name` está coberto pela regra?
export function covers(rule: Rule | null, name: string) {
  return rule !== null && (rule.fields === null || rule.fields.includes(name));
}

export function fullName(u: Pick<AdminUser, "firstname" | "lastname">) {
  return [u.firstname, u.lastname].filter(Boolean).join(" ");
}

export function initials(u: Pick<AdminUser, "firstname" | "lastname">) {
  const a = u.firstname?.[0] ?? "";
  const b = u.lastname?.[0] ?? u.firstname?.[1] ?? "";
  return (a + b).toUpperCase();
}

export function isSuperAdmin(u: AdminUser | null | undefined) {
  return u?.role === "super-admin";
}

// força da password, de 0 a 4 (só indicativa; o servidor decide)
export function passwordStrength(pw: string): { score: number; label: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/i.test(pw) && /\d/.test(pw)) score++;
  if (/[^a-z0-9]/i.test(pw) || (/[a-z]/.test(pw) && /[A-Z]/.test(pw))) score++;
  if (pw.length < 8 || !/[a-z]/i.test(pw) || !/\d/.test(pw)) score = Math.min(score, 1);
  return { score, label: ["Muito fraca", "Fraca", "Razoável", "Boa", "Forte"][score] };
}

// password aleatória para convites (letras e números, sem ambíguos)
export function generatePassword(length = 16) {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(length));
  let out = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  if (!/\d/.test(out)) out = out.slice(0, -1) + "7";
  return out;
}

// "Chrome · Windows" a partir do User-Agent
export function describeAgent(ua: string) {
  if (!ua) return "Dispositivo desconhecido";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : (ua.split(/[ /]/)[0] ?? "Cliente");
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Mac OS X|Macintosh/.test(ua)
      ? "macOS"
      : /Android/.test(ua)
        ? "Android"
        : /iPhone|iPad/.test(ua)
          ? "iOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} · ${os}` : browser;
}
