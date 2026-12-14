import { useState, type ReactNode } from "react";
import { Description, FieldError, InputGroup, Label, TextField } from "@heroui/react";
import { Eye, EyeOff } from "lucide-react";

export function PasswordField({
  label,
  value,
  onChange,
  error,
  description,
  autoComplete = "current-password",
  autoFocus,
  isRequired = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  description?: ReactNode;
  autoComplete?: string;
  autoFocus?: boolean;
  isRequired?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField value={value} onChange={onChange} isInvalid={!!error} isRequired={isRequired}>
      <Label>{label}</Label>
      <InputGroup>
        <InputGroup.Input type={visible ? "text" : "password"} autoComplete={autoComplete} autoFocus={autoFocus} />
        <InputGroup.Suffix>
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            className="flex size-7 items-center justify-center rounded-md text-muted hover:text-foreground"
            aria-label={visible ? "Esconder password" : "Mostrar password"}
          >
            {visible ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </InputGroup.Suffix>
      </InputGroup>
      {error ? <FieldError>{error}</FieldError> : description ? <Description>{description}</Description> : null}
    </TextField>
  );
}
