import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { planStockIn } from '../services/stockInService.js';

const a = String(new mongoose.Types.ObjectId());
const b = String(new mongoose.Types.ObjectId());
const known = new Set([a, b]);

// Sacks are grouped per product; kg-per-ekor uses only the sacks that have a weight
const plan = planStockIn([
  { productId: a, ekor: 25, kg: 24.16, aiEkor: 25 },
  { productId: a, ekor: 25, aiEkor: 25 },
  { productId: b, ekor: 26, kg: 21.5, aiEkor: 25 },
], known);
const pa = plan.find((g) => g.productId === a);
assert.equal(pa.sacks, 2);
assert.equal(pa.ekor, 50);
assert.equal(pa.kg, 24.16);
assert.equal(pa.kgEkor, 25);
assert.equal(plan.find((g) => g.productId === b).aiEkor, 25);

// Bad rows are rejected with a clear message and a 400
for (const bad of [
  [],
  [{ productId: 'nope', ekor: 25 }],
  [{ productId: String(new mongoose.Types.ObjectId()), ekor: 25 }],
  [{ productId: a, ekor: 0 }],
  [{ productId: a, ekor: 2.5 }],
  [{ productId: a, ekor: 25, kg: -3 }],
]) {
  assert.throws(() => planStockIn(bad, known), (e) => e.status === 400);
}
console.log('stock-in plan tests passed');
