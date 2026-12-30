import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 8000,
    });
    console.log(`[DB] Connected to MongoDB: ${mongoose.connection.name}`);
  } catch (err) {
    console.error('[DB] MongoDB connection error:', err.message);
    console.error('[DB] Make sure MongoDB is running or MONGODB_URI is set in server/.env');
    process.exit(1);
  }
}
