// One-time cleanup — run BEFORE starting the server with the new Payment index:
//   node scripts/fixPayments.js
// 1. Keeps the oldest open payment per order and deletes the extra copies.
// 2. Sets isOpen (true unless Rejected) on every payment.
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Payment from '../models/Payment.js';

dotenv.config();
await mongoose.connect(process.env.MONGO_URI, { family: 4 });

const groups = await Payment.aggregate([
  { $match: { status: { $ne: 'Rejected' } } },
  { $sort: { createdAt: 1 } },
  { $group: { _id: '$order', ids: { $push: '$_id' } } },
  { $match: { 'ids.1': { $exists: true } } },
]);
let removed = 0;
for (const g of groups) {
  const res = await Payment.deleteMany({ _id: { $in: g.ids.slice(1) } });
  removed += res.deletedCount;
}
await Payment.updateMany({ status: 'Rejected' }, { $set: { isOpen: false } });
await Payment.updateMany({ status: { $ne: 'Rejected' } }, { $set: { isOpen: true } });
await Payment.syncIndexes();

console.log(`Removed ${removed} duplicate payment(s) from ${groups.length} order(s). Index ready.`);
process.exit(0);
