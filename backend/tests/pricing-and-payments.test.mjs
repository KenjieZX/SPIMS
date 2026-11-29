import assert from 'node:assert/strict';
import { pricePerPcs, isPieceUnit } from '../utils/pricing.js';
import Payment from '../models/Payment.js';
import { getOrCreatePayment } from '../services/paymentService.js';

// --- price per ekor = (COGS per kg × kg) / ekor ---
assert.equal(pricePerPcs(38000, 22.5, 25), 34200);
assert.equal(pricePerPcs(55000, 43.6, 25), 95920);
assert.equal(pricePerPcs(38000, 22.5, 0), 0, 'no ekor, no price');
assert.equal(pricePerPcs(0, 22.5, 25), 0, 'no COGS, no price');
assert.ok(isPieceUnit('ekor') && isPieceUnit('PCS') && !isPieceUnit('kg'));

// --- Generate QR Payment is safe when two requests arrive together ---
// The unique index lets only one create through; the loser must get that same payment back.
const existing = { _id: 'pay1', order: 'o1', isOpen: true };
let lookups = 0, creates = 0;
Payment.findOne = async () => (++lookups <= 1 ? null : existing); // first look: none yet, later: the winner's
Payment.create = async () => { creates++; const e = new Error('E11000 duplicate key'); e.code = 11000; throw e; };
const order = { _id: 'o1', paymentStatus: 'Unpaid', totalAmount: 100000 };
const got = await getOrCreatePayment(order);
assert.equal(got, existing, 'duplicate-key error returns the existing open payment');
assert.equal(creates, 1);

// the index itself is declared: one open payment per order
const idx = Payment.schema.indexes().find(([, o]) => o.unique);
assert.ok(idx && idx[1].unique && idx[1].partialFilterExpression.isOpen === true, 'unique partial index on open payments');
console.log('pricing and payment tests passed');
