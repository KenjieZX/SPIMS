export const sourceLabel = (s) => ({ whatsapp: 'WhatsApp', manual: 'Manual', web: 'Web' }[s] || 'Web');

export const formatIDR = (amount) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);

// Where each role lands after signing in
export const homeFor = (role) => (role === 'buyer' ? '/my-orders' : '/dashboard');

// Stored as digits with country code ("6281234567890"); shown as "+6281234567890"
export const formatWhatsapp = (n) => (n ? `+${n}` : '—');
