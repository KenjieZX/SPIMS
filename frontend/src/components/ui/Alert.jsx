import './Alert.css';

const ICONS = { success: '✓', danger: '!', warning: '!', info: 'i' };

export default function Alert({ tone = 'info', children }) {
  if (!children) return null;
  return (
    <div className={`alert alert--${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <span className="alert__icon">{ICONS[tone] ?? 'i'}</span>
      <span>{children}</span>
    </div>
  );
}
