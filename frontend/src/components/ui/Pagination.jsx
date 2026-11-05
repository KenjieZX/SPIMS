import { MdChevronLeft, MdChevronRight } from 'react-icons/md';
import './Pagination.css';

export default function Pagination({ page, pages, total, limit, onPage }) {
  if (!total) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <div className="pagination">
      <span className="pagination__info">
        Showing <strong className="mono">{from}–{to}</strong> of <strong className="mono">{total}</strong>
      </span>
      <div className="pagination__controls">
        <button onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page"><MdChevronLeft /></button>
        <span className="pagination__page">Page {page} of {pages}</span>
        <button onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page"><MdChevronRight /></button>
      </div>
    </div>
  );
}
