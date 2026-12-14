// Campos de formulário reutilizáveis sobre o HeroUI.
import type { ReactNode } from "react";
import { Description, FieldError, Label, ListBox, Select, Switch } from "@heroui/react";

export interface Option {
  id: string;
  label: string;
  hint?: string;
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  description,
  error,
  placeholder,
  isRequired,
  isDisabled,
  className,
}: {
  label?: string;
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  description?: ReactNode;
  error?: string;
  placeholder?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  className?: string;
}) {
  return (
    <Select
      className={`w-full ${className ?? ""}`}
      value={value === "" && !options.some((o) => o.id === "") ? null : value}
      onChange={(k) => onChange(k == null ? "" : String(k))}
      placeholder={placeholder ?? "Escolher…"}
      isInvalid={!!error}
      isRequired={isRequired}
      isDisabled={isDisabled}
      aria-label={label ? undefined : placeholder}
    >
      {label ? <Label>{label}</Label> : null}
      <Select.Trigger>
        <Select.Value className="min-w-0 truncate">
          {({ selectedText, isPlaceholder, defaultChildren }) => (isPlaceholder ? defaultChildren : selectedText)}
        </Select.Value>
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {options.map((o) => (
            <ListBox.Item key={o.id || "__none"} id={o.id} textValue={o.label}>
              <div className="flex min-w-0 flex-col">
                <span className="truncate">{o.label}</span>
                {o.hint ? <span className="truncate font-mono text-[11px] text-muted">{o.hint}</span> : null}
              </div>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
      {error ? <FieldError>{error}</FieldError> : description ? <Description>{description}</Description> : null}
    </Select>
  );
}

// linha de opção com interruptor e explicação
export function SwitchRow({
  label,
  description,
  isSelected,
  onChange,
  isDisabled,
}: {
  label: string;
  description?: string;
  isSelected: boolean;
  onChange: (v: boolean) => void;
  isDisabled?: boolean;
}) {
  return (
    <div className="flex w-full items-center justify-between gap-6 py-3">
      <div className={`min-w-0 select-none ${isDisabled ? "opacity-50" : "cursor-pointer"}`} onClick={() => !isDisabled && onChange(!isSelected)}>
        <div className="text-[13.5px] font-medium">{label}</div>
        {description ? <div className="text-[12.5px] text-muted">{description}</div> : null}
      </div>
      <Switch isSelected={isSelected} onChange={onChange} isDisabled={isDisabled}>
        {/* Switch.Content cria o botão acessível (sem ele não há foco nem teclado) */}
        <Switch.Content aria-label={label}>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Content>
      </Switch>
    </div>
  );
}

// grupo de opções em cartões (escolha única)
export function CardChoice<T extends string>({
  value,
  options,
  onChange,
  columns = 2,
  label,
}: {
  value: T;
  options: { id: T; title: ReactNode; description?: ReactNode; icon?: ReactNode }[];
  onChange: (v: T) => void;
  columns?: 2 | 4;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`grid gap-2 ${columns === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"}`}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.id)}
            className={`flex flex-col items-start gap-1 rounded-xl p-3 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-focus/50 ${
              active ? "bg-ember-500/[0.06] shadow-[0_0_0_1.5px_var(--accent)]" : "bg-surface shadow-field hover:bg-surface-secondary"
            }`}
          >
            {o.icon}
            <span className="text-[13.5px] font-medium">{o.title}</span>
            {o.description ? <span className="text-[12px] leading-snug text-muted">{o.description}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
