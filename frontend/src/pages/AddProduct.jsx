import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import FormField from '../components/ui/FormField';
import { formatIDR } from '../utils/format';
import { MdArrowBack } from 'react-icons/md';

export default function AddProduct() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', quantity: '0', kg: '', cogsPerKg: '', price: '', threshold: '50' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const previewPrice =
    Number(form.cogsPerKg) > 0 && Number(form.kg) > 0 && Number(form.quantity) > 0
      ? Math.round((Number(form.cogsPerKg) * Number(form.kg)) / Number(form.quantity))
      : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/products', {
        name: form.name,
        quantity: Number(form.quantity || 0),
        kg: form.kg === '' ? undefined : Number(form.kg),
        cogsPerKg: form.cogsPerKg === '' ? undefined : Number(form.cogsPerKg),
        price: form.price === '' ? undefined : Number(form.price),
        threshold: form.threshold === '' ? undefined : Number(form.threshold),
      });
      navigate('/stock');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add product');
      setSaving(false);
    }
  };

  return (
    <div className="form-card">
      <button className="back-link" onClick={() => navigate('/stock')}>
        <MdArrowBack /> Back to Stock List
      </button>
      <h1>Add Product</h1>
      <p style={{ color: 'var(--text-light)', marginBottom: 'var(--space-6)' }}>
        Create a product, then add stock to it manually or with the AI Stock-In.
        Use one product per size, for example &ldquo;Ayam 0.9&rdquo; and &ldquo;Ayam 0.8&rdquo;.
      </p>

      <Alert tone="danger">{error}</Alert>

      <Card>
        <form onSubmit={handleSubmit}>
          <FormField label="Product name" htmlFor="name">
            <input id="name" value={form.name} onChange={set('name')} required placeholder="e.g. Ayam 0.9" />
          </FormField>

          <FormField label="Initial stock (ekor)" htmlFor="quantity">
            <input id="quantity" type="number" min="0" step="1" value={form.quantity} onChange={set('quantity')} required />
          </FormField>

          <FormField label="Total weight of the initial stock (kg) — optional" htmlFor="kg">
            <input id="kg" type="number" min="0" step="any" value={form.kg} onChange={set('kg')} placeholder="e.g. 24.16" />
          </FormField>

          <FormField
            label="HPP per kg (IDR, what you pay) — optional"
            htmlFor="cogsPerKg"
            hint={
              previewPrice !== null
                ? `HPP per ekor = (${formatIDR(Number(form.cogsPerKg))}/kg × ${form.kg} kg) ÷ ${form.quantity} ekor = ${formatIDR(previewPrice)}`
                : 'With HPP and the weight, the HPP per ekor is calculated automatically.'
            }
          >
            <input id="cogsPerKg" type="number" min="0" step="any" value={form.cogsPerKg} onChange={set('cogsPerKg')} />
          </FormField>

          <FormField label="Selling price per ekor (IDR) — optional" htmlFor="price" hint="What buyers pay. Set it before taking orders.">
            <input id="price" type="number" min="0" step="any" value={form.price} onChange={set('price')} />
          </FormField>

          <FormField label="Low-stock threshold (ekor)" htmlFor="threshold">
            <input id="threshold" type="number" min="0" step="1" value={form.threshold} onChange={set('threshold')} />
          </FormField>

          <Button type="submit" fullWidth disabled={saving}>{saving ? 'Saving…' : 'Add Product'}</Button>
        </form>
      </Card>
    </div>
  );
}
