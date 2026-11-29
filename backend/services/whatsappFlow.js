/**
 * WhatsApp ordering conversation as a pure state machine (no DB, no network),
 * so it can be unit-tested. The controller supplies the dependencies:
 *   deps.listProducts()            -> [{ _id, name, unit, price, quantity }] in stock
 *   deps.findProduct(id)           -> product | null
 *   deps.createOrder({buyerId, productId, quantity}) -> order  (throws {status,message} on bad input)
 *   deps.recentOrders(buyerId)     -> [{ _id, productName, quantity, orderStatus, paymentStatus }]
 * Returns { state, data, replies: string[] }.
 */
const FRONTEND = () => process.env.FRONTEND_URL || 'http://localhost:5173';
const idr = (n) => `Rp ${Math.round(n).toLocaleString('id-ID')}`;
const num = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 });

const WORDS = {
  order:  ['pesan', 'order', 'beli', 'mau pesan', 'mau order'],
  status: ['status', 'cek', 'cek pesanan', 'pesanan saya', 'orders'],
  cancel: ['batal', 'cancel', 'stop'],
  yes:    ['ya', 'y', 'yes', 'ok', 'oke', 'konfirmasi', 'confirm'],
  no:     ['tidak', 'no', 'n', 'ga', 'gak'],
};
const is = (group, t) => WORDS[group].includes(t);

const MSG = {
  welcome: (name) => `Halo ${name}! 👋 Selamat datang di SPIMS.\n\nKetik *PESAN* untuk membuat pesanan\nKetik *STATUS* untuk cek pesanan Anda`,
  noStock: 'Maaf, saat ini belum ada produk yang tersedia. Silakan coba lagi nanti.',
  products: (list) => `Produk tersedia:\n\n${list}\n\nBalas dengan *nomor* produk. Ketik *BATAL* untuk membatalkan.`,
  pickAgain: (max) => `Nomor tidak valid. Balas dengan angka 1-${max}, atau *BATAL*.`,
  gone: 'Maaf, produk itu sudah tidak tersedia. Ketik *PESAN* untuk melihat daftar terbaru.',
  askQty: (p) => `*${p.name}*\n${idr(p.price)} / ${p.unit} · tersedia ${num(p.quantity)} ${p.unit}\n\nBerapa ${p.unit} yang ingin dipesan?`,
  badQty: 'Jumlah tidak valid. Masukkan jumlah ekor sebagai angka bulat, contoh: *50*',
  overQty: (p) => `Stok hanya ${num(p.quantity)} ${p.unit}. Masukkan jumlah yang lebih kecil, atau *BATAL*.`,
  confirm: (p, qty, total) => `Mohon konfirmasi pesanan:\n\n• ${p.name}\n• ${num(qty)} ${p.unit}\n• Total ${idr(total)}\n\nBalas *YA* untuk memesan atau *BATAL*.`,
  confirmAgain: 'Balas *YA* untuk memesan atau *BATAL* untuk membatalkan.',
  done: (o) => `✅ Pesanan diterima!\n\nNo. pesanan: ${o._id}\nTotal: ${idr(o.totalAmount)}\n\nPantau status: ${FRONTEND()}/track/${o._id}\nBayar via QRIS: masuk ke ${FRONTEND()}/login → Pesanan Saya.`,
  cancelled: 'Pesanan dibatalkan. Ketik *PESAN* kapan saja untuk memulai lagi.',
  noOrders: 'Anda belum memiliki pesanan.',
  orders: (rows) => `Pesanan terakhir Anda:\n\n${rows}`,
  failed: (m) => `Maaf, pesanan gagal: ${m}\nKetik *PESAN* untuk mencoba lagi.`,
};

export const parseQuantity = (text) => {
  // Stock and orders are counted in whole ekor (pieces); "50" or "50 ekor" both work
  const m = String(text).trim().toLowerCase().match(/^(\d+)\s*(ekor|pcs)?$/);
  if (!m) return null;
  const n = Number(m[1]);
  return n > 0 ? n : null;
};

const showProducts = async (deps) => {
  const products = (await deps.listProducts()).slice(0, 10);
  if (!products.length) return { state: 'idle', data: {}, replies: [MSG.noStock] };
  const list = products
    .map((p, i) => `${i + 1}. ${p.name} — ${idr(p.price)}/${p.unit} (stok ${num(p.quantity)} ${p.unit})`)
    .join('\n');
  return { state: 'choose_product', data: { productIds: products.map((p) => String(p._id)) }, replies: [MSG.products(list)] };
};

export const runFlow = async ({ state = 'idle', data = {}, text = '', buyer }, deps) => {
  const t = String(text).trim().toLowerCase();
  const idle = (replies) => ({ state: 'idle', data: {}, replies });

  if (is('cancel', t) && state !== 'idle') return idle([MSG.cancelled]);

  if (is('status', t)) {
    const orders = await deps.recentOrders(buyer._id);
    if (!orders.length) return idle([MSG.noOrders]);
    const rows = orders
      .map((o) => `• ${o.productName} ${num(o.quantity)} — ${o.orderStatus} / ${o.paymentStatus}\n  ${FRONTEND()}/track/${o._id}`)
      .join('\n');
    return idle([MSG.orders(rows)]);
  }

  if (is('order', t)) return showProducts(deps);

  switch (state) {
    case 'choose_product': {
      const ids = data.productIds || [];
      const n = /^\d+$/.test(t) ? Number(t) : 0;
      if (n < 1 || n > ids.length) return { state, data, replies: [MSG.pickAgain(ids.length)] };
      const product = await deps.findProduct(ids[n - 1]);
      if (!product || product.quantity <= 0) return idle([MSG.gone]);
      return { state: 'enter_qty', data: { productId: String(product._id) }, replies: [MSG.askQty(product)] };
    }
    case 'enter_qty': {
      const qty = parseQuantity(t);
      if (!qty) return { state, data, replies: [MSG.badQty] };
      const product = await deps.findProduct(data.productId);
      if (!product) return idle([MSG.gone]);
      if (qty > product.quantity) return { state, data, replies: [MSG.overQty(product)] };
      return {
        state: 'confirm',
        data: { ...data, quantity: qty },
        replies: [MSG.confirm(product, qty, Math.round(qty * product.price))],
      };
    }
    case 'confirm': {
      if (is('no', t)) return idle([MSG.cancelled]);
      if (!is('yes', t)) return { state, data, replies: [MSG.confirmAgain] };
      try {
        const order = await deps.createOrder({ buyerId: buyer._id, productId: data.productId, quantity: data.quantity });
        return idle([MSG.done(order)]);
      } catch (err) {
        return idle([MSG.failed(err.message)]);
      }
    }
    default:
      return idle([MSG.welcome(buyer.name)]);
  }
};
