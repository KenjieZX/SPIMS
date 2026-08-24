import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import FormField from '../components/ui/FormField';
import { MdArrowBack } from 'react-icons/md';

const FIELDS = [
  { name: 'name', label: 'Full name', type: 'text', placeholder: 'John Doe', required: true },
  { name: 'email', label: 'Email address', type: 'email', placeholder: 'john@example.com', required: true },
  { name: 'password', label: 'Initial password', type: 'password', placeholder: '••••••••', required: true },
  { name: 'phone', label: 'Phone number', type: 'tel', placeholder: '+62…', required: false },
  { name: 'whatsapp', label: 'WhatsApp number', type: 'tel', placeholder: '+62…', required: false },
];

export default function RegisterBuyer() {
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', whatsapp: '' });
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.post('/users/register-buyer', form);
      setSuccess('Buyer registered successfully.');
      setForm({ name: '', email: '', password: '', phone: '', whatsapp: '' });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    }
  };

  return (
    <div className="form-card">
      <button className="back-link" onClick={() => navigate('/users')}>
        <MdArrowBack /> Back to Users
      </button>
      <h1>Register New Buyer</h1>
      <p style={{ color: 'var(--text-light)', marginBottom: 'var(--space-6)' }}>
        Create a buyer account for ordering purposes.
      </p>

      <Alert tone="danger">{error}</Alert>
      <Alert tone="success">{success}</Alert>

      <Card>
        <form onSubmit={handleSubmit}>
          {FIELDS.map((f) => (
            <FormField key={f.name} label={f.label} htmlFor={f.name}>
              <input
                id={f.name}
                name={f.name}
                type={f.type}
                value={form[f.name]}
                onChange={handleChange}
                placeholder={f.placeholder}
                required={f.required}
              />
            </FormField>
          ))}
          <Button type="submit" fullWidth>Register Buyer</Button>
        </form>
      </Card>
    </div>
  );
}
