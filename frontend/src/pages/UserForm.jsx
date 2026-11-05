import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import Spinner from '../components/ui/Spinner';
import FormField from '../components/ui/FormField';
import { MdArrowBack } from 'react-icons/md';

const EMPTY = { name: '', email: '', password: '', phone: '', whatsapp: '', isActive: 'true' };
const WA_HINT = 'Start with 0 or the country code (e.g. +62). Buyers order through this number.';

/**
 * One form for two jobs:
 *  - /users/staff/new   → add a staff account
 *  - /users/:id/edit    → edit any existing user (role is never editable)
 */
export default function UserForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [role, setRole] = useState('staff'); // buyers: WhatsApp required, email optional
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    api.get('/users')
      .then((r) => {
        const u = r.data.find((x) => x._id === id);
        if (!u) return setError('User not found');
        setRole(u.role);
        setForm({
          name: u.name || '',
          email: u.email || '',
          password: '',
          phone: u.phone || '',
          whatsapp: u.whatsapp ? `+${u.whatsapp}` : '',
          isActive: String(u.isActive),
        });
      })
      .catch(() => setError('Could not load user'))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      if (isEdit) {
        const payload = { ...form, isActive: form.isActive === 'true' };
        if (!payload.password) delete payload.password; // blank = keep current password
        await api.put(`/users/${id}`, payload);
        setSuccess('User updated.');
        setForm((f) => ({ ...f, password: '' }));
      } else {
        await api.post('/users/staff', form);
        setSuccess('Staff account created.');
        setForm(EMPTY);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner fullPage label="Loading user…" />;

  return (
    <div className="form-card">
      <button className="back-link" onClick={() => navigate('/users')}>
        <MdArrowBack /> Back to Users
      </button>
      <h1>{isEdit ? `Edit ${role === 'admin' ? 'Admin' : role === 'buyer' ? 'Buyer' : 'Staff'}` : 'Add Staff Account'}</h1>
      <p style={{ color: 'var(--text-light)', marginBottom: 'var(--space-6)' }}>
        {isEdit
          ? 'Update contact details, reset a password, or enable/disable the account.'
          : 'Create a staff account with access to stock and order management.'}
      </p>

      <Alert tone="danger">{error}</Alert>
      <Alert tone="success">{success}</Alert>

      <Card>
        <form onSubmit={handleSubmit}>
          <FormField label="Full name" htmlFor="name">
            <input id="name" name="name" value={form.name} onChange={handleChange} required />
          </FormField>
          <FormField label={role === 'buyer' ? 'Email address (optional)' : 'Email address'} htmlFor="email">
            <input id="email" name="email" type="email" value={form.email} onChange={handleChange} required={role !== 'buyer'} />
          </FormField>
          <FormField label={role === 'buyer' ? 'WhatsApp number' : 'WhatsApp number (optional)'} htmlFor="whatsapp" hint={WA_HINT}>
            <input id="whatsapp" name="whatsapp" type="tel" value={form.whatsapp} onChange={handleChange} required={role === 'buyer'} />
          </FormField>
          <FormField
            label={isEdit ? 'New password' : 'Initial password'}
            htmlFor="password"
            hint={isEdit ? 'Leave blank to keep the current password.' : undefined}
          >
            <input
              id="password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              required={!isEdit}
              autoComplete="new-password"
            />
          </FormField>
          <FormField label="Other phone number (optional)" htmlFor="phone">
            <input id="phone" name="phone" type="tel" value={form.phone} onChange={handleChange} />
          </FormField>
          {isEdit && (
            <FormField label="Account status" htmlFor="isActive">
              <select id="isActive" name="isActive" value={form.isActive} onChange={handleChange}>
                <option value="true">Active</option>
                <option value="false">Inactive (cannot sign in)</option>
              </select>
            </FormField>
          )}
          <Button type="submit" fullWidth disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create staff account'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
