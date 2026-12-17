import React, { useMemo, useState } from "react";
import type { SchemaProperty, TemplateSchema } from "../lib/templates";
import { AlertIcon, EyeIcon, EyeOffIcon } from "./Icons";

const FieldError: React.FC<{ message?: string }> = ({ message }) =>
  message ? (
    <span className="field-error" role="alert">
      <AlertIcon size={12} /> {message}
    </span>
  ) : null;

interface SchemaFormProps {
  schema?: TemplateSchema;
  formData: Record<string, any>;
  onChange: (next: Record<string, any>) => void;
  onSubmit: (data: Record<string, any>) => void;
  onReset: () => void;
}

function isFieldVisible(
  prop: SchemaProperty,
  formData: Record<string, any>
): boolean {
  if (!prop.showIf) return true;
  const val = formData[prop.showIf.field];
  if ("is" in prop.showIf) return val === prop.showIf.is;
  if ("not" in prop.showIf) return val !== prop.showIf.not;
  return true;
}

function getEffectiveRequired(
  schema: TemplateSchema | undefined,
  formData: Record<string, any>
): Set<string> {
  const req = new Set<string>(schema?.required || []);

  if (schema?.if?.properties && schema?.then?.required) {
    const matches = Object.entries(schema.if.properties).every(
      ([k, cond]) => formData[k] === cond.const
    );
    if (matches) {
      schema.then.required.forEach((k) => req.add(k));
    }
  }

  return req;
}

export const SchemaForm: React.FC<SchemaFormProps> = ({
  schema,
  formData,
  onChange,
  onSubmit,
  onReset,
}) => {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [revealedSecrets, setRevealedSecrets] = useState<
    Record<string, boolean>
  >({});

  const properties = useMemo(
    () => Object.entries(schema?.properties || {}),
    [schema]
  );

  const requiredSet = useMemo(
    () => getEffectiveRequired(schema, formData),
    [schema, formData]
  );

  const updateField = (key: string, value: any) => {
    const next = { ...formData, [key]: value };
    onChange(next);
    if (errors[key]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    for (const [key, prop] of properties) {
      if (!prop || !isFieldVisible(prop, formData)) continue;
      const val = formData[key];
      const isRequired = requiredSet.has(key);

      if (isRequired) {
        if (
          val === undefined ||
          val === null ||
          (typeof val === "string" && val.trim() === "")
        ) {
          nextErrors[key] = "This field is required";
          continue;
        }
      }

      if (
        typeof val === "string" &&
        val.length > 0 &&
        prop.minLength &&
        val.length < prop.minLength
      ) {
        nextErrors[key] = `Must be at least ${prop.minLength} characters`;
      }

      if (
        (prop.type === "number" || prop.type === "integer") &&
        val !== "" &&
        val !== undefined
      ) {
        const num = Number(val);
        if (Number.isNaN(num)) {
          nextErrors[key] = "Must be a valid number";
        } else {
          if (prop.minimum !== undefined && num < prop.minimum) {
            nextErrors[key] = `Minimum value is ${prop.minimum}`;
          }
          if (prop.maximum !== undefined && num > prop.maximum) {
            nextErrors[key] = `Maximum value is ${prop.maximum}`;
          }
        }
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      onSubmit(formData);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      e.currentTarget.requestSubmit();
    }
  };

  if (properties.length === 0) {
    return (
      <form onSubmit={handleSubmit} className="schema-form">
        <p className="muted-note">This template has no configurable fields.</p>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary">
            Generate JSON
          </button>
        </div>
      </form>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      className="schema-form"
      noValidate
    >
      <div className="form-fields">
        {properties.map(([key, prop]) => {
          if (!prop || !isFieldVisible(prop, formData)) return null;
          const label = prop.title || key;
          const isRequired = requiredSet.has(key);
          const error = errors[key];
          const value = formData[key];

          // Boolean switch
          if (prop.type === "boolean") {
            return (
              <div key={key} className="field field-boolean">
                <label className="switch-row" htmlFor={`field-${key}`}>
                  <span className="switch-text">
                    <span className="field-label">
                      {label}
                      {isRequired && <span className="req">*</span>}
                    </span>
                    {prop.description && (
                      <span className="field-desc">{prop.description}</span>
                    )}
                  </span>
                  <input
                    id={`field-${key}`}
                    type="checkbox"
                    className="switch-input"
                    checked={Boolean(value)}
                    onChange={(e) => updateField(key, e.target.checked)}
                  />
                  <span className="switch-track" aria-hidden="true" />
                </label>
                <FieldError message={error} />
              </div>
            );
          }

          // Select (oneOf or enum)
          if (prop.oneOf || prop.enum) {
            const options = prop.oneOf
              ? prop.oneOf.map((opt) => ({
                  value: opt.enum?.[0] ?? "",
                  label: opt.title ?? String(opt.enum?.[0] ?? ""),
                }))
              : (prop.enum || []).map((val, idx) => ({
                  value: val,
                  label: prop.enumNames?.[idx] ?? String(val),
                }));

            return (
              <div key={key} className="field">
                <label className="field-label" htmlFor={`field-${key}`}>
                  {label}
                  {isRequired && <span className="req">*</span>}
                </label>
                <select
                  id={`field-${key}`}
                  className={`input input-select ${error ? "input-error" : ""}`}
                  value={value ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const matched = options.find((o) => String(o.value) === raw);
                    updateField(key, matched ? matched.value : raw);
                  }}
                >
                  {options.map((opt) => (
                    <option key={String(opt.value)} value={String(opt.value)}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {prop.description && (
                  <span className="field-desc">{prop.description}</span>
                )}
                <FieldError message={error} />
              </div>
            );
          }

          // Number / Integer
          if (prop.type === "number" || prop.type === "integer") {
            return (
              <div key={key} className="field">
                <label className="field-label" htmlFor={`field-${key}`}>
                  {label}
                  {isRequired && <span className="req">*</span>}
                </label>
                <input
                  id={`field-${key}`}
                  type="number"
                  step={prop.type === "integer" ? 1 : "any"}
                  min={prop.minimum}
                  max={prop.maximum}
                  className={`input ${error ? "input-error" : ""}`}
                  value={value ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value;
                    updateField(
                      key,
                      raw === ""
                        ? ""
                        : prop.type === "integer"
                        ? parseInt(raw, 10)
                        : parseFloat(raw)
                    );
                  }}
                />
                {prop.description && (
                  <span className="field-desc">{prop.description}</span>
                )}
                <FieldError message={error} />
              </div>
            );
          }

          // String (text / email / password)
          const isSecret =
            prop.format === "password" || prop.secret || prop.sensitive;
          const isRevealed = Boolean(revealedSecrets[key]);
          const inputType = isSecret
            ? isRevealed
              ? "text"
              : "password"
            : prop.format === "email"
            ? "email"
            : "text";

          return (
            <div key={key} className="field">
              <label className="field-label" htmlFor={`field-${key}`}>
                {label}
                {isRequired && <span className="req">*</span>}
              </label>
              <div className="input-wrap">
                <input
                  id={`field-${key}`}
                  type={inputType}
                  className={`input ${error ? "input-error" : ""} ${
                    isSecret ? "input-has-toggle" : ""
                  }`}
                  value={value ?? ""}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(e) => updateField(key, e.target.value)}
                />
                {isSecret && (
                  <button
                    type="button"
                    className="secret-toggle"
                    onClick={() =>
                      setRevealedSecrets((prev) => ({
                        ...prev,
                        [key]: !prev[key],
                      }))
                    }
                    title={isRevealed ? "Hide value" : "Show value"}
                    aria-label={isRevealed ? "Hide value" : "Show value"}
                  >
                    {isRevealed ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
                  </button>
                )}
              </div>
              {prop.description && (
                <span className="field-desc">{prop.description}</span>
              )}
              <FieldError message={error} />
            </div>
          );
        })}
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary">
          Generate JSON
          <kbd className="btn-kbd">⌘↵</kbd>
        </button>
        <button type="button" className="btn btn-ghost" onClick={onReset}>
          Reset defaults
        </button>
      </div>
    </form>
  );
};
