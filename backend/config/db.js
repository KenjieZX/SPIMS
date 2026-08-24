import mongoose from 'mongoose';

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
};

export default connectDB;
