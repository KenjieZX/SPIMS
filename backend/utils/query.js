// Small helpers shared by the list/history endpoints.

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// undefined = not supplied, null = supplied but not a valid date, Date = ok
export const parseDate = (value) => {
  if (value === undefined || value === '') return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const MAX_EXPORT_ROWS = 5000;

// ?page=2&limit=20  — or ?all=true for exports (capped).
export const getPaging = (query, defaultLimit = 20) => {
  if (query.all === 'true') return { page: 1, limit: MAX_EXPORT_ROWS, skip: 0 };
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

export const pageInfo = (total, page, limit) => ({
  total, page, limit, pages: Math.max(1, Math.ceil(total / limit)),
});
