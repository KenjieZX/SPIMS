import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User.js';

dotenv.config();

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB...');

  // Clear existing users (optional)
//   await User.deleteMany({});

  // Create admin user
  await User.create({
    name: 'Admin SPIMS',
    email: 'admin@spims.com',
    password: 'admin123',
    role: 'admin',
    isActive: true,
  });

  // Create staff user
  await User.create({
    name: 'Staff SPIMS',
    email: 'staff@spims.com',
    password: 'staff123',
    role: 'staff',
    isActive: true,
  });

  console.log('✅ Users seeded successfully!');
  console.log('   Admin  → admin@spims.com  / admin123');
  console.log('   Staff  → staff@spims.com  / staff123');
  process.exit(0);
};

seed().catch(err => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});