/**
 * One-time script: drop old MongoDB collections (teachers, students).
 * All users are now in the "users" collection with a role field.
 * Run: npm run drop-legacy
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/attendance_system';

const LEGACY_COLLECTIONS = ['teachers', 'students'];

async function dropLegacy() {
  try {
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db;
    if (!db) throw new Error('No database connection');

    for (const name of LEGACY_COLLECTIONS) {
      const collections = await db.listCollections({ name }).toArray();
      if (collections.length > 0) {
        await db.dropCollection(name);
        console.log(`Dropped collection: ${name}`);
      } else {
        console.log(`Collection "${name}" does not exist (already removed).`);
      }
    }

    console.log('Done. Only the "users" collection is used for all user types.');
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

dropLegacy();
