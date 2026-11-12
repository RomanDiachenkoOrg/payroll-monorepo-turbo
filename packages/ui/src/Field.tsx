import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";

export interface FieldProps {
  label: string;
  error?: string | null;
  hint?: ReactNode;
  required?: boolean;
  children: ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>;
}

/** Wraps a form control with a label and an optional validation message. */
export function Field({ label, error, hint, required, children }: FieldProps) {
  const autoId = useId();
  const id = children.props.id ?? autoId;
  const errorId = `${id}-error`;
  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? errorId : undefined,
      })
    : children;
  return (
    <div className={`pr-field ${error ? "pr-field--error" : ""}`}>
      <label htmlFor={id} className="pr-field__label">
        {label}
        {required ? <span className="pr-field__req"> *</span> : null}
      </label>
      {control}
      {hint && !error ? <div className="pr-field__hint">{hint}</div> : null}
      {error ? (
        <div id={errorId} className="pr-field__error" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}
