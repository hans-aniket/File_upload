const db = require('./db');

const upgradeAuthTables = async () => {
  const schemaQuery = `
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(255) UNIQUE NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    ALTER TABLE repositories ADD COLUMN IF NOT EXISTS owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
  `;

  try {
    console.log('Upgrading database schema for auth...');
    await db.query(schemaQuery);
    console.log('Auth tables created successfully!');
  } catch (err) {
    console.error('Error upgrading auth tables:', err.stack);
  } finally {
    db.end(); 
  }
};

upgradeAuthTables();
