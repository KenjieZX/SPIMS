import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import StockLog from '../models/StockLog.js';
import { deleteProduct, updateProductDetails } from '../controllers/productController.js';

const res = () => ({ code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
const id = new mongoose.Types.ObjectId();
let deleted = false, logsRemoved = 0, orders = 0, other = null;
const doc = { _id: id, name: 'Ayam 0.9', deleteOne: async () => { deleted = true; }, set() {}, save: async () => {} };
Product.findById = async () => doc;
Product.findOne = async () => other;
Order.countDocuments = async () => orders;
StockLog.deleteMany = async () => { logsRemoved = 3; return { deletedCount: 3 }; };

// wrong or missing confirmation name: nothing is deleted
let r = res(); await deleteProduct({ params: { id }, body: { confirmName: 'ayam 0.9' } }, r);
assert.equal(r.code, 400); assert.equal(deleted, false);
r = res(); await deleteProduct({ params: { id }, body: {} }, r);
assert.equal(r.code, 400);

// products used by orders cannot be deleted
orders = 2;
r = res(); await deleteProduct({ params: { id }, body: { confirmName: 'Ayam 0.9' } }, r);
assert.equal(r.code, 409); assert.equal(deleted, false);

// exact name and no orders: product and its stock history are removed
orders = 0;
r = res(); await deleteProduct({ params: { id }, body: { confirmName: 'Ayam 0.9' } }, r);
assert.equal(r.code, 200); assert.equal(deleted, true); assert.equal(logsRemoved, 3);

// rename: empty names and duplicates are rejected, a new unique name is accepted
r = res(); await updateProductDetails({ params: { id }, body: { name: '   ' } }, r);
assert.equal(r.code, 400);
other = { _id: new mongoose.Types.ObjectId() };
r = res(); await updateProductDetails({ params: { id }, body: { name: 'STAR 0,9' } }, r);
assert.equal(r.code, 409);
other = null;
r = res(); await updateProductDetails({ params: { id }, body: { name: '  Ayam 0.9 (fixed) ' } }, r);
assert.equal(r.code, 200);
console.log('product rename/delete tests passed');
