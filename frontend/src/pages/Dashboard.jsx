import { useEffect, useState } from 'react';
import api from '../services/api';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import { Card, CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import { MdOutlineInventory2, MdOutlineWarningAmber, MdOutlineLocalShipping, MdOutlineInbox, MdOutlinePayments } from 'react-icons/md';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/products/dashboard')
      .then((r) => setData(r.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load the dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner fullPage label="Loading dashboard…" />;
  if (error || !data) return <Alert tone="danger">{error || 'No data'}</Alert>;

  return (
    <div>
      <PageHeader
        title="Inventory Dashboard"
        subtitle={`System overview — ${new Date().toLocaleDateString('en-GB', { dateStyle: 'full' })}`}
      />

      <div className="stat-grid">
        <StatCard
          title="Total Products"
          value={data.totalProducts}
          icon={<MdOutlineInventory2 />}
          tone="blue"
        />
        <StatCard
          title="Low Stock Items"
          value={data.lowStock}
          icon={<MdOutlineWarningAmber />}
          tone="warning"
          hint={data.lowStock > 0 ? 'Needs attention' : 'All within range'}
        />
        <StatCard
          title="Pending Orders"
          value={data.pendingOrders}
          icon={<MdOutlineLocalShipping />}
          tone="purple"
        />
        <StatCard
          title="Payments to Verify"
          value={data.awaitingPayments}
          icon={<MdOutlinePayments />}
          tone="success"
          hint={data.awaitingPayments > 0 ? 'Buyers say they have paid' : 'Nothing waiting'}
        />
      </div>

      <Card padded={false}>
        <CardHeader title="Recent Stock Activity" subtitle="Most recently updated products" />
        {data.recentProducts.length === 0 ? (
          <EmptyState
            icon={<MdOutlineInbox />}
            title="No stock activity yet"
            description="Updates to product quantities will show up here."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Quantity</th>
                <th>Unit</th>
                <th>Status</th>
                <th>Last updated</th>
              </tr>
            </thead>
            <tbody>
              {data.recentProducts.map((p) => (
                <tr key={p._id}>
                  <td style={{ fontWeight: 600 }}>{p.name}</td>
                  <td className="mono">{p.quantity}</td>
                  <td>{p.unit}</td>
                  <td><Badge label={p.status} /></td>
                  <td style={{ color: 'var(--text-light)' }}>
                    {new Date(p.updatedAt).toLocaleDateString()}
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
