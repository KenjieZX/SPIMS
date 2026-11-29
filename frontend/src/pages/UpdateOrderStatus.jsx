import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import Badge from '../components/ui/Badge';
import FormField from '../components/ui/FormField';
import { MdArrowBack } from 'react-icons/md';

const STATUS_OPTIONS = ['Packaging', 'Ready for Collection', 'Sent'];

export default function UpdateOrderStatus() {
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState('');
  const [newStatus, setNewStatus] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const fetchOrders = () => api.get('/orders').then((r) => setOrders(r.data));
  useEffect(() => { fetchOrders(); }, []);

  const current = orders.find((o) => o._id === selected);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.put(`/orders/${selected}/status`, { orderStatus: newStatus });
      setSuccess(`Order status updated to "${newStatus}".`);
      setSelected('');
      setNewStatus('');
      fetchOrders();
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed');
    }
  };

  return (
    <div className="form-card">
      <button className="back-link" onClick={() => navigate('/orders')}>
        <MdArrowBack /> Back to Orders
      </button>
      <h1>Update Order Status</h1>
      <p style={{ color: 'var(--text-light)', marginBottom: 'var(--space-6)' }}>
        Change the progress status of a customer order.
      </p>

      <Alert tone="danger">{error}</Alert>
      <Alert tone="success">{success}</Alert>

      <Card>
        <form onSubmit={handleSubmit}>
          <FormField label="Select order" htmlFor="order">
            <select id="order" value={selected} onChange={(e) => setSelected(e.target.value)} required>
              <option value="">— Choose order —</option>
              {orders.map((o) => (
                <option key={o._id} value={o._id}>
                  #{o._id.slice(-8)} — {o.buyer?.name} — {o.product?.name} ({o.orderStatus})
                </option>
              ))}
            </select>
          </FormField>

          {current && (
            <div className="info-strip">
              <div className="info-strip__item">
                <span>Buyer:</span><strong>{current.buyer?.name}</strong>
              </div>
              <div className="info-strip__item">
                <span>Product:</span><strong>{current.product?.name}</strong>
              </div>
              <div className="info-strip__item">
                <span>Qty:</span><strong>{current.quantity} {current.product?.unit}</strong>
              </div>
              <div className="info-strip__item">
                <span>Current status:</span><Badge label={current.orderStatus} />
              </div>
            </div>
          )}

          <FormField label="New status">
            <div className="chip-group">
              {STATUS_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNewStatus(s)}
                  className={`chip ${newStatus === s ? 'chip--active' : ''}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </FormField>

          {current && newStatus === 'Sent' && !current.stockDeducted && (
            <Alert tone="warning">
              Marking this order as Sent removes {current.quantity} {current.product?.unit} of {current.product?.name} from stock.
            </Alert>
          )}
          {current && current.orderStatus === 'Sent' && newStatus && newStatus !== 'Sent' && (
            <Alert tone="warning">
              This order was already sent. Moving it back returns {current.quantity} {current.product?.unit} to stock.
            </Alert>
          )}

          <Button type="submit" fullWidth disabled={!selected || !newStatus}>
            Update Status
          </Button>
        </form>
      </Card>
    </div>
  );
}
