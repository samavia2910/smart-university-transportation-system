import { useId, useState } from "react";

import { readError } from "../services/api.js";

/** One labelled input. `field` is { name, label, type, options, required, help, ... }. */
export function Field({ field, value, error, onChange }) {
  const id = useId();
  const { name, label, type = "text", options, help, wide, nullable, placeholder, ...rest } = field;
  const common = {
    id, name, "aria-invalid": Boolean(error), "aria-describedby": error || help ? `${id}-note` : undefined,
    ...rest,
  };
  const note = error
    ? <div id={`${id}-note`} className="field-error">{error}</div>
    : help && <div id={`${id}-note`} className="form-text">{help}</div>;

  if (type === "checkbox") {
    return (
      <div className="col-12">
        <div className="form-check form-switch">
          <input {...common} type="checkbox" role="switch" className="form-check-input" checked={Boolean(value)}
            onChange={(event) => onChange(name, event.target.checked)} />
          <label className="form-check-label" htmlFor={id}>{label}</label>
        </div>
        {note}
      </div>
    );
  }
  const className = `${type === "select" ? "form-select" : "form-control"} ${error ? "is-invalid" : ""}`;
  const change = (event) => onChange(name, event.target.value);
  return (
    <div className={wide || type === "textarea" ? "col-12" : "col-sm-6"}>
      <label className="form-label" htmlFor={id}>{label}{!rest.required && <span className="optional"> optional</span>}</label>
      {type === "select" ? (
        <select {...common} className={className} value={value ?? ""} onChange={change}>
          <option value="">{placeholder || "Choose…"}</option>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      ) : type === "textarea" ? (
        <textarea {...common} rows={4} className={className} placeholder={placeholder} value={value ?? ""} onChange={change} />
      ) : (
        <input {...common} type={type} className={className} placeholder={placeholder} value={value ?? ""} onChange={change} />
      )}
      {note}
    </div>
  );
}

/** Form state, submission and server-side validation messages in one place. */
export default function Form({ fields, initial, onSubmit, submitLabel, onCancel }) {
  const [values, setValues] = useState(initial || {});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const list = typeof fields === "function" ? fields(values) : fields;

  const change = (name, value) => {
    setValues((old) => ({ ...old, [name]: value }));
    setErrors((old) => ({ ...old, [name]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    setProblem("");
    try {
      // Empty optional dates, numbers and links are "not set", which the API expects as null.
      const payload = Object.fromEntries(list.map(({ name, type, nullable }) => {
        const value = values[name];
        if (type === "checkbox") return [name, Boolean(value)];
        return [name, nullable && (value === "" || value === undefined) ? null : value ?? ""];
      }));
      await onSubmit(payload, () => setValues(initial || {}));
    } catch (error) {
      if (!error.isAxiosError) throw error;
      const { message, fields: fieldErrors } = readError(error);
      setErrors(fieldErrors);
      const hidden = Object.entries(fieldErrors).filter(([key]) => !list.some((field) => field.name === key));
      setProblem(hidden.length ? hidden.map(([, text]) => text).join(" ") : message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <div className="row g-3">
        {list.map((field) => (
          <Field key={field.name} field={field} value={values[field.name]} error={errors[field.name]} onChange={change} />
        ))}
      </div>
      {problem && <div className="alert alert-danger mt-3 mb-0" role="alert">{problem}</div>}
      <div className="form-actions">
        {onCancel && <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Please wait…" : submitLabel}</button>
      </div>
    </form>
  );
}
