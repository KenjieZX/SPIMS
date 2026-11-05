import assert from 'node:assert/strict';
import { crc16, parseTlv, toDynamicQris, buildPaymentPayload } from '../utils/qris.js';
import { withQr } from '../services/paymentService.js';

// 1. CRC-16/CCITT-FALSE standard check value
assert.equal(crc16('123456789'), '29B1');

// 2. Build a realistic static QRIS and convert it
const tlv = (t, v) => `${t}${String(v.length).padStart(2, '0')}${v}`;
const body =
  tlv('00', '01') + tlv('01', '11') +
  tlv('26', tlv('00', 'ID.CO.QRIS.WWW') + tlv('01', 'ID1234567890') + tlv('02', '123456789012345') + tlv('03', 'UMI')) +
  tlv('51', tlv('00', 'ID.CO.QRIS.WWW') + tlv('02', 'ID1234567890')) +
  tlv('52', '5411') + tlv('53', '360') + tlv('58', 'ID') + tlv('59', 'TOKO AYAM') + tlv('60', 'DENPASAR') + tlv('61', '80111') +
  '6304';
const staticQris = body + crc16(body);

const dyn = toDynamicQris(staticQris, 275000.4);
const tags = Object.fromEntries(parseTlv(dyn));
assert.equal(tags['01'], '12');            // dynamic
assert.equal(tags['54'], '275000');        // amount, rounded
assert.equal(tags['59'], 'TOKO AYAM');     // merchant preserved
// CRC must validate over everything before the checksum value
assert.equal(dyn.slice(-4), crc16(dyn.slice(0, -4)));
// amount tag sits between 53 and 58 (numeric order)
const order = parseTlv(dyn).map(([t]) => t);
assert.deepEqual(order, [...order].sort());
// re-converting an already-dynamic code doesn't duplicate tag 54
assert.equal(parseTlv(toDynamicQris(dyn, 1000)).filter(([t]) => t === '54').length, 1);

// 3. Bad input fails loudly
assert.throws(() => toDynamicQris('garbage', 1000));

// 4. Fallback to demo payload when QRIS_STATIC unset
delete process.env.QRIS_STATIC;
const demo = buildPaymentPayload({ reference: 'SPIMS-ABC123', amount: 50000 });
assert.equal(demo.isDemo, true);
process.env.QRIS_STATIC = staticQris;
assert.equal(buildPaymentPayload({ reference: 'x', amount: 50000 }).isDemo, false);

// 5. QR image generation
const fake = { toObject: () => ({ qrPayload: dyn, amount: 275000 }), qrPayload: dyn };
const out = await withQr(fake);
assert.match(out.qrDataUrl, /^data:image\/png;base64,/);

console.log('qris + qr tests passed');
