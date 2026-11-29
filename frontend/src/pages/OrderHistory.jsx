import { Fragment, useEffect, useState } from 'react';
import api from '../services/api';
import { sourceLabel } from '../utils/format';
import { useFetch } from '../hooks/useFetch';
import { downloadCsv, dayStart, dayEnd } from '../utils/csv';
import { formatIDR, formatWhatsapp } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import Pagination from '../components/ui/Pagination';
import { MdOutlineAssignment, MdOutlineFileDownload, MdExpandMore, MdChevronRight } from 'react-icons/md';

const LIMIT = 20;
const BLANK = { q: '', status: '', payment: '', from: '', to: '' };
const when = (d) => (d ? new Date(d).toLocaleString() : '—');

export default function OrderHistory() {
  const [filters, setFilters] = useState(BLANK);
  const [search, setSearch] = useState('');      // debounced copy of filters.q
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(() => new Set());
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  // Wait for a pause in typing before querying
  useEffect(() => {
    const t = setTimeout(() => { setSearch(filters.q.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [filters.q]);

  const queryFor = (extra) => {
    const q = new URLSearchParams(extra);
    if (search) q.set('q', search);
    if (filters.status) q.set('status', filters.status);
    if (filters.payment) q.set('payment', filters.payment);
    if (filters.from) q.set('from', dayStart(filters.from));
    if (filters.to) q.set('to', dayEnd(filters.to));
    return q.toString();
  };

  const { data, error, loading } = useFetch('/history/orders', queryFor({ page, limit: LIMIT }));

  const setFilter = (name, value) => {
    setFilters({ ...filters, [name]: value });
    if (name !== 'q') setPage(1);
  };

  const toggle = (id) => {
    const next = new Set(open);
    next.has(id) ? next.delete(id) : next.add(id);
    setOpen(next);
  };

  const exportCsv = async () => {
    setExporting(true);
    setExportError('');
    try {
      const { data: all } = await api.get(`/history/orders?${queryFor({ all: 'true' })}`);
      downloadCsv(
        `order-history-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Order ID', 'Date', 'Buyer', 'WhatsApp', 'Product', 'Quantity', 'Unit', 'Total (IDR)', 'Order status', 'Payment status', 'Status changes', 'Payments'],
        all.items.map((o) => [
          o._id, new Date(o.createdAt).toLocaleString(), o.buyer?.name, formatWhatsapp(o.buyer?.whatsapp), o.product?.name,
          o.quantity, o.product?.unit, o.totalAmount, o.orderStatus, o.paymentStatus,
          o.statusHistory.map((h) => `${h.status} (${when(h.changedAt)}${h.changedBy ? `, ${h.changedBy.name}` : ''})`).join('; '),
          o.payments.map((p) => `${p.reference} ${p.status} ${p.amount}${p.verifiedBy ? ` by ${p.verifiedBy.name}` : ''}`).join('; '),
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
        title="Order History"
        subtitle="The complete record of every order: details, status changes and payments."
        action={
          <Button variant="secondary" icon={<MdOutlineFileDownload />} onClick={exportCsv} disabled={exporting || !data?.total}>
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
        }
      />

      <Alert tone="danger">{error || exportError}</Alert>

      <Card padded={false}>
        <div className="filter-bar">
          <div className="filter-bar__field filter-bar__field--wide">
            <label htmlFor="f-q">Search</label>
            <input id="f-q" value={filters.q} onChange={(e) => setFilter('q', e.target.value)} placeholder="Buyer name, WhatsApp number or order ID" />
          </div>
          <div className="filter-bar__field">
            <label htmlFor="f-status">Order status</label>
            <select id="f-status" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
              <option value="">All</option>
              <option>Packaging</option>
              <option>Ready for Collection</option>
              <option>Sent</option>
            </select>
          </div>
          <div className="filter-bar__field">
            <label htmlFor="f-payment">Payment</label>
            <select id="f-payment" value={filters.payment} onChange={(e) => setFilter('payment', e.target.value)}>
              <option value="">All</option>
              <option>Paid</option>
              <option>Unpaid</option>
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
            <Button variant="ghost" size="sm" onClick={() => { setFilters(BLANK); setSearch(''); setPage(1); }}>
              Clear filters
            </Button>
          )}
        </div>

        {!data ? (
          <Spinner label="Loading history…" />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={<MdOutlineAssignment />}
            title={hasFilters ? 'No orders match these filters' : 'No orders yet'}
            description={hasFilters ? 'Try a different search or clear a filter.' : 'Orders will appear here with their full history.'}
          />
        ) : (
          <div className={loading ? 'is-loading' : ''}>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th aria-label="Details"></th>
                    <th>Order</th>
                    <th>Buyer</th>
                    <th>Product</th>
                    <th>Total</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((o) => {
                    const isOpen = open.has(o._id);
                    return (
                      <Fragment key={o._id}>
                        <tr className="row-clickable" onClick={() => toggle(o._id)}>
                          <td>
                            <button className="icon-btn" aria-expanded={isOpen} aria-label={isOpen ? 'Hide history' : 'Show history'}>
                              {isOpen ? <MdExpandMore /> : <MdChevronRight />}
                            </button>
                          </td>
                          <td className="mono cell-muted">{o._id.slice(-8)}</td>
                          <td>
                            <div className="cell-primary">{o.buyer?.name ?? 'Unknown buyer'}</div>
                            <div className="cell-secondary mono">{formatWhatsapp(o.buyer?.whatsapp)}</div>
                          </td>
                          <td>
                            {o.product?.name ?? '—'}
                            <div className="cell-secondary mono">{o.quantity} {o.product?.unit}</div>
                          </td>
                          <td className="mono">{formatIDR(o.totalAmount)}</td>
                          <td><Badge label={sourceLabel(o.source)} /></td>
                          <td><Badge label={o.orderStatus} /></td>
                          <td><Badge label={o.paymentStatus} /></td>
                          <td className="cell-muted" style={{ whiteSpace: 'nowrap' }}>{new Date(o.createdAt).toLocaleDateString()}</td>
                        </tr>

                        {isOpen && (
                          <tr className="expand-row">
                            <td colSpan={9}>
                              <div className="history-detail">
                                <div>
                                  <h3>Status history</h3>
                                  {o.statusHistory.length === 0 ? (
                                    <p className="cell-muted">No status changes recorded.</p>
                                  ) : (
                                    <ol className="timeline">
                                      {o.statusHistory.map((h, i) => (
                                        <li key={i}>
                                          <strong>{h.status}</strong>
                                          <span className="cell-secondary">
                                            {when(h.changedAt)} · {h.changedBy ? `by ${h.changedBy.name}` : 'order placed'}
                                          </span>
                                        </li>
                                      ))}
                                    </ol>
                                  )}
                                </div>

                                <div>
                                  <h3>Payment records</h3>
                                  {o.payments.length === 0 ? (
                                    <p className="cell-muted">No payment started for this order.</p>
                                  ) : (
                                    <ul className="payment-list">
                                      {o.payments.map((p) => (
                                        <li key={p._id}>
                                          <div className="payment-list__top">
                                            <span className="mono">{p.reference}</span>
                                            <Badge label={p.status} />
                                          </div>
                                          <div className="cell-secondary">
                                            {formatIDR(p.amount)} · created {when(p.createdAt)}
                                            {p.submittedAt && <> · buyer marked paid {when(p.submittedAt)}</>}
                                            {p.verifiedAt && <> · {p.status === 'Rejected' ? 'rejected' : 'verified'} {when(p.verifiedAt)}{p.verifiedBy && ` by ${p.verifiedBy.name}`}</>}
                                            {p.isDemo && ' · demo QR'}
                                          </div>
                                          {p.note && <div className="cell-secondary">Note: {p.note}</div>}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                  {o.notes && <p className="cell-secondary" style={{ marginTop: 8 }}>Order note: {o.notes}</p>}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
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
