import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User.js';
import Product from './models/Product.js';
import { createOrderRecord } from './services/orderService.js';

dotenv.config();

/**
 * Creates a demo buyer and a few sample orders so Order List, Update Order
 * Status and Track Order can be demonstrated before WhatsApp ordering
 * (Iteration 2) exists. Run `npm run seed:products` first.
 */
const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI, { family: 4 });

  const products = await Product.find().limit(3);
  if (products.length === 0) {
    console.error('❌ No products found. Run `npm run seed:products` first.');
    process.exit(1);
  }

  let buyer = await User.findOne({ email: 'buyer@spims.com' });
  if (!buyer) {
    buyer = await User.create({
      name: 'Demo Buyer',
      email: 'buyer@spims.com',
      password: 'buyer123',
      role: 'buyer',
      phone: '+6281234567890',
      whatsapp: '+6281234567890',
    });
  }

  const statuses = ['Packaging', 'Ready for Collection', 'Sent'];
  const payments = ['Unpaid', 'Paid', 'Paid'];

  const created = [];
  for (let i = 0; i < products.length; i++) {
    const order = await createOrderRecord({
      buyerId: buyer._id,
      productId: products[i]._id,
      quantity: 5 * (i + 1),
    });
    // Move demo orders to different stages so every status is visible
    order.orderStatus = statuses[i];
    order.paymentStatus = payments[i];
    order.statusHistory = statuses.slice(0, i + 1).map((status) => ({ status }));
    created.push(await order.save());
  }

  console.log('✅ Demo orders created. Use these IDs on the public tracking page:');
  created.forEach((o) => console.log(`   ${o.orderStatus.padEnd(22)} ${o._id}`));
  process.exit(0);
};

seed().catch((err) => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
