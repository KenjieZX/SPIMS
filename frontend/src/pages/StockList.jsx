import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import { MdEditNote, MdOutlineInventory2 } from 'react-icons/md';

export default function StockList() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/products').then((r) => {
      setProducts(r.data);
      setLoading(false);
    });
  }, []);

  if (loading) return <Spinner fullPage label="Loading stock…" />;

  return (
    <div>
      <PageHeader
        title="Stock List"
        subtitle={`${products.length} product${products.length === 1 ? '' : 's'} in inventory`}
        action={
          <Button icon={<MdEditNote />} onClick={() => navigate('/stock/update')}>
            Update Stock Manually
          </Button>
        }
      />

      <Card padded={false}>
        {products.length === 0 ? (
          <EmptyState
            icon={<MdOutlineInventory2 />}
            title="No products yet"
            description="Products added to inventory will appear here."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Product name</th>
                <th>Quantity</th>
                <th>Unit</th>
                <th>Stock status</th>
                <th>Last updated</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p, i) => (
                <tr key={p._id}>
                  <td className="cell-muted">{i + 1}</td>
                  <td className="cell-primary">{p.name}</td>
                  <td
                    className="mono"
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: p.status === 'low' ? 'var(--warning)' : 'var(--navy)',
                    }}
                  >
                    {p.quantity}
                  </td>
                  <td>{p.unit}</td>
                  <td><Badge label={p.status} /></td>
                  <td className="cell-muted">{new Date(p.updatedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
