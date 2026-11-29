import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { sourceLabel } from '../utils/format';
import { formatIDR, formatWhatsapp } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import { MdAdd, MdOutlineSync, MdOutlineLocalShipping, MdContentCopy, MdCheck } from 'react-icons/md';

// Shows the short ID; the button copies the full public tracking link.
function CopyTrackingLink({ id }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/track/${id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt('Copy this tracking link:', `${window.location.origin}/track/${id}`);
    }
  };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <span className="mono cell-muted">{id.slice(-8)}</span>
      <button
        onClick={copy}
        title="Copy tracking link"
        aria-label="Copy tracking link"
        style={{ background: 'transparent', color: copied ? 'var(--success)' : 'var(--text-faint)', display: 'flex', padding: 2 }}
      >
        {copied ? <MdCheck /> : <MdContentCopy />}
      </button>
    </span>
  );
}

export default function OrderList() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/orders').then((r) => {
      setOrders(r.data);
      setLoading(false);
    });
  }, []);

  if (loading) return <Spinner fullPage label="Loading orders…" />;

  return (
    <div>
      <PageHeader
        title="Order List"
        subtitle={`${orders.length} total order${orders.length === 1 ? '' : 's'}`}
        action={
          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <Button variant="secondary" icon={<MdAdd />} onClick={() => navigate('/orders/new')}>
              New Order
            </Button>
            <Button icon={<MdOutlineSync />} onClick={() => navigate('/orders/update')}>
              Update Order Status
            </Button>
          </div>
        }
      />

      <Card padded={false}>
        {orders.length === 0 ? (
          <EmptyState
            icon={<MdOutlineLocalShipping />}
            title="No orders yet"
            description="Orders from WhatsApp and manual entries will appear here."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Buyer</th>
                <th>Product</th>
                <th>Qty</th>
                <th>Total</th>
                <th>Source</th>
                <th>Order status</th>
                <th>Payment</th>
                <th>Date</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o._id}>
                  <td><CopyTrackingLink id={o._id} /></td>
                  <td>
                    <div className="cell-primary">{o.buyer?.name}</div>
                    <div className="cell-secondary mono">{formatWhatsapp(o.buyer?.whatsapp)}</div>
                  </td>
                  <td>{o.product?.name}</td>
                  <td className="mono">{o.quantity} {o.product?.unit}</td>
                  <td className="mono">{formatIDR(o.totalAmount)}</td>
                  <td><Badge label={sourceLabel(o.source)} /></td>
                  <td><Badge label={o.orderStatus} /></td>
                  <td><Badge label={o.paymentStatus} /></td>
                  <td className="cell-muted">{new Date(o.createdAt).toLocaleDateString()}</td>
                  <td>
                    {o.paymentStatus === 'Unpaid' && (
                      <Button variant="secondary" size="sm" onClick={() => navigate(`/orders/${o._id}/payment`)}>
                        Payment QR
                      </Button>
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
