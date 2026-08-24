import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import { MdOutlineSync, MdOutlineLocalShipping } from 'react-icons/md';

export default function OrderList() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/orders').then((r) => {
      setOrders(r.data);
      setLoading(false);
    });
  }, []);

  if (loading) return <Spinner fullPage label="Loading orders…" />;

  return (
    <div>
      <PageHeader
        title="Order List"
        subtitle={`${orders.length} total order${orders.length === 1 ? '' : 's'}`}
        action={
          <Button icon={<MdOutlineSync />} onClick={() => navigate('/orders/update')}>
            Update Order Status
          </Button>
        }
      />

      <Card padded={false}>
        {orders.length === 0 ? (
          <EmptyState
            icon={<MdOutlineLocalShipping />}
            title="No orders yet"
            description="Orders placed by buyers will appear here."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Buyer</th>
                <th>Product</th>
                <th>Qty</th>
                <th>Order status</th>
                <th>Payment</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o._id}>
                  <td className="mono cell-muted">{o._id.slice(-8)}</td>
                  <td>
                    <div className="cell-primary">{o.buyer?.name}</div>
                    <div className="cell-secondary">{o.buyer?.phone}</div>
                  </td>
                  <td>{o.product?.name}</td>
                  <td className="mono">{o.quantity} {o.product?.unit}</td>
                  <td><Badge label={o.orderStatus} /></td>
                  <td><Badge label={o.paymentStatus} /></td>
                  <td className="cell-muted">{new Date(o.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
