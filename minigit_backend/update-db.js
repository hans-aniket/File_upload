const db = require('./db');

const upgradeTables = async () => {
  const schemaQuery = `
    -- 3. The Files Table (Tracks files living in a repo)
    CREATE TABLE IF NOT EXISTS files (
      id SERIAL PRIMARY KEY,
      repo_id INTEGER REFERENCES repositories(id) ON DELETE CASCADE,
      filename VARCHAR(255) NOT NULL,
      filepath VARCHAR(500) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- 4. The Snapshot Mapping Table (Locks files to a commit)
    CREATE TABLE IF NOT EXISTS commit_files (
      commit_id INTEGER REFERENCES commits(id) ON DELETE CASCADE,
      file_id INTEGER REFERENCES files(id) ON DELETE CASCADE,
      snapshot_path VARCHAR(500) NOT NULL,
      PRIMARY KEY (commit_id, file_id)
    );
  `;

  try {
    console.log('Upgrading database schema for files...');
    await db.query(schemaQuery);
    console.log('File tables created successfully!');
  } catch (err) {
    console.error('Error upgrading tables:', err.stack);
  } finally {
    db.end(); 
  }
};

upgradeTables();