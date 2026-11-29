import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Product from './models/Product.js';
import { pricePerPcs } from './utils/pricing.js';

dotenv.config();

const products = [
  {
    name: 'Bebek Beku Size 1.70 - 1.79',
    cogsPerKg: 55000, // placeholder COGS IDR/kg — set the real cost in Stock List
    weightPerPiece: 1.745, // placeholder kg per ekor: midpoint of the 1.70–1.79 kg size band
    quantity: 0,
    unit: 'ekor',
    status: 'low',
    threshold: 50,
  },
  {
    name: 'Ayam Potong Ukuran 0.8 - 0.9',
    cogsPerKg: 38000, // placeholder COGS IDR/kg — set the real cost in Stock List
    weightPerPiece: 0.85, // placeholder kg per ekor: midpoint of the 0.8–0.9 kg size band
    quantity: 0,
    unit: 'ekor',
    status: 'low',
    threshold: 50,
  },
];

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB...');

  await Product.deleteMany({});
  // insertMany skips save hooks, so the price per ekor is calculated here: (COGS × kg) / ekor
  await Product.insertMany(products.map((p) => ({ ...p, price: pricePerPcs(p.cogsPerKg, p.weightPerPiece, 1) })));

  console.log('✅ Products seeded successfully!');
  console.log('   1. Bebek Beku Size 1.70 - 1.79');
  console.log('   2. Ayam Potong Ukuran 0.8 - 0.9');
  process.exit(0);
};

seed().catch(err => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});