const { Pool } = require('pg');
require('dotenv').config();

// This creates a "Pool" of connections to your database using your .env vault
const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
});

// Test the connection
pool.connect()
  .then(() => console.log('✅ Successfully connected to PostgreSQL database!'))
  .catch((err) => console.error('❌ Database connection error:', err.stack));

module.exports = pool;