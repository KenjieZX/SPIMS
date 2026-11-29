import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { homeFor } from '../utils/format';
import api from '../services/api';
import logo from '../assets/spimsLogo.png';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import { MdArrowBack } from 'react-icons/md';
import StatusStepper from '../components/ui/StatusStepper';
import './OrderTracking.css';

const STEPS = ['Packaging', 'Ready for Collection', 'Sent'];

export default function OrderTracking() {
  const { id: linkedId } = useParams();
  const [orderId, setOrderId] = useState(linkedId ?? '');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(linkedId));

  // Opened from a shared link (/track/:id) → look the order up immediately
  useEffect(() => {
    if (!linkedId) return;
    api.get(`/orders/track/${linkedId}`)
      .then((r) => setOrder(r.data))
      .catch((err) => setError(err.response?.data?.message || 'Order not found'))
      .finally(() => setLoading(false));
  }, [linkedId]);

  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleTrack = async (e) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    setLoading(true);
    try {
      const { data } = await api.get(`/orders/track/${orderId.trim()}`);
      setOrder(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Order not found');
    } finally {
      setLoading(false);
    }
  };

  const currentStep = order ? STEPS.indexOf(order.orderStatus) : -1;

  return (
    <div className="tracking">
      <div className="tracking__card">
        {user && (
          <button className="back-link tracking__back" onClick={() => navigate(homeFor(user.role))}>
            <MdArrowBack /> Back to dashboard
          </button>
        )}
        <div className="tracking__header">
          <img src={logo} alt="SPIMS" className="tracking__logo" />
          <h1 className="tracking__heading">Track your order</h1>
          <p className="tracking__subtitle">SPIMS — Smart Poultry Inventory Management</p>
        </div>

        <form onSubmit={handleTrack} className="tracking__form">
          <input
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            placeholder="Enter your order ID"
            required
          />
          <Button type="submit" disabled={loading}>
            {loading ? '…' : 'Track'}
          </Button>
        </form>

        {user && user.role === 'buyer' && (
          <button className="tracking__logout" onClick={handleLogout}>
            Logout
          </button>
        )}

        <Alert tone="danger">{error}</Alert>

        {order && (
          <div className="tracking__result">
            <div className="tracking__summary">
              <div><span>Buyer</span><strong>{order.buyerName}</strong></div>
              <div><span>Product</span><strong>{order.product}</strong></div>
              <div><span>Quantity</span><strong>{order.quantity}</strong></div>
              <div><span>Payment</span><Badge label={order.paymentStatus} /></div>
            </div>

            <StatusStepper steps={STEPS} currentStep={currentStep} />

            <div className="tracking__status-badge">
              <Badge label={order.orderStatus} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
