import assert from 'node:assert/strict';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import { deductStockForOrder, restoreStockForOrder } from '../services/stockService.js';

// Tiny in-memory stand-ins for the three collections
const db = { order: { _id: 'o1', product: 'p1', quantity: 30, stockDeducted: false }, product: { _id: 'p1', quantity: 100, unit: 'ekor' }, logs: [] };
Order.findOneAndUpdate = async (filter, update) => {
  const o = db.order;
  if (filter.stockDeducted?.$ne === true && o.stockDeducted === true) return null;
  if (filter.stockDeducted === true && o.stockDeducted !== true) return null;
  Object.assign(o, update.$set); return o;
};
Order.updateOne = async (_f, update) => { Object.assign(db.order, update.$set); };
const productDoc = () => ({ ...db.product, save: async () => {} });
Product.findOneAndUpdate = async (filter, update) => {
  if (filter.quantity?.$gte !== undefined && db.product.quantity < filter.quantity.$gte) return null;
  db.product.quantity += update.$inc.quantity; return productDoc();
};
Product.findByIdAndUpdate = async (_id, update) => { db.product.quantity += update.$inc.quantity; return productDoc(); };
Product.findById = async () => productDoc();
StockLog.create = async (row) => { db.logs.push(row); return row; };

// Sent takes the stock out once
await deductStockForOrder(db.order, 'u1');
assert.equal(db.product.quantity, 70);
assert.equal(db.logs[0].previousQuantity, 100); assert.equal(db.logs[0].newQuantity, 70);
assert.equal(db.logs[0].source, 'order_sent');

// ...and only once (double click, or Sent -> Packaging -> Sent)
await deductStockForOrder(db.order, 'u1');
assert.equal(db.product.quantity, 70, 'no second deduction');

// Moving back from Sent puts it back, once
await restoreStockForOrder(db.order, 'u1');
assert.equal(db.product.quantity, 100);
await restoreStockForOrder(db.order, 'u1');
assert.equal(db.product.quantity, 100, 'no second restore');

// Not enough stock: refused with 409, nothing deducted, order can be retried later
db.product.quantity = 10;
await assert.rejects(() => deductStockForOrder(db.order, 'u1'), (e) => e.status === 409 && /Not enough stock/.test(e.message));
assert.equal(db.product.quantity, 10);
assert.equal(db.order.stockDeducted, false, 'claim is undone');
console.log('order stock tests passed');
