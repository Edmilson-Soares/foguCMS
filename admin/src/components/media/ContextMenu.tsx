// Menu de contexto (botão direito) posicionado no cursor, com teclado.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";

export interface MenuEntry {
  id: string;
  label: string;
  icon: LucideIcon;
  danger?: boolean;
  disabled?: boolean;
  shortcut?: string;
  separatorBefore?: boolean;
}

export function ContextMenu({
  x,
  y,
  entries,
  onAction,
  onClose,
}: {
  x: number;
  y: number;
  entries: MenuEntry[];
  onAction: (id: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });
  const [active, setActive] = useState(-1);
  const enabled = entries.map((e, i) => (e.disabled ? -1 : i)).filter((i) => i >= 0);

  // não sai do ecrã
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({
      x: Math.min(x, window.innerWidth - r.width - 8),
      y: Math.min(y, window.innerHeight - r.height - 8),
    });
    el.focus();
  }, [x, y]);

  useEffect(() => {
    const down = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const blur = () => onClose();
    window.addEventListener("mousedown", down, true);
    window.addEventListener("blur", blur);
    window.addEventListener("resize", blur);
    return () => {
      window.removeEventListener("mousedown", down, true);
      window.removeEventListener("blur", blur);
      window.removeEventListener("resize", blur);
    };
  }, [onClose]);

  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const at = enabled.indexOf(active);
      const next = e.key === "ArrowDown" ? enabled[(at + 1) % enabled.length] : enabled[(at - 1 + enabled.length) % enabled.length];
      setActive(next ?? -1);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      onAction(entries[active].id);
    }
  };

  return createPortal(
    <div
      ref={ref}
      role="menu"
      tabIndex={-1}
      onKeyDown={onKey}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50 min-w-[220px] rounded-xl bg-overlay p-1 shadow-[0_0_0_1px_oklch(0.2_0.01_60/0.08),0_12px_32px_-8px_oklch(0.2_0.01_60/0.3)] outline-none dark:shadow-[0_0_0_1px_oklch(1_0_0/0.09),0_12px_32px_-8px_oklch(0_0_0/0.7)]"
      style={{ left: pos.x, top: pos.y }}
    >
      {entries.map((e, i) => {
        const Icon = e.icon;
        return (
          <div key={e.id}>
            {e.separatorBefore ? <div className="my-1 h-px bg-separator" /> : null}
            <button
              type="button"
              role="menuitem"
              disabled={e.disabled}
              onMouseEnter={() => setActive(i)}
              onClick={() => onAction(e.id)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors disabled:pointer-events-none disabled:opacity-40 ${
                active === i ? (e.danger ? "bg-danger/10 text-danger" : "bg-default") : e.danger ? "text-danger" : ""
              }`}
            >
              <Icon size={15} className={e.danger ? "" : "text-muted"} />
              <span className="flex-1">{e.label}</span>
              {e.shortcut ? <kbd className="font-mono text-[10.5px] text-muted">{e.shortcut}</kbd> : null}
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
