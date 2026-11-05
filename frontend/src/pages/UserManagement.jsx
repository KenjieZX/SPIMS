import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { formatWhatsapp } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import { MdPersonAddAlt, MdOutlineGroup, MdOutlineBadge } from 'react-icons/md';

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchUsers = () => api.get('/users').then((r) => {
    setUsers(r.data);
    setLoading(false);
  });
  useEffect(() => { fetchUsers(); }, []);

  const deactivate = async (id) => {
    if (!confirm('Deactivate this user? They will no longer be able to sign in.')) return;
    try {
      await api.patch(`/users/${id}/deactivate`);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not deactivate user');
    }
  };

  if (loading) return <Spinner fullPage label="Loading users…" />;

  return (
    <div>
      <PageHeader
        title="User Management"
        subtitle="Manage system user accounts"
        action={
          <>
            <Button variant="secondary" icon={<MdOutlineBadge />} onClick={() => navigate('/users/staff/new')}>
              Add Staff
            </Button>
            <Button icon={<MdPersonAddAlt />} onClick={() => navigate('/users/register')}>
              Register Buyer
            </Button>
          </>
        }
      />

      <Card padded={false}>
        {users.length === 0 ? (
          <EmptyState
            icon={<MdOutlineGroup />}
            title="No users yet"
            description="Registered staff and buyer accounts will appear here."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>WhatsApp</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="cell-primary">{u.name}</td>
                  <td>{u.email || '—'}</td>
                  <td className="mono">{formatWhatsapp(u.whatsapp)}</td>
                  <td style={{ textTransform: 'capitalize' }}>{u.role}</td>
                  <td><Badge label={u.isActive ? 'Active' : 'Inactive'} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button variant="secondary" size="sm" onClick={() => navigate(`/users/${u._id}/edit`)}>
                        Edit
                      </Button>
                      {u.isActive && (
                        <Button variant="danger" size="sm" onClick={() => deactivate(u._id)}>
                          Deactivate
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
