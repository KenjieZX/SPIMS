import './Spinner.css';

export default function Spinner({ label = 'Loading…', fullPage = false }) {
  return (
    <div className={fullPage ? 'spinner-wrap spinner-wrap--full' : 'spinner-wrap'}>
      <span className="spinner" aria-hidden="true" />
      <span className="spinner-wrap__label">{label}</span>
    </div>
  );
}
