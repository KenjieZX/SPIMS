import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/useAuth';
import { formatIDR } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import { MdEditNote, MdOutlineInventory2, MdOutlineCameraAlt, MdOutlineFactCheck, MdOutlineEdit, MdOutlineHistory, MdAdd } from 'react-icons/md';

// The AI counting screens stay hidden until a model has been trained (see ai-service/README.md).
const AI_ENABLED = import.meta.env.VITE_ENABLE_AI === 'true';

export default function StockList() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    api.get('/products').then((r) => {
      setProducts(r.data);
      setLoading(false);
    });
  }, []);

  const editField = async (p, field, question) => {
    const input = window.prompt(question, p[field] || '');
    if (input === null) return;
    try {
      await api.put(`/products/${p._id}/details`, { [field]: Number(input) });
      const r = await api.get('/products');
      setProducts(r.data);
    } catch (err) {
      alert(err.response?.data?.message || 'Could not update product');
    }
  };

  if (loading) return <Spinner fullPage label="Loading stock…" />;

  return (
    <div>
      <PageHeader
        title="Stock List"
        subtitle={`${products.length} product${products.length === 1 ? '' : 's'} in inventory`}
        action={
          <>
            {AI_ENABLED && (
              <>
                <Button icon={<MdOutlineCameraAlt />} onClick={() => navigate('/stock/ai/stock-in')}>
                  AI Stock-In
                </Button>
                <Button icon={<MdOutlineFactCheck />} variant="secondary" onClick={() => navigate('/stock/ai/opname')}>
                  AI Stock Opname
                </Button>
              </>
            )}
            {isAdmin && (
              <Button icon={<MdAdd />} variant="secondary" onClick={() => navigate('/stock/new')}>
                Add Product
              </Button>
            )}
            <Button icon={<MdEditNote />} onClick={() => navigate('/stock/update')}>
              Update Stock Manually
            </Button>
          </>
        }
      />

      <Card padded={false}>
        {products.length === 0 ? (
          <EmptyState
            icon={<MdOutlineInventory2 />}
            title="No products yet"
            description={isAdmin ? 'Add your first product, then add stock to it.' : 'Ask an Admin to add the first product.'}
            action={isAdmin && <Button icon={<MdAdd />} onClick={() => navigate('/stock/new')}>Add Product</Button>}
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Product name</th>
                <th>Quantity</th>
                <th>Unit</th>
                <th>Price</th>
                <th>Avg weight / piece</th>
                <th>Stock status</th>
                <th>Last updated</th>
                <th aria-label="Actions"></th>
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
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <span className="mono" style={{ color: p.cogsPerKg ? 'var(--text)' : 'var(--warning)' }}>
                      {p.cogsPerKg ? formatIDR(p.cogsPerKg) : 'Not set'}
                    </span>
                    {isAdmin && (
                      <button
                        onClick={() => editField(p, 'cogsPerKg', `Cost of goods sold (COGS) per kg for "${p.name}" (IDR):`)}
                        style={{ background: 'transparent', color: 'var(--blue)', fontSize: 12.5, marginLeft: 10 }}
                      >
                        Edit
                      </button>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <span className="mono" style={{ color: p.weightPerPiece ? 'var(--text)' : 'var(--text-faint)' }}>
                      {p.weightPerPiece ? `${Number(p.weightPerPiece.toFixed(3))} kg` : 'Not set'}
                    </span>
                    {isAdmin && (
                      <button
                        onClick={() => editField(p, 'weightPerPiece', `Average weight of one ekor of "${p.name}" in kg (total kg ÷ ekor):`)}
                        style={{ background: 'transparent', color: 'var(--blue)', fontSize: 12.5, marginLeft: 10 }}
                      >
                        Edit
                      </button>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <span className="mono" title="(COGS per kg × kg) ÷ ekor" style={{ color: p.price ? 'var(--text)' : 'var(--warning)' }}>
                      {p.price ? formatIDR(p.price) : 'Not set'}
                    </span>
                    {isAdmin && !(p.cogsPerKg > 0) && (
                      <button
                        onClick={() => editField(p, 'price', `Price per ekor for "${p.name}" (IDR) — or set the COGS per kg to calculate it:`)}
                        style={{ background: 'transparent', color: 'var(--blue)', fontSize: 12.5, marginLeft: 10 }}
                      >
                        Edit
                      </button>
                    )}
                  </td>
                  <td><Badge label={p.status} /></td>
                  <td className="cell-muted">{new Date(p.updatedAt).toLocaleDateString()}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button
                      className="icon-btn"
                      title={`View history of ${p.name}`}
                      aria-label={`View history of ${p.name}`}
                      onClick={() => navigate(`/history/stock?product=${p._id}`)}
                    >
                      <MdOutlineHistory />
                    </button>
                    <button
                      className="icon-btn"
                      title={`Edit stock of ${p.name}`}
                      aria-label={`Edit stock of ${p.name}`}
                      onClick={() => navigate(`/stock/update?product=${p._id}`)}
                    >
                      <MdOutlineEdit />
                    </button>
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
