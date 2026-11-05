import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Product from '../models/Product.js';

mongoose.set('bufferCommands', false);
// Stub the driver so save() can run its hooks without a database
Product.collection.updateOne = async () => ({ matchedCount: 1, modifiedCount: 1, acknowledged: true });

const doc = Product.hydrate({ _id: new mongoose.Types.ObjectId(), name: 'Test', quantity: 100, threshold: 50, unit: 'kg', status: 'sufficient' });
doc.quantity = 10;
// Regression: Mongoose 9 removed `next` from save hooks — saving used to throw "next is not a function".
await doc.save();
assert.equal(doc.status, 'low');
doc.quantity = 500;
await doc.save();
assert.equal(doc.status, 'sufficient');
console.log('product save hook tests passed');
