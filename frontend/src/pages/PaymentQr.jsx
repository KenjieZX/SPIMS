import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { formatIDR } from '../utils/format';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import { MdArrowBack } from 'react-icons/md';

/**
 * Generate QR Payment. One page, two audiences:
 *  mode="staff" → opened from the Order List for any order
 *  mode="buyer" → opened from My Orders for the buyer's own order
 */
export default function PaymentQr({ mode }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const isBuyer = mode === 'buyer';
  const backTo = isBuyer ? '/my-orders' : '/orders';

  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const request = () =>
    isBuyer ? api.get(`/payments/mine/${id}`) : api.post(`/payments/order/${id}/qr`);

  const requested = useRef(null); // StrictMode runs effects twice in dev — ask for the QR once per order

  useEffect(() => {
    if (requested.current === `${isBuyer}-${id}`) return;
    requested.current = `${isBuyer}-${id}`;
    (isBuyer ? api.get(`/payments/mine/${id}`) : api.post(`/payments/order/${id}/qr`))
      .then((r) => setPayment(r.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load payment'))
      .finally(() => setLoading(false));
  }, [id, isBuyer]);

  const markPaid = async () => {
    setSubmitting(true);
    setError('');
    try {
      await api.post(`/payments/mine/${id}/submit`);
      setPayment((await request()).data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit payment');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner fullPage label="Preparing payment…" />;

  return (
    <div className="form-card" style={{ maxWidth: 720 }}>
      <button className="back-link" onClick={() => navigate(backTo)}>
        <MdArrowBack /> Back to {isBuyer ? 'My Orders' : 'Orders'}
      </button>
      <h1>Payment QR</h1>
      <p style={{ color: 'var(--text-light)', marginBottom: 'var(--space-6)' }}>
        {isBuyer
          ? 'Scan with your e-wallet or mobile banking app and pay the exact amount.'
          : 'Show or send this QR to the buyer. Verify the payment once it arrives.'}
      </p>

      <Alert tone="danger">{error}</Alert>

      {payment && (
        <>
          {payment.isDemo && (
            <Alert tone="warning">
              Demo QR — this code cannot be paid. Set QRIS_STATIC on the server to issue real QRIS codes.
            </Alert>
          )}

          <Card>
            <div className="pay-layout">
              <div className="qr-box">
                <img src={payment.qrDataUrl} alt={`Payment QR for ${payment.reference}`} />
              </div>

              <div className="pay-details">
                <div className="pay-details__label">Amount to pay</div>
                <div className="pay-details__amount mono">{formatIDR(payment.amount)}</div>

                <div className="pay-details__row">
                  <span>Reference</span>
                  <strong className="mono">{payment.reference}</strong>
                </div>
                <div className="pay-details__row">
                  <span>Status</span>
                  <Badge label={payment.status} />
                </div>

                {payment.status === 'Verified' && (
                  <Alert tone="success">Payment received and verified. Thank you!</Alert>
                )}
                {payment.status === 'Submitted' && (
                  <Alert tone="info">
                    {isBuyer
                      ? 'Waiting for the shop to confirm your payment.'
                      : 'The buyer says they have paid — confirm it on the Payments page.'}
                  </Alert>
                )}

                {isBuyer && payment.status === 'Pending' && (
                  <Button fullWidth onClick={markPaid} disabled={submitting}>
                    {submitting ? 'Submitting…' : "I've paid"}
                  </Button>
                )}
                {!isBuyer && ['Pending', 'Submitted'].includes(payment.status) && (
                  <Button fullWidth variant="secondary" onClick={() => navigate('/payments')}>
                    Go to Payments
                  </Button>
                )}
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
