import './FormField.css';

export default function FormField({ label, htmlFor, hint, children }) {
  return (
    <div className="form-field">
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && <div className="form-field__hint">{hint}</div>}
    </div>
  );
}
