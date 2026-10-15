export const formatIDR = (amount) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);

// Where each role lands after signing in
export const homeFor = (role) => (role === 'buyer' ? '/my-orders' : '/dashboard');
