import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { runFlow, parseQuantity } from '../services/whatsappFlow.js';
import { isValidSignature, extractMessages, extractFailures } from '../controllers/whatsappController.js';

// --- quantity parsing ---
assert.equal(parseQuantity('50'), 50);
assert.equal(parseQuantity('50 ekor'), 50);
assert.equal(parseQuantity('12,5'), null, 'ekor are whole numbers');
assert.equal(parseQuantity('12 kg'), null, 'kg is not an ordering unit any more');
assert.equal(parseQuantity('abc'), null);
assert.equal(parseQuantity('0'), null);

// --- signature ---
const body = Buffer.from('{"a":1}');
const sig = 'sha256=' + crypto.createHmac('sha256', 'secret').update(body).digest('hex');
assert.ok(isValidSignature(body, sig, 'secret'));
assert.ok(!isValidSignature(body, sig.replace(/.$/, '0'), 'secret'));
assert.ok(!isValidSignature(body, undefined, 'secret'));
assert.ok(isValidSignature(body, undefined, ''), 'no secret configured = skip (dev)');

// --- payload extraction (statuses are ignored) ---
const payload = { entry: [{ changes: [{ value: { statuses: [{ id: 'x' }], messages: [
  { id: 'm1', from: '6281234567890', type: 'text', text: { body: 'pesan' } },
  { id: 'm2', from: '6281234567890', type: 'image' },
] } }] }] };
const msgs = extractMessages(payload);
assert.equal(msgs.length, 2);
assert.deepEqual(msgs[0], { id: 'm1', from: '6281234567890', text: 'pesan' });
assert.equal(msgs[1].text, undefined);
assert.deepEqual(extractMessages({}), []);

// --- failed delivery reports are surfaced ---
const failed = { entry: [{ changes: [{ value: { statuses: [
  { status: 'failed', recipient_id: '6287856323206', errors: [{ code: 131031, title: 'Business Account locked' }] },
  { status: 'delivered', recipient_id: '6287856323206' },
] } }] }] };
assert.deepEqual(extractFailures(failed), [{ to: '6287856323206', code: 131031, title: 'Business Account locked' }]);

// --- full conversation with fake dependencies ---
const products = [
  { _id: 'p1', name: 'Dada Ayam Beku', unit: 'ekor', price: 38000, quantity: 120 },
  { _id: 'p2', name: 'Paha Ayam Beku', unit: 'ekor', price: 35000, quantity: 0 },
];
let created = null;
const deps = {
  listProducts: async () => products.filter((p) => p.quantity > 0),
  findProduct: async (id) => products.find((p) => p._id === id) ?? null,
  createOrder: async (o) => { created = o; return { _id: 'o1', totalAmount: o.quantity * 38000 }; },
  recentOrders: async () => [{ _id: 'o1', productName: 'Dada', quantity: 10, orderStatus: 'Packaging', paymentStatus: 'Unpaid' }],
};
const buyer = { _id: 'b1', name: 'Siti' };
let s = { state: 'idle', data: {} };
const say = async (text) => { s = { ...s, ...(await runFlow({ ...s, text, buyer }, deps)) }; return s.replies.join('\n'); };

assert.match(await say('halo'), /PESAN/);
assert.match(await say('pesan'), /1\. Dada Ayam Beku/);
assert.ok(!/Paha/.test(s.replies[0]), 'out-of-stock products are hidden');
assert.match(await say('9'), /tidak valid/);
assert.match(await say('1'), /Berapa ekor/);
assert.match(await say('banyak'), /tidak valid/);
assert.match(await say('500'), /Stok hanya 120/);
assert.match(await say('50'), /Total Rp 1\.900\.000/);
assert.equal(s.state, 'confirm');
assert.match(await say('mungkin'), /Balas \*YA\*/);
assert.match(await say('ya'), /Pesanan diterima/);
assert.deepEqual(created, { buyerId: 'b1', productId: 'p1', quantity: 50 });
assert.equal(s.state, 'idle');

// cancel mid-flow, and status from any state
await say('pesan'); await say('1');
assert.match(await say('batal'), /dibatalkan/);
assert.equal(s.state, 'idle');
await say('pesan');
assert.match(await say('status'), /Packaging \/ Unpaid/);

// order creation error is reported, not thrown
deps.createOrder = async () => { throw Object.assign(new Error('Buyer not found or inactive'), { status: 400 }); };
await say('pesan'); await say('1'); await say('5');
assert.match(await say('ya'), /pesanan gagal/);

console.log('whatsapp: ok');
