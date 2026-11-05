import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import FormField from '../components/ui/FormField';
import { MdArrowBack } from 'react-icons/md';

// Buyers order through WhatsApp, so the WhatsApp number is what identifies them.
const FIELDS = [
  { name: 'name', label: 'Full name', type: 'text', placeholder: 'Siti Rahayu', required: true },
  {
    name: 'whatsapp', label: 'WhatsApp number', type: 'tel', placeholder: '0812-3456-7890', required: true,
    hint: 'Used to match their WhatsApp orders. Start with 0 or the country code (e.g. +62).',
  },
  {
    name: 'email', label: 'Email address (optional)', type: 'email', placeholder: 'siti@example.com', required: false,
    hint: 'Only needed if the buyer wants to sign in with email.',
  },
  {
    name: 'password', label: 'Initial password', type: 'password', placeholder: '••••••••', required: true,
    hint: 'The buyer signs in to the portal with their WhatsApp number and this password.',
  },
];

const EMPTY = { name: '', whatsapp: '', email: '', password: '' };

export default function RegisterBuyer() {
  const [form, setForm] = useState(EMPTY);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await api.post('/users/register-buyer', form);
      setSuccess('Buyer registered successfully.');
      setForm(EMPTY);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="form-card">
      <button className="back-link" onClick={() => navigate('/users')}>
        <MdArrowBack /> Back to Users
      </button>
      <h1>Register New Buyer</h1>
      <p style={{ color: 'var(--text-light)', marginBottom: 'var(--space-6)' }}>
        Create a buyer account. Buyers place their orders through WhatsApp.
      </p>

      <Alert tone="danger">{error}</Alert>
      <Alert tone="success">{success}</Alert>

      <Card>
        <form onSubmit={handleSubmit}>
          {FIELDS.map((f) => (
            <FormField key={f.name} label={f.label} htmlFor={f.name} hint={f.hint}>
              <input
                id={f.name}
                name={f.name}
                type={f.type}
                value={form[f.name]}
                onChange={handleChange}
                placeholder={f.placeholder}
                required={f.required}
                autoComplete={f.name === 'password' ? 'new-password' : 'off'}
              />
            </FormField>
          ))}
          <Button type="submit" fullWidth disabled={saving}>
            {saving ? 'Registering…' : 'Register Buyer'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
