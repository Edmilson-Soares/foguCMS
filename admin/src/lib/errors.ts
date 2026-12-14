import { toast } from "@heroui/react";
import { ApiError } from "./api";

// mensagem compreensível de um erro da API, com os detalhes de validação
export function describe(e: unknown): string {
  if (e instanceof ApiError) {
    const issues = e.issues.map((i) => `${Array.isArray(i.path) ? i.path.join(".") : i.path}: ${i.message}`);
    return issues.length > 0 ? `${e.message} — ${issues.join("; ")}` : e.message;
  }
  return e instanceof Error ? e.message : String(e);
}

export function notifyError(e: unknown) {
  toast.danger(describe(e));
}

// erros por campo, para os formulários
export function fieldErrors(e: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (e instanceof ApiError) {
    for (const i of e.issues) {
      const key = Array.isArray(i.path) ? String(i.path[0] ?? "") : i.path;
      if (key && !out[key]) out[key] = i.message;
    }
  }
  return out;
}
