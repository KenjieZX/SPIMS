import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { formatIDR, formatWhatsapp } from '../utils/format';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import FormField from '../components/ui/FormField';
import Spinner from '../components/ui/Spinner';
import { MdArrowBack } from 'react-icons/md';

const EMPTY = { buyer: '', product: '', quantity: '', notes: '', paidInPerson: false };

// Staff entry for walk-in / physical purchases that did not come through WhatsApp.
export default function NewOrder() {
  const [buyers, setBuyers] = useState(null);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([api.get('/users/buyers'), api.get('/products')])
      .then(([b, p]) => { setBuyers(b.data); setProducts(p.data); })
      .catch((e) => { setBuyers([]); setError(e.response?.data?.message || 'Could not load buyers and products'); });
  }, []);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const product = products.find((p) => p._id === form.product);
  const qty = Number(form.quantity);
  const total = product && qty > 0 ? Math.round(qty * product.price) : 0;
  const overStock = product && qty > product.quantity;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess(''); setSaving(true);
    try {
      const { data } = await api.post('/orders', { ...form, quantity: qty });
      setSuccess(`Order created: ${formatIDR(data.totalAmount)}${form.paidInPerson ? ', marked as paid' : ''}.`);
      setForm(EMPTY);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create the order');
    } finally {
      setSaving(false);
    }
  };

  if (!buyers) return <Spinner fullPage label="Loading…" />;

  return (
    <div className="form-card">
      <button className="back-link" onClick={() => navigate('/orders')}><MdArrowBack /> Back to Orders</button>
      <h1>New Order</h1>
      <p style={{ color: 'var(--text-light)', marginBottom: 'var(--space-6)' }}>
        For customers who buy in person instead of ordering through WhatsApp.
      </p>

      <Alert tone="danger">{error}</Alert>
      <Alert tone="success">{success}</Alert>

      <Card>
        <form onSubmit={submit}>
          <FormField label="Buyer" htmlFor="buyer" hint="Not listed? Ask an admin to register them under Users → Register Buyer.">
            <select id="buyer" name="buyer" value={form.buyer} onChange={set} required>
              <option value="">Select a buyer…</option>
              {buyers.map((b) => <option key={b._id} value={b._id}>{b.name} · {formatWhatsapp(b.whatsapp)}</option>)}
            </select>
          </FormField>

          <FormField label="Product" htmlFor="product">
            <select id="product" name="product" value={form.product} onChange={set} required>
              <option value="">Select a product…</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>{p.name} · {formatIDR(p.price)}/{p.unit} · stock {p.quantity}</option>
              ))}
            </select>
          </FormField>

          <FormField
            label={`Quantity${product ? ` (${product.unit})` : ''}`}
            htmlFor="quantity"
            hint={overStock ? `More than the ${product.quantity} ${product.unit} recorded in stock. Update stock if this is correct.` : undefined}
          >
            <input id="quantity" name="quantity" type="number" min="1" step="1" value={form.quantity} onChange={set} required />
          </FormField>

          <FormField label="Notes (optional)" htmlFor="notes">
            <input id="notes" name="notes" type="text" value={form.notes} onChange={set} placeholder="e.g. Picked up at the counter" />
          </FormField>

          <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: 'var(--space-4) 0' }}>
            <input type="checkbox" name="paidInPerson" checked={form.paidInPerson} onChange={set} style={{ width: 'auto' }} />
            Paid in person (cash)
          </label>

          {total > 0 && <p style={{ marginBottom: 'var(--space-4)' }}><strong>Total: {formatIDR(total)}</strong></p>}

          <Button type="submit" fullWidth disabled={saving}>{saving ? 'Creating…' : 'Create Order'}</Button>
        </form>
      </Card>
    </div>
  );
}
