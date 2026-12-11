import { hashPassword, sha256Hex } from './auth.js';

const encoder = new TextEncoder();

async function insertFile(db, repoId, filename, textContent, contentType = 'text/plain; charset=utf-8') {
  const bytes = encoder.encode(textContent);
  const hash = await sha256Hex(bytes);
  const res = await db
    .prepare(
      'INSERT INTO files (repo_id, filename, content_type, sha256, content) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(repoId, filename, contentType, hash, bytes)
    .run();
  return res.meta.last_row_id;
}

async function linkCommitFile(db, commitId, fileId) {
  await db
    .prepare('INSERT INTO commit_files (commit_id, file_id) VALUES (?, ?)')
    .bind(commitId, fileId)
    .run();
}

/**
 * Ensures the `demo` user exists and has sample repositories, commits, and files
 * so recruiters can immediately inspect Commit Graphs, View Files, and Compare Diffs.
 */
export async function ensureDemoAccount(db) {
  let user = await db
    .prepare('SELECT id, username, email FROM users WHERE username = ?')
    .bind('demo')
    .first();

  if (!user) {
    const passwordHash = await hashPassword('demo1234');
    const created = await db
      .prepare('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)')
      .bind('demo', 'demo@minigit.dev', passwordHash)
      .run();
    user = {
      id: created.meta.last_row_id,
      username: 'demo',
      email: 'demo@minigit.dev',
    };
  }

  const repoCount = await db
    .prepare('SELECT COUNT(*) as total FROM repositories WHERE owner_id = ?')
    .bind(user.id)
    .first();

  if (repoCount && repoCount.total > 0) {
    return user;
  }

  // Repo 1: mini-git-engine (3 commits with evolving files for rich diff comparisons)
  const repo1Res = await db
    .prepare(
      'INSERT INTO repositories (name, description, language, owner_id, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(
      'mini-git-engine',
      'Lightweight snapshot versioning engine with line-by-line commit diffing.',
      'JavaScript',
      user.id,
      '2026-12-01 09:00:00'
    )
    .run();
  const repo1Id = repo1Res.meta.last_row_id;

  const r1c1 = (
    await db
      .prepare('INSERT INTO commits (repo_id, message, created_at) VALUES (?, ?, ?)')
      .bind(repo1Id, 'Initial commit: setup snapshot store', '2026-12-01 09:15:00')
      .run()
  ).meta.last_row_id;

  const r1c1Index = await insertFile(
    db,
    repo1Id,
    'index.js',
    `export function createSnapshot(files) {
  const timestamp = Date.now();
  return {
    timestamp,
    count: files.length,
    files,
  };
}
`
  );
  const r1c1Readme = await insertFile(
    db,
    repo1Id,
    'README.md',
    `# mini-git-engine

Simple commit snapshot store for tracking file revisions.
`
  );
  await linkCommitFile(db, r1c1, r1c1Index);
  await linkCommitFile(db, r1c1, r1c1Readme);

  const r1c2 = (
    await db
      .prepare('INSERT INTO commits (repo_id, message, created_at) VALUES (?, ?, ?)')
      .bind(repo1Id, 'Add line diff utility and SHA-256 hashing', '2026-12-02 14:20:00')
      .run()
  ).meta.last_row_id;

  const r1c2Index = await insertFile(
    db,
    repo1Id,
    'index.js',
    `import { hashContent } from './diff.js';

export async function createSnapshot(files) {
  const timestamp = new Date().toISOString();
  const hashed = await Promise.all(
    files.map(async (f) => ({ ...f, hash: await hashContent(f.body) }))
  );
  return {
    timestamp,
    count: hashed.length,
    files: hashed,
  };
}
`
  );
  const r1c2Diff = await insertFile(
    db,
    repo1Id,
    'diff.js',
    `export async function hashContent(text) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
`
  );
  await linkCommitFile(db, r1c2, r1c2Index);
  await linkCommitFile(db, r1c2, r1c2Diff);
  await linkCommitFile(db, r1c2, r1c1Readme);

  const r1c3 = (
    await db
      .prepare('INSERT INTO commits (repo_id, message, created_at) VALUES (?, ?, ?)')
      .bind(repo1Id, 'Update README docs & add compareCommits helper', '2026-12-03 18:05:00')
      .run()
  ).meta.last_row_id;

  const r1c3Diff = await insertFile(
    db,
    repo1Id,
    'diff.js',
    `export async function hashContent(text) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function compareCommits(snapA, snapB) {
  const namesA = new Set(snapA.files.map((f) => f.name));
  const namesB = new Set(snapB.files.map((f) => f.name));
  return {
    added: [...namesB].filter((n) => !namesA.has(n)),
    removed: [...namesA].filter((n) => !namesB.has(n)),
  };
}
`
  );
  const r1c3Readme = await insertFile(
    db,
    repo1Id,
    'README.md',
    `# mini-git-engine

Simple commit snapshot store for tracking file revisions and comparing diffs.

## Features
- SHA-256 content hashing
- Line-by-line commit comparison
`
  );
  await linkCommitFile(db, r1c3, r1c2Index);
  await linkCommitFile(db, r1c3, r1c3Diff);
  await linkCommitFile(db, r1c3, r1c3Readme);

  // Repo 2: cloud-notes-api (2 commits)
  const repo2Res = await db
    .prepare(
      'INSERT INTO repositories (name, description, language, owner_id, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(
      'cloud-notes-api',
      'Minimal REST API for markdown notes with token auth.',
      'Python',
      user.id,
      '2026-12-04 11:00:00'
    )
    .run();
  const repo2Id = repo2Res.meta.last_row_id;

  const r2c1 = (
    await db
      .prepare('INSERT INTO commits (repo_id, message, created_at) VALUES (?, ?, ?)')
      .bind(repo2Id, 'Bootstrap API routes and healthcheck', '2026-12-04 11:10:00')
      .run()
  ).meta.last_row_id;

  const r2c1App = await insertFile(
    db,
    repo2Id,
    'app.py',
    `from fastapi import FastAPI

app = FastAPI()

@app.get("/health")
def health():
    return {"status": "ok"}
`
  );
  await linkCommitFile(db, r2c1, r2c1App);

  const r2c2 = (
    await db
      .prepare('INSERT INTO commits (repo_id, message, created_at) VALUES (?, ?, ?)')
      .bind(repo2Id, 'Add notes CRUD endpoints', '2026-12-05 16:45:00')
      .run()
  ).meta.last_row_id;

  const r2c2App = await insertFile(
    db,
    repo2Id,
    'app.py',
    `from fastapi import FastAPI

app = FastAPI()
NOTES = []

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/notes")
def list_notes():
    return {"notes": NOTES}

@app.post("/notes")
def create_note(title: str, body: str):
    note = {"id": len(NOTES) + 1, "title": title, "body": body}
    NOTES.append(note)
    return note
`
  );
  await linkCommitFile(db, r2c2, r2c2App);

  return user;
}

/** Deletes all demo user repositories and re-seeds the default sample data. */
export async function resetDemoAccount(db) {
  const user = await db
    .prepare('SELECT id FROM users WHERE username = ?')
    .bind('demo')
    .first();

  if (user) {
    await db.prepare('DELETE FROM repositories WHERE owner_id = ?').bind(user.id).run();
  }

  return ensureDemoAccount(db);
}
