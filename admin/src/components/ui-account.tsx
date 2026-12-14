import type { AdminUser, Role } from "../lib/types";
import { initials, passwordStrength, roleMeta } from "../lib/session";

export function UserAvatar({ user, size = 32 }: { user: Pick<AdminUser, "firstname" | "lastname">; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[oklch(0.82_0.08_60)] to-[oklch(0.66_0.15_40)] font-semibold text-white ring-2 ring-surface"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden
    >
      {initials(user)}
    </span>
  );
}

export function RoleBadge({ role, name }: { role: Role; name?: string }) {
  const m = roleMeta(role, name);
  return <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11.5px] font-medium ${m.tone}`}>{m.label}</span>;
}

export function StrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  const { score, label } = passwordStrength(password);
  const colors = ["bg-danger", "bg-danger", "bg-amber-500", "bg-emerald-500", "bg-emerald-500"];
  return (
    <div className="flex items-center gap-3" aria-live="polite">
      <div className="flex flex-1 gap-1">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < Math.max(score, 1) ? colors[score] : "bg-default"}`} />
        ))}
      </div>
      <span className="w-20 text-right text-[11.5px] text-muted">{label}</span>
    </div>
  );
}
