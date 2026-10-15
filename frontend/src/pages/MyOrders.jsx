import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { formatIDR } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import StatusStepper from '../components/ui/StatusStepper';
import { MdOutlineReceiptLong } from 'react-icons/md';

const STEPS = ['Packaging', 'Ready for Collection', 'Sent'];

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/orders/mine')
      .then((r) => setOrders(r.data))
      .catch(() => setError('Could not load your orders'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner fullPage label="Loading your orders…" />;

  return (
    <div>
      <PageHeader
        title="My Orders"
        subtitle={error || `${orders.length} order${orders.length === 1 ? '' : 's'}`}
      />

      {orders.length === 0 ? (
        <EmptyState
          icon={<MdOutlineReceiptLong />}
          title="No orders yet"
          description="Orders you place through WhatsApp will show up here, with live status and payment."
        />
      ) : (
        <div className="order-grid">
          {orders.map((o) => {
            const unpaid = o.paymentStatus === 'Unpaid';
            return (
              <div key={o._id} className="order-card">
                <div className="order-card__top">
                  <div>
                    <div className="order-card__product">{o.product?.name}</div>
                    <div className="cell-secondary mono">
                      #{o._id.slice(-8)} · {new Date(o.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="order-card__total mono">{formatIDR(o.totalAmount)}</div>
                </div>

                <div className="order-card__qty mono">{o.quantity} {o.product?.unit}</div>

                <StatusStepper steps={STEPS} currentStep={STEPS.indexOf(o.orderStatus)} />

                <div className="order-card__footer">
                  {o.paymentSubmitted ? (
                    <Badge label="Awaiting verification" tone="info" />
                  ) : (
                    <Badge label={o.paymentStatus} />
                  )}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/track/${o._id}`)}>
                      Track
                    </Button>
                    {unpaid && (
                      <Button size="sm" onClick={() => navigate(`/my-orders/${o._id}/pay`)}>
                        {o.paymentSubmitted ? 'View payment' : 'Pay now'}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
