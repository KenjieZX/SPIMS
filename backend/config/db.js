import mongoose from 'mongoose';
import User from '../models/User.js';

/**
 * Connects to MongoDB Atlas.
 * `family: 4` forces IPv4 for the SRV lookup, which avoids DNS resolution
 * issues seen on some networks/ISPs with the default dual-stack lookup.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      family: 4,
    });
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }

  // Keep the user indexes (unique email / WhatsApp) in line with the schema.
  // Not fatal: if existing data has duplicates the app still runs, and the
  // duplicate checks in the controllers keep new data clean.
  try {
    await User.syncIndexes();
  } catch (error) {
    console.warn(`Could not sync user indexes: ${error.message}`);
  }
};

export default connectDB;
