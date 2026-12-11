PRAGMA foreign_keys = ON;

ALTER TABLE commits ADD COLUMN branch_name TEXT NOT NULL DEFAULT 'main';
ALTER TABLE commits ADD COLUMN parent_id INTEGER REFERENCES commits(id) ON DELETE SET NULL;
ALTER TABLE commits ADD COLUMN merge_parent_id INTEGER REFERENCES commits(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS branches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  repo_id INTEGER NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  head_commit_id INTEGER REFERENCES commits(id) ON DELETE SET NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(repo_id, name)
);

CREATE INDEX IF NOT EXISTS idx_branches_repo ON branches(repo_id);

INSERT OR IGNORE INTO branches (repo_id, name, head_commit_id)
SELECT r.id, 'main', (
  SELECT c.id FROM commits c WHERE c.repo_id = r.id ORDER BY c.created_at DESC, c.id DESC LIMIT 1
)
FROM repositories r;
