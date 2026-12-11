PRAGMA foreign_keys = ON;

ALTER TABLE files ADD COLUMN chunk_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE files ADD COLUMN size_bytes INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS file_chunks (
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (file_id, chunk_index)
);

UPDATE files SET size_bytes = length(content) WHERE size_bytes = 0;
