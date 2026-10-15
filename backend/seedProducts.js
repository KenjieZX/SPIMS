import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Product from './models/Product.js';

dotenv.config();

const products = [
  {
    name: 'Bebek Beku Size 1.70 - 1.79',
    price: 55000, // placeholder IDR/kg — set real prices in Stock List
    weightPerPiece: 1.745, // placeholder: midpoint of the 1.70–1.79 kg size band
    quantity: 0,
    unit: 'kg',
    status: 'low',
    threshold: 50,
  },
  {
    name: 'Ayam Potong Ukuran 0.8 - 0.9',
    price: 38000, // placeholder IDR/kg — set real prices in Stock List
    weightPerPiece: 0.85, // placeholder: midpoint of the 0.8–0.9 kg size band
    quantity: 0,
    unit: 'kg',
    status: 'low',
    threshold: 50,
  },
];

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB...');

  await Product.deleteMany({});
  await Product.insertMany(products);

  console.log('✅ Products seeded successfully!');
  console.log('   1. Bebek Beku Size 1.70 - 1.79');
  console.log('   2. Ayam Potong Ukuran 0.8 - 0.9');
  process.exit(0);
};

seed().catch(err => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});