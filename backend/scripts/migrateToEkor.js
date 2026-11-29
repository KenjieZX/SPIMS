// One-time migration — stock is now counted in ekor (pieces), not kg:
//   node scripts/migrateToEkor.js
// Sets unit = 'ekor' on every product, and marks orders that are already Sent as
// deducted so old orders are not taken out of stock again.
// After running it, set each product's real ekor quantity (Update Stock Manually)
// and its COGS per kg (Stock List).
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Product from '../models/Product.js';
import Order from '../models/Order.js';

dotenv.config();
await mongoose.connect(process.env.MONGO_URI, { family: 4 });

const p = await Product.collection.updateMany({}, { $set: { unit: 'ekor' } });
const o = await Order.updateMany({ orderStatus: 'Sent' }, { $set: { stockDeducted: true } });
console.log(`Products set to ekor: ${p.modifiedCount}. Sent orders marked as already deducted: ${o.modifiedCount}.`);
process.exit(0);
