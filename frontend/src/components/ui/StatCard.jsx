import './StatCard.css';

/**
 * Dashboard metric tile. The thin top bar is the "cold-chain gauge" signature
 * motif used consistently for stock-level / status framing across the app.
 */
export default function StatCard({ title, value, icon, tone = 'blue', hint }) {
  return (
    <div className={`stat-card stat-card--${tone}`}>
      <div className="stat-card__gauge" />
      <div className="stat-card__row">
        <div>
          <div className="stat-card__title">{title}</div>
          <div className="stat-card__value mono">{value}</div>
          {hint && <div className="stat-card__hint">{hint}</div>}
        </div>
        {icon && <div className="stat-card__icon">{icon}</div>}
      </div>
    </div>
  );
}
