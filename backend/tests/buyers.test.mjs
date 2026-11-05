import assert from 'node:assert/strict';
import User from '../models/User.js';
import { normalizeWhatsapp as n, isValidWhatsapp as ok } from '../utils/phone.js';
import { registerBuyer, createStaff } from '../controllers/userController.js';

// --- normalisation ---
assert.equal(n('0812-3456-7890'), '6281234567890');
assert.equal(n('+62 812 3456 7890'), '6281234567890');
assert.equal(n('(0812) 3456 7890'), '6281234567890');
assert.equal(n('0062 812 3456 7890'), '6281234567890');
assert.equal(n('6281234567890'), '6281234567890');
assert.equal(n(''), undefined); assert.equal(n(undefined), undefined); assert.equal(n('abc'), undefined);
assert.ok(ok('6281234567890')); assert.ok(!ok('0812')); assert.ok(!ok('12345678901234567')); assert.ok(!ok(undefined));

// --- model: buyer needs WhatsApp, not email ---
const base = { name: 'Siti', password: 'x12345' };
let u = new User({ ...base, role: 'buyer', whatsapp: '0812-3456-7890' });
await u.validate();
assert.equal(u.whatsapp, '6281234567890');
assert.equal(u.email, undefined);

u = new User({ ...base, role: 'buyer', email: '   ', whatsapp: '0812-3456-7890' });
await u.validate();
assert.equal(u.email, undefined, 'blank email must not be stored (would break the unique index)');

await assert.rejects(new User({ ...base, role: 'buyer', email: 'a@b.com' }).validate(), /whatsapp/i);

// --- model: staff/admin still need email, WhatsApp optional ---
await assert.rejects(new User({ ...base, role: 'staff', whatsapp: '0812345678901' }).validate(), /email/i);
await new User({ ...base, role: 'staff', email: 's@spims.com' }).validate();

// --- indexes: unique but only where a value exists ---
const idx = User.schema.indexes().map(([f, o]) => ({ f, o }));
for (const key of ['email', 'whatsapp']) {
  const i = idx.find((x) => x.f[key] === 1);
  assert.ok(i?.o.unique, `${key} should be unique`);
  assert.deepEqual(i.o.partialFilterExpression, { [key]: { $gt: '' } });
}

// --- controller rejects before touching the DB ---
const call = async (fn, body) => {
  let out; await fn({ body }, { status(c) { out = { c }; return this; }, json(j) { out = { ...out, ...j }; } }); return out;
};
let r = await call(registerBuyer, { name: 'Siti', password: 'x', email: 'a@b.com' });          // no WhatsApp
assert.equal(r.c, 400); 
r = await call(registerBuyer, { name: 'Siti', password: 'x', whatsapp: '0812' });               // invalid WhatsApp
assert.equal(r.c, 400); assert.match(r.message, /valid WhatsApp/);
r = await call(registerBuyer, { name: '', password: 'x', whatsapp: '081234567890' });           // no name
assert.equal(r.c, 400);
r = await call(createStaff, { name: 'S', password: 'x', whatsapp: '081234567890' });            // staff w/o email
assert.equal(r.c, 400); assert.match(r.message, /email/i);

console.log('buyer / WhatsApp tests passed');
process.exit(0);
