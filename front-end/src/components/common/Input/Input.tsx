import type { InputHTMLAttributes, ReactNode } from "react";
import "./Input.css";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  leading?: ReactNode;
  error?: string;
}

export function Input({ label, leading, error, className = "", id, ...rest }: InputProps) {
  return (
    <label className="field" htmlFor={id}>
      {label ? <span className="field__label">{label}</span> : null}
      <span className={`field__control ${error ? "field__control--error" : ""}`.trim()}>
        {leading ? <span className="field__leading">{leading}</span> : null}
        <input id={id} className={`field__input ${className}`.trim()} {...rest} />
      </span>
      {error ? <span className="field__error">{error}</span> : null}
    </label>
  );
}
