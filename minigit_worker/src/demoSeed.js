import { hashPassword, sha256Hex } from './auth.js';

const encoder = new TextEncoder();

async function insertFile(db, repoId, filename, textContent, contentType = 'text/plain; charset=utf-8') {
  const bytes = encoder.encode(textContent);
  const hash = await sha256Hex(bytes);
  const res = await db
    .prepare(
      'INSERT INTO files (repo_id, filename, content_type, sha256, content, chunk_count, size_bytes) VALUES (?, ?, ?, ?, ?, 0, ?)'
    )
    .bind(repoId, filename, contentType, hash, bytes, bytes.length)
    .run();
  return res.meta.last_row_id;
}

async function linkCommitFiles(db, commitId, fileIds) {
  if (!fileIds.length) return;
  const stmts = fileIds.map((fileId) =>
    db.prepare('INSERT INTO commit_files (commit_id, file_id) VALUES (?, ?)').bind(commitId, fileId)
  );
  await db.batch(stmts);
}

/**
 * Ensures the `demo` user exists and has sample repositories, branches, commits,
 * and files so recruiters can inspect a branching DAG, edit files, and compare diffs.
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

  // Repo 1: mini-git-engine (4 commits across main + feature/hashing + merge)
  const repo1Id = (
    await db
      .prepare(
        'INSERT INTO repositories (name, description, language, owner_id, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .bind(
        'mini-git-engine',
        'Lightweight snapshot versioning engine with branching, merging, and line-by-line diffs.',
        'JavaScript',
        user.id,
        '2026-12-01 09:00:00'
      )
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

  // Commit 1 on main
  const r1c1 = (
    await db
      .prepare(
        'INSERT INTO commits (repo_id, message, branch_name, parent_id, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .bind(repo1Id, 'Initial commit: setup snapshot store', 'main', null, '2026-12-01 09:15:00')
      .run()
  ).meta.last_row_id;
  await linkCommitFiles(db, r1c1, [r1c1Index, r1c1Readme]);

  // Commit 2 branched onto feature/hashing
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

export function compareSnapshots(snapA, snapB) {
  const namesA = new Set(snapA.files.map((f) => f.name));
  const namesB = new Set(snapB.files.map((f) => f.name));
  return {
    added: [...namesB].filter((n) => !namesA.has(n)),
    removed: [...namesA].filter((n) => !namesB.has(n)),
  };
}
`
  );
  const r1c2 = (
    await db
      .prepare(
        'INSERT INTO commits (repo_id, message, branch_name, parent_id, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .bind(
        repo1Id,
        'Add SHA-256 hashing & snapshot diffing',
        'feature/hashing',
        r1c1,
        '2026-12-02 14:20:00'
      )
      .run()
  ).meta.last_row_id;
  await linkCommitFiles(db, r1c2, [r1c2Index, r1c2Diff, r1c1Readme]);

  // Commit 3 on main (parallel documentation update)
  const r1c3Readme = await insertFile(
    db,
    repo1Id,
    'README.md',
    `# mini-git-engine

Simple commit snapshot store for tracking file revisions and comparing diffs.

## Quick Start
\`\`\`js
import { createSnapshot } from './index.js';
\`\`\`
`
  );
  const r1c3 = (
    await db
      .prepare(
        'INSERT INTO commits (repo_id, message, branch_name, parent_id, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .bind(repo1Id, 'Document quick start in README', 'main', r1c1, '2026-12-03 11:00:00')
      .run()
  ).meta.last_row_id;
  await linkCommitFiles(db, r1c3, [r1c1Index, r1c3Readme]);

  // Commit 4: Merge feature/hashing into main
  const r1c4 = (
    await db
      .prepare(
        'INSERT INTO commits (repo_id, message, branch_name, parent_id, merge_parent_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(
        repo1Id,
        "Merge branch 'feature/hashing' into main",
        'main',
        r1c3,
        r1c2,
        '2026-12-04 16:30:00'
      )
      .run()
  ).meta.last_row_id;
  await linkCommitFiles(db, r1c4, [r1c2Index, r1c2Diff, r1c3Readme]);

  // Commit 5 on main: refine createSnapshot validation & exports (gives index.js 3 distinct revisions)
  const r1c5Index = await insertFile(
    db,
    repo1Id,
    'index.js',
    `import { hashContent, compareSnapshots } from './diff.js';

const MAX_FILES = 100;

export async function createSnapshot(files = []) {
  if (files.length > MAX_FILES) {
    throw new Error(\`Snapshot exceeds \${MAX_FILES} files\`);
  }
  const timestamp = new Date().toISOString();
  const hashed = await Promise.all(
    files.map(async (f) => ({
      name: f.name,
      size: f.body.length,
      hash: await hashContent(f.body),
    }))
  );
  return {
    timestamp,
    count: hashed.length,
    files: hashed,
  };
}

export { compareSnapshots };
`
  );
  const r1c5 = (
    await db
      .prepare(
        'INSERT INTO commits (repo_id, message, branch_name, parent_id, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .bind(
        repo1Id,
        'Validate file limits and include byte sizes in snapshot',
        'main',
        r1c4,
        '2026-12-05 10:10:00'
      )
      .run()
  ).meta.last_row_id;
  await linkCommitFiles(db, r1c5, [r1c5Index, r1c2Diff, r1c3Readme]);

  await db.batch([
    db
      .prepare('INSERT INTO branches (repo_id, name, head_commit_id) VALUES (?, ?, ?)')
      .bind(repo1Id, 'main', r1c5),
    db
      .prepare('INSERT INTO branches (repo_id, name, head_commit_id) VALUES (?, ?, ?)')
      .bind(repo1Id, 'feature/hashing', r1c2),
  ]);

  // Repo 2: cloud-notes-api (2 commits on main)
  const repo2Id = (
    await db
      .prepare(
        'INSERT INTO repositories (name, description, language, owner_id, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .bind(
        'cloud-notes-api',
        'Minimal REST API for markdown notes with token auth.',
        'Python',
        user.id,
        '2026-12-05 11:00:00'
      )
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
  const r2c1 = (
    await db
      .prepare(
        'INSERT INTO commits (repo_id, message, branch_name, parent_id, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .bind(repo2Id, 'Bootstrap API routes and healthcheck', 'main', null, '2026-12-05 11:10:00')
      .run()
  ).meta.last_row_id;
  await linkCommitFiles(db, r2c1, [r2c1App]);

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
  const r2c2 = (
    await db
      .prepare(
        'INSERT INTO commits (repo_id, message, branch_name, parent_id, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .bind(repo2Id, 'Add notes CRUD endpoints', 'main', r2c1, '2026-12-06 16:45:00')
      .run()
  ).meta.last_row_id;
  await linkCommitFiles(db, r2c2, [r2c2App]);

  await db
    .prepare('INSERT INTO branches (repo_id, name, head_commit_id) VALUES (?, ?, ?)')
    .bind(repo2Id, 'main', r2c2)
    .run();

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
