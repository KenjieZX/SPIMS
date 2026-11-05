import assert from 'node:assert/strict';
const B = '..';
const { default: StockLog } = await import(`${B}/models/StockLog.js`);
const { default: Order } = await import(`${B}/models/Order.js`);
const { default: Payment } = await import(`${B}/models/Payment.js`);
const { default: User } = await import(`${B}/models/User.js`);
const { getStockHistory, getOrderHistory } = await import(`${B}/controllers/historyController.js`);
const { getPaging, parseDate, escapeRegex } = await import(`${B}/utils/query.js`);

// ---- helpers ----
const chain = (rows, rec) => {
  const c = { sort(a){rec.sort=a;return c}, skip(a){rec.skip=a;return c}, limit(a){rec.limit=a;return c},
              populate(...a){(rec.populate ||= []).push(a.join(':'));return c}, select(){return c}, lean: async () => rows };
  return c;
};
const run = async (fn, query) => {
  let out; await fn({ query }, { status(c){ out = { c }; return this; }, json(j){ out = { c: out?.c ?? 200, ...j }; } }); return out;
};
const oid = '507f1f77bcf86cd799439011';

// ---- utils ----
assert.deepEqual(getPaging({}), { page: 1, limit: 20, skip: 0 });
assert.deepEqual(getPaging({ page: '3', limit: '10' }), { page: 3, limit: 10, skip: 20 });
assert.equal(getPaging({ limit: '9999' }).limit, 100);
assert.deepEqual(getPaging({ page: '-4', limit: 'x' }), { page: 1, limit: 20, skip: 0 });
assert.equal(getPaging({ all: 'true' }).limit, 5000);
assert.equal(parseDate(undefined), undefined); assert.equal(parseDate('nope'), null); assert.ok(parseDate('2026-10-01T00:00:00Z') instanceof Date);
assert.equal(escapeRegex('a.b(c)'), 'a\\.b\\(c\\)');

// ---- stock history ----
const logs = [{ _id: 'l1', createdAt: new Date('2026-10-10'), product: { name: 'Ayam', unit: 'kg' }, source: 'ai_opname',
                previousQuantity: 100, newQuantity: 87.55, reason: 'AI stock opname: 90 pieces counted', aiCount: 90, changedBy: { name: 'Staff', secret: 'x' } }];
let rec = {}, seenFilter;
StockLog.countDocuments = async (f) => { seenFilter = f; return 41; };
StockLog.find = (f) => { rec = {}; seenFilter = f; return chain(logs, rec); };

let r = await run(getStockHistory, { product: oid, source: 'ai_opname', from: '2026-10-01T00:00:00.000Z', to: '2026-10-31T23:59:59.999Z', page: '2', limit: '20' });
assert.equal(r.c, 200);
assert.equal(String(seenFilter.product), oid); assert.equal(seenFilter.source, 'ai_opname');
assert.ok(seenFilter.createdAt.$gte instanceof Date && seenFilter.createdAt.$lte instanceof Date);
assert.deepEqual(rec.sort, { createdAt: -1, _id: -1 }); assert.equal(rec.skip, 20); assert.equal(rec.limit, 20);
assert.equal(r.total, 41); assert.equal(r.pages, 3); assert.equal(r.page, 2);
assert.equal(r.items[0].change, -12.45);
assert.deepEqual(r.items[0].changedBy, { name: 'Staff' }, 'only the name of the staff member is exposed');

assert.equal((await run(getStockHistory, { product: 'zzz' })).c, 400);
assert.equal((await run(getStockHistory, { source: 'hacked' })).c, 400);
assert.equal((await run(getStockHistory, { from: 'yesterday-ish' })).c, 400);
r = await run(getStockHistory, {}); assert.deepEqual(seenFilter, {}, 'no filters -> everything');
r = await run(getStockHistory, { all: 'true' }); assert.equal(rec.limit, 5000);

// ---- order history ----
const orders = [{ _id: 'o1', createdAt: new Date('2026-10-12'), buyer: { name: 'Siti', whatsapp: '6281234567890' }, product: { name: 'Ayam', unit: 'kg' },
  quantity: 5, totalAmount: 190000, orderStatus: 'Sent', paymentStatus: 'Paid', notes: '',
  statusHistory: [{ status: 'Packaging', changedAt: new Date('2026-10-12') }, { status: 'Sent', changedAt: new Date('2026-10-13'), changedBy: { name: 'Staff', password: 'x' } }] },
  { _id: 'o2', createdAt: new Date('2026-10-11'), buyer: null, product: null, quantity: 1, totalAmount: 0, orderStatus: 'Packaging', paymentStatus: 'Unpaid', statusHistory: [] }];
const payments = [{ order: 'o1', _id: 'p1', reference: 'SPIMS-AAAAAA', amount: 190000, status: 'Rejected', note: 'wrong amount', createdAt: new Date('2026-10-12'), verifiedBy: { name: 'Admin' } },
                  { order: 'o1', _id: 'p2', reference: 'SPIMS-AAAAAA', amount: 190000, status: 'Verified', createdAt: new Date('2026-10-12'), verifiedAt: new Date('2026-10-13'), verifiedBy: { name: 'Admin' } }];
let orderFilter, userFilter;
Order.countDocuments = async () => 2;
Order.find = (f) => { orderFilter = f; return chain(orders, {}); };
User.find = (f) => { userFilter = f; return chain([{ _id: 'u1' }], {}); };
Payment.find = () => chain(payments, {});

r = await run(getOrderHistory, { status: 'Sent', payment: 'Paid' });
assert.equal(r.c, 200); assert.equal(orderFilter.orderStatus, 'Sent'); assert.equal(orderFilter.paymentStatus, 'Paid');
assert.equal(r.items[0].payments.length, 2, 'payment records attach to their order');
assert.equal(r.items[0].payments[0].note, 'wrong amount');
assert.equal(r.items[0].statusHistory[1].changedBy.name, 'Staff');
assert.equal(r.items[0].statusHistory[1].changedBy.password, undefined);
assert.equal(r.items[0].statusHistory[0].changedBy, null, 'system-created entries have no staff member');
assert.equal(r.items[1].buyer, null); assert.deepEqual(r.items[1].payments, [], 'missing buyer/product do not crash');

// search: by name, by local-format WhatsApp, by order id
await run(getOrderHistory, { q: 'siti' });
assert.ok(userFilter.$or[0].name.$regex === 'siti'); assert.equal(userFilter.role, 'buyer');
assert.deepEqual(orderFilter.$or[0], { buyer: { $in: ['u1'] } }); assert.ok(orderFilter.$or[1].$expr.$regexMatch);
await run(getOrderHistory, { q: '0812-3456' });
assert.equal(userFilter.$or[1].whatsapp.$regex, '628123456', 'local 0812… is matched against stored 62812… numbers');
await run(getOrderHistory, { q: '.*' });
assert.equal(userFilter.$or[0].name.$regex, '\\.\\*', 'search text cannot inject a regex');

assert.equal((await run(getOrderHistory, { status: 'Lost' })).c, 400);
assert.equal((await run(getOrderHistory, { payment: 'Maybe' })).c, 400);
assert.equal((await run(getOrderHistory, { to: 'x' })).c, 400);

console.log('history endpoint tests passed'); process.exit(0);
