const db = require('./db');

const createTables = async () => {
  // We write raw SQL commands as a string
  const schemaQuery = `
    -- 1. The Repositories Table
    CREATE TABLE IF NOT EXISTS repositories (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      language VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- 2. The Commits Table
    CREATE TABLE IF NOT EXISTS commits (
      id SERIAL PRIMARY KEY,
      repo_id INTEGER REFERENCES repositories(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;

  try {
    console.log('Building database schema...');
    await db.query(schemaQuery);
    console.log('Tables created successfully!');
  } catch (err) {
    console.error('Error creating tables:', err.stack);
  } finally {
    // Closes the pool connection so the terminal doesn't hang
    db.end(); 
  }
};

// Run the function
createTables();