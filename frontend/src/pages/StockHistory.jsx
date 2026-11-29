import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { downloadCsv, dayStart, dayEnd } from '../utils/csv';
import PageHeader from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import Pagination from '../components/ui/Pagination';
import { MdOutlineHistory, MdOutlineFileDownload } from 'react-icons/md';

const LIMIT = 20;

const TYPES = {
  manual:      { label: 'Manual adjustment', tone: 'neutral' },
  ai_stock_in: { label: 'AI Stock-In',       tone: 'success' },
  ai_opname:   { label: 'AI Stock Opname',   tone: 'info' },
  order_sent:  { label: 'Order sent',        tone: 'warning' },
};

const fmt = (n) => Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 });

export default function StockHistory() {
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState({ product: searchParams.get('product') ?? '', source: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const products = useFetch('/products');

  const queryFor = (extra) => {
    const q = new URLSearchParams(extra);
    if (filters.product) q.set('product', filters.product);
    if (filters.source) q.set('source', filters.source);
    if (filters.from) q.set('from', dayStart(filters.from));
    if (filters.to) q.set('to', dayEnd(filters.to));
    return q.toString();
  };

  const { data, error, loading } = useFetch('/history/stock', queryFor({ page, limit: LIMIT }));

  const setFilter = (name, value) => {
    setFilters({ ...filters, [name]: value });
    setPage(1);
  };

  const exportCsv = async () => {
    setExporting(true);
    setExportError('');
    try {
      const { data: all } = await api.get(`/history/stock?${queryFor({ all: 'true' })}`);
      downloadCsv(
        `stock-history-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Date', 'Product', 'Type', 'Previous quantity', 'New quantity', 'Change', 'Unit', 'AI piece count', 'Reason', 'Changed by'],
        all.items.map((l) => [
          new Date(l.createdAt).toLocaleString(), l.product?.name, TYPES[l.source]?.label ?? l.source,
          l.previousQuantity, l.newQuantity, l.change, l.product?.unit, l.aiCount, l.reason, l.changedBy?.name,
        ])
      );
    } catch (err) {
      setExportError(err.response?.data?.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div>
      <PageHeader
        title="Stock History"
        subtitle="Every change to stock: manual adjustments, AI stock-ins and stock opnames."
        action={
          <Button variant="secondary" icon={<MdOutlineFileDownload />} onClick={exportCsv} disabled={exporting || !data?.total}>
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
        }
      />

      <Alert tone="danger">{error || exportError}</Alert>

      <Card padded={false}>
        <div className="filter-bar">
          <div className="filter-bar__field">
            <label htmlFor="f-product">Product</label>
            <select id="f-product" value={filters.product} onChange={(e) => setFilter('product', e.target.value)}>
              <option value="">All products</option>
              {products.data?.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
          </div>
          <div className="filter-bar__field">
            <label htmlFor="f-type">Type</label>
            <select id="f-type" value={filters.source} onChange={(e) => setFilter('source', e.target.value)}>
              <option value="">All types</option>
              {Object.entries(TYPES).map(([value, t]) => <option key={value} value={value}>{t.label}</option>)}
            </select>
          </div>
          <div className="filter-bar__field">
            <label htmlFor="f-from">From</label>
            <input id="f-from" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilter('from', e.target.value)} />
          </div>
          <div className="filter-bar__field">
            <label htmlFor="f-to">To</label>
            <input id="f-to" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilter('to', e.target.value)} />
          </div>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={() => { setFilters({ product: '', source: '', from: '', to: '' }); setPage(1); }}>
              Clear filters
            </Button>
          )}
        </div>

        {!data ? (
          <Spinner label="Loading history…" />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={<MdOutlineHistory />}
            title={hasFilters ? 'No records match these filters' : 'No stock changes recorded yet'}
            description={hasFilters ? 'Try widening the date range or clearing a filter.' : 'Stock updates will be logged here with who made them and why.'}
          />
        ) : (
          <div className={loading ? 'is-loading' : ''}>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date &amp; time</th>
                    <th>Product</th>
                    <th>Type</th>
                    <th>Quantity</th>
                    <th>Change</th>
                    <th>Reason</th>
                    <th>By</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((l) => (
                    <tr key={l._id}>
                      <td className="cell-muted" style={{ whiteSpace: 'nowrap' }}>{new Date(l.createdAt).toLocaleString()}</td>
                      <td className="cell-primary">{l.product?.name ?? '—'}</td>
                      <td><Badge label={TYPES[l.source]?.label ?? l.source} tone={TYPES[l.source]?.tone} /></td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                        {fmt(l.previousQuantity)} → <strong>{fmt(l.newQuantity)}</strong> {l.product?.unit}
                      </td>
                      <td className="mono" style={{ whiteSpace: 'nowrap', fontWeight: 700, color: l.change > 0 ? 'var(--success)' : l.change < 0 ? 'var(--danger)' : 'var(--text-faint)' }}>
                        {l.change > 0 ? '+' : l.change < 0 ? '−' : ''}{fmt(Math.abs(l.change))}
                      </td>
                      <td>
                        {l.reason}
                        {l.aiCount != null && <div className="cell-secondary">AI counted {l.aiCount} pieces</div>}
                      </td>
                      <td>{l.changedBy?.name ?? <span className="cell-muted">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPage={setPage} />
          </div>
        )}
      </Card>
    </div>
  );
}
