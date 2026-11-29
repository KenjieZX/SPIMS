import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import FormField from '../components/ui/FormField';
import { formatIDR } from '../utils/format';
import { MdArrowBack } from 'react-icons/md';

export default function UpdateStock() {
  const [products, setProducts] = useState([]);
  const [searchParams] = useSearchParams();
  // Arriving from the Stock List's edit icon preselects that product
  const [selectedId, setSelectedId] = useState(searchParams.get('product') ?? '');
  const [quantity, setQuantity] = useState('');
  const [kg, setKg] = useState('');
  const [reason, setReason] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/products').then((r) => setProducts(r.data));
  }, []);

  const current = products.find((p) => p._id === selectedId);
  // price per ekor = (COGS per kg × kg) / ekor
  const previewPrice =
    current?.cogsPerKg > 0 && Number(kg) > 0 && Number(quantity) > 0
      ? Math.round((current.cogsPerKg * Number(kg)) / Number(quantity))
      : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.put(`/products/${selectedId}/stock`, {
        quantity: Number(quantity),
        kg: kg === '' ? undefined : Number(kg),
        reason,
      });
      setSuccess('Stock updated successfully.');
      setQuantity('');
      setKg('');
      setReason('');
      setSelectedId('');
      api.get('/products').then((r) => setProducts(r.data));
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed');
    }
  };

  return (
    <div className="form-card">
      <button className="back-link" onClick={() => navigate('/stock')}>
        <MdArrowBack /> Back to Stock List
      </button>
      <h1>Update Stock Manually</h1>
      <p style={{ color: 'var(--text-light)', marginBottom: 'var(--space-6)' }}>
        Adjust the recorded quantity for a product — for example, after an AI
        count correction or a physical recount.
      </p>

      <Alert tone="danger">{error}</Alert>
      <Alert tone="success">{success}</Alert>

      <Card>
        <form onSubmit={handleSubmit}>
          <FormField label="Select product" htmlFor="product">
            <select id="product" value={selectedId} onChange={(e) => setSelectedId(e.target.value)} required>
              <option value="">— Choose product —</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} (current: {p.quantity} {p.unit})
                </option>
              ))}
            </select>
          </FormField>

          {current && (
            <div className="info-strip">
              <div className="info-strip__item">
                <span>Current stock:</span>
                <strong>{current.quantity} {current.unit}</strong>
              </div>
              <div className="info-strip__item">
                <span>Status:</span>
                <strong style={{ textTransform: 'capitalize' }}>{current.status}</strong>
              </div>
            </div>
          )}

          <FormField label={`New quantity (${current?.unit ?? 'ekor'})`} htmlFor="quantity">
            <input
              id="quantity"
              type="number"
              min="0"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
              placeholder="Number of ekor in stock"
            />
          </FormField>

          <FormField
            label="Total weight of these ekor (kg) — optional"
            htmlFor="kg"
            hint={
              previewPrice !== null
                ? `Price per ekor = (COGS ${formatIDR(current.cogsPerKg)}/kg × ${kg} kg) ÷ ${quantity} ekor = ${formatIDR(previewPrice)}`
                : current && !(current.cogsPerKg > 0)
                  ? 'Set the COGS per kg in the Stock List to get a price per ekor.'
                  : 'Used only to calculate the price per ekor. Stock is counted in ekor.'
            }
          >
            <input
              id="kg"
              type="number"
              min="0"
              step="any"
              value={kg}
              onChange={(e) => setKg(e.target.value)}
              placeholder="e.g. 22.5"
            />
          </FormField>

          <FormField label="Reason for adjustment" htmlFor="reason">
            <input
              id="reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              placeholder="e.g. AI count correction, physical recount"
            />
          </FormField>

          <Button type="submit" fullWidth>Update Stock</Button>
        </form>
      </Card>
    </div>
  );
}
