import './Badge.css';

// Maps known status strings to a semantic tone. Falls back to 'neutral'.
const STATUS_TONE = {
  // stock
  sufficient: 'success',
  low:        'warning',
  // orders
  packaging:               'info',
  'ready for collection':  'warning',
  sent:                    'success',
  // payment
  paid:   'success',
  unpaid: 'danger',
  // payments
  pending:   'warning',
  submitted: 'info',
  verified:  'success',
  rejected:  'danger',
  // order source
  whatsapp: 'success',
  web:      'neutral',
  manual:   'info',
  // users
  active:   'success',
  inactive: 'neutral',
};

export default function Badge({ label, tone }) {
  const resolvedTone = tone || STATUS_TONE[String(label).toLowerCase()] || 'neutral';
  return (
    <span className={`badge badge--${resolvedTone}`}>
      <span className="badge__dot" />
      {label}
    </span>
  );
}
