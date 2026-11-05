import { useEffect, useState } from 'react';
import api from '../services/api';
import { formatIDR, formatWhatsapp } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import { MdOutlinePayments } from 'react-icons/md';

const FILTERS = ['Submitted', 'Pending', 'Verified', 'Rejected', 'All'];

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('Submitted');
  const [busyId, setBusyId] = useState(null);

  const load = () => api.get('/payments').then((r) => {
    setPayments(r.data);
    setLoading(false);
  });
  useEffect(() => { load(); }, []);

  const decide = async (payment, approved) => {
    let note;
    if (approved) {
      if (!confirm(`Confirm you received ${formatIDR(payment.amount)} for ${payment.reference}?`)) return;
    } else {
      note = window.prompt('Reason for rejecting this payment (the buyer will need a new QR):');
      if (note === null) return;
    }
    setBusyId(payment._id);
    try {
      await api.patch(`/payments/${payment._id}/verify`, { approved, note });
      await load();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not update payment');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <Spinner fullPage label="Loading payments…" />;

  const count = (f) => (f === 'All' ? payments.length : payments.filter((p) => p.status === f).length);
  const visible = filter === 'All' ? payments : payments.filter((p) => p.status === filter);

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle="Check incoming QR payments against your bank or e-wallet, then verify or reject them."
      />

      <div className="chip-group" style={{ marginBottom: 'var(--space-5)' }}>
        {FILTERS.map((f) => (
          <button
            key={f}
            className={`chip ${filter === f ? 'chip--active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f} ({count(f)})
          </button>
        ))}
      </div>

      <Card padded={false}>
        {visible.length === 0 ? (
          <EmptyState
            icon={<MdOutlinePayments />}
            title={`No ${filter === 'All' ? '' : filter.toLowerCase() + ' '}payments`}
            description="Payments appear here once a QR has been generated for an order."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Buyer</th>
                <th>Order</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p._id}>
                  <td className="mono cell-primary">
                    {p.reference}
                    {p.isDemo && <div className="cell-secondary">demo QR</div>}
                  </td>
                  <td>
                    <div className="cell-primary">{p.order?.buyer?.name ?? '—'}</div>
                    <div className="cell-secondary mono">{formatWhatsapp(p.order?.buyer?.whatsapp)}</div>
                  </td>
                  <td>
                    {p.order?.product?.name}
                    <div className="cell-secondary mono">{p.order?.quantity} {p.order?.product?.unit}</div>
                  </td>
                  <td className="mono cell-primary">{formatIDR(p.amount)}</td>
                  <td>
                    <Badge label={p.status} />
                    {p.note && <div className="cell-secondary">{p.note}</div>}
                  </td>
                  <td className="cell-muted">{new Date(p.createdAt).toLocaleString()}</td>
                  <td>
                    {['Pending', 'Submitted'].includes(p.status) && (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <Button size="sm" disabled={busyId === p._id} onClick={() => decide(p, true)}>
                          Verify
                        </Button>
                        <Button size="sm" variant="danger" disabled={busyId === p._id} onClick={() => decide(p, false)}>
                          Reject
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
