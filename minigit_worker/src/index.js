import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { diffLines } from 'diff';
import { createToken, hashPassword, requireAuth, sha256Hex, verifyPassword } from './auth.js';
import { ensureDemoAccount, resetDemoAccount } from './demoSeed.js';

const CHUNK_SIZE = 750_000;
const MAX_FILE_BYTES = 15_000_000;
const BINARY_EXTS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'pdf',
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'zip', 'tar', 'gz', 'rar', '7z', 'exe', 'bin', 'mp3', 'mp4',
]);
const BRANCH_NAME_RE = /^[a-zA-Z0-9._/-]{1,64}$/;
const textDecoder = new TextDecoder();
const textEncoder = new TextEncoder();

function toUint8Array(blobValue) {
  if (blobValue instanceof Uint8Array) return blobValue;
  if (blobValue instanceof ArrayBuffer) return new Uint8Array(blobValue);
  if (Array.isArray(blobValue)) return new Uint8Array(blobValue);
  return new Uint8Array(0);
}

/**
 * Persists a file in D1, storing <= 750 KB inline on `files` and automatically
 * splitting larger files into 750 KB chunks in `file_chunks`.
 */
async function saveFileToD1(db, { repoId, filename, contentType, bytes }) {
  const hash = await sha256Hex(bytes);

  if (bytes.length <= CHUNK_SIZE) {
    const fileRes = await db
      .prepare(
        'INSERT INTO files (repo_id, filename, content_type, sha256, content, chunk_count, size_bytes) VALUES (?, ?, ?, ?, ?, 0, ?)'
      )
      .bind(repoId, filename, contentType, hash, bytes, bytes.length)
      .run();
    return fileRes.meta.last_row_id;
  }

  const chunkCount = Math.ceil(bytes.length / CHUNK_SIZE);
  const fileRes = await db
    .prepare(
      'INSERT INTO files (repo_id, filename, content_type, sha256, content, chunk_count, size_bytes) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(repoId, filename, contentType, hash, new Uint8Array(0), chunkCount, bytes.length)
    .run();

  const fileId = fileRes.meta.last_row_id;
  try {
    const batchSize = 3;
    for (let i = 0; i < chunkCount; i += batchSize) {
      const stmts = [];
      for (let j = i; j < Math.min(i + batchSize, chunkCount); j++) {
        const slice = bytes.subarray(j * CHUNK_SIZE, (j + 1) * CHUNK_SIZE);
        stmts.push(
          db
            .prepare('INSERT INTO file_chunks (file_id, chunk_index, data) VALUES (?, ?, ?)')
            .bind(fileId, j, slice)
        );
      }
      await db.batch(stmts);
    }
    return fileId;
  } catch (err) {
    await db.prepare('DELETE FROM files WHERE id = ?').bind(fileId).run().catch(() => {});
    throw err;
  }
}

/** Reassembles full byte array for a file row (supporting both inline and chunked files). */
async function readFileBytes(db, fileRow) {
  if (!fileRow.chunk_count) {
    return toUint8Array(fileRow.content);
  }
  const totalSize = Number(fileRow.size_bytes) || 0;
  const out = new Uint8Array(totalSize);
  let offset = 0;
  for (let i = 0; i < fileRow.chunk_count; i++) {
    const row = await db
      .prepare('SELECT data FROM file_chunks WHERE file_id = ? AND chunk_index = ?')
      .bind(fileRow.id, i)
      .first();
    if (!row) {
      throw new Error(`Missing chunk ${i} for file ${fileRow.id}`);
    }
    const chunk = toUint8Array(row.data);
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return offset === totalSize ? out : out.subarray(0, offset);
}

/** Creates a ReadableStream that fetches and emits file chunks one at a time. */
function createChunkedStream(db, fileId, chunkCount) {
  return new ReadableStream({
    async start(controller) {
      try {
        for (let i = 0; i < chunkCount; i++) {
          const row = await db
            .prepare('SELECT data FROM file_chunks WHERE file_id = ? AND chunk_index = ?')
            .bind(fileId, i)
            .first();
          if (!row) {
            throw new Error(`Missing chunk ${i} for file ${fileId}`);
          }
          controller.enqueue(toUint8Array(row.data));
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });
}

/** Format diffLines output with +/- lines and up to 3 lines of surrounding context. */
function formatContextDiff(textA, textB) {
  const parts = diffLines(textA, textB);
  const annotated = [];
  for (const part of parts) {
    const rawLines = part.value.split('\n');
    if (rawLines[rawLines.length - 1] === '') rawLines.pop();
    const kind = part.added ? '+' : part.removed ? '-' : ' ';
    for (const line of rawLines) {
      annotated.push({ kind, line });
    }
  }

  const changedIndices = [];
  for (let i = 0; i < annotated.length; i++) {
    if (annotated[i].kind !== ' ') changedIndices.push(i);
  }
  if (changedIndices.length === 0) return [];

  const keep = new Set();
  for (const idx of changedIndices) {
    const start = Math.max(0, idx - 2);
    const end = Math.min(annotated.length - 1, idx + 2);
    for (let k = start; k <= end; k++) keep.add(k);
  }

  const output = [];
  let prevIdx = -1;
  for (let i = 0; i < annotated.length; i++) {
    if (!keep.has(i)) continue;
    if (prevIdx !== -1 && i > prevIdx + 1) {
      output.push('...');
    }
    const prefix = annotated[i].kind === ' ' ? '  ' : `${annotated[i].kind} `;
    output.push(prefix + annotated[i].line);
    prevIdx = i;
  }
  return output;
}

/** Find Lowest Common Ancestor commit ID between two commits in the same repo. */
function findLowestCommonAncestor(commits, commitIdA, commitIdB) {
  const byId = new Map(commits.map((c) => [c.id, c]));

  function getAncestorsWithDepth(startId) {
    const depths = new Map();
    const queue = [{ id: startId, depth: 0 }];
    while (queue.length > 0) {
      const { id, depth } = queue.shift();
      if (!id || depths.has(id)) continue;
      depths.set(id, depth);
      const node = byId.get(id);
      if (node) {
        if (node.parent_id) queue.push({ id: node.parent_id, depth: depth + 1 });
        if (node.merge_parent_id) queue.push({ id: node.merge_parent_id, depth: depth + 1 });
      }
    }
    return depths;
  }

  const ancestorsA = getAncestorsWithDepth(commitIdA);
  const ancestorsB = getAncestorsWithDepth(commitIdB);
  let bestId = null;
  let bestScore = Infinity;

  for (const [id, depthA] of ancestorsA.entries()) {
    if (ancestorsB.has(id)) {
      const score = depthA + ancestorsB.get(id);
      if (score < bestScore) {
        bestScore = score;
        bestId = id;
      }
    }
  }
  return bestId;
}

async function getCommitFilesMap(db, commitId) {
  if (!commitId) return new Map();
  const res = await db
    .prepare(
      `SELECT f.id, f.filename, f.sha256
       FROM commit_files cf
       JOIN files f ON cf.file_id = f.id
       WHERE cf.commit_id = ?`
    )
    .bind(commitId)
    .all();
  const map = new Map();
  for (const row of res.results) {
    map.set(row.filename, row);
  }
  return map;
}

async function ensureBranch(db, repoId, branchName) {
  let branch = await db
    .prepare('SELECT * FROM branches WHERE repo_id = ? AND name = ?')
    .bind(repoId, branchName)
    .first();

  if (!branch) {
    const latest = await db
      .prepare(
        'SELECT id FROM commits WHERE repo_id = ? ORDER BY created_at DESC, id DESC LIMIT 1'
      )
      .bind(repoId)
      .first();
    const inserted = await db
      .prepare('INSERT INTO branches (repo_id, name, head_commit_id) VALUES (?, ?, ?)')
      .bind(repoId, branchName, latest ? latest.id : null)
      .run();
    branch = {
      id: inserted.meta.last_row_id,
      repo_id: repoId,
      name: branchName,
      head_commit_id: latest ? latest.id : null,
    };
  }
  return branch;
}

const app = new Hono();

app.use(
  '*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  })
);

app.get('/health', (c) => c.json({ ok: true }));

// --- Auth Routes ---

app.post('/api/auth/signup', async (c) => {
  try {
    const { username, email, password } = await c.req.json();
    if (!username || !email || !password) {
      return c.json({ error: 'Username, email, and password are required' }, 400);
    }

    const existing = await c.env.DB.prepare(
      'SELECT id FROM users WHERE username = ? OR email = ?'
    )
      .bind(username.trim(), email.trim())
      .first();

    if (existing) {
      return c.json({ error: 'Username or email already exists' }, 409);
    }

    const passwordHash = await hashPassword(password);
    const result = await c.env.DB.prepare(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)'
    )
      .bind(username.trim(), email.trim(), passwordHash)
      .run();

    const user = {
      id: result.meta.last_row_id,
      username: username.trim(),
      email: email.trim(),
    };
    const token = await createToken(user, c.env);
    return c.json({ token, user });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.post('/api/auth/login', async (c) => {
  try {
    const { username, password } = await c.req.json();
    if (!username || !password) {
      return c.json({ error: 'Username and password are required' }, 400);
    }

    const user = await c.env.DB.prepare('SELECT * FROM users WHERE username = ?')
      .bind(username.trim())
      .first();

    if (!user) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    const safeUser = { id: user.id, username: user.username, email: user.email };
    const token = await createToken(safeUser, c.env);
    return c.json({ token, user: safeUser });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.post('/api/auth/demo', async (c) => {
  try {
    const user = await ensureDemoAccount(c.env.DB);
    const token = await createToken(user, c.env);
    return c.json({ token, user });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.post('/api/auth/demo/reset', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    if (user.username !== 'demo') {
      return c.json({ error: 'Only the demo account can reset sample data' }, 403);
    }
    await resetDemoAccount(c.env.DB);
    return c.json({ message: 'Demo workspace reset to sample repositories' });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

// --- Protected Repository, Branch & Commit Routes ---

app.get('/api/repos', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const [reposRes, branchesRes, commitsRes, filesRes] = await Promise.all([
      c.env.DB.prepare(
        'SELECT * FROM repositories WHERE owner_id = ? ORDER BY created_at DESC, id DESC'
      )
        .bind(user.id)
        .all(),
      c.env.DB.prepare(
        `SELECT b.* FROM branches b
         JOIN repositories r ON b.repo_id = r.id
         WHERE r.owner_id = ?
         ORDER BY CASE WHEN b.name = 'main' THEN 0 ELSE 1 END, b.created_at ASC, b.id ASC`
      )
        .bind(user.id)
        .all(),
      c.env.DB.prepare(
        `SELECT c.* FROM commits c
         JOIN repositories r ON c.repo_id = r.id
         WHERE r.owner_id = ?
         ORDER BY c.created_at DESC, c.id DESC`
      )
        .bind(user.id)
        .all(),
      c.env.DB.prepare(
        `SELECT cf.commit_id, f.id, f.filename
         FROM commit_files cf
         JOIN files f ON cf.file_id = f.id
         JOIN repositories r ON f.repo_id = r.id
         WHERE r.owner_id = ?
         ORDER BY f.filename ASC, f.id ASC`
      )
        .bind(user.id)
        .all(),
    ]);

    const filesByCommit = new Map();
    for (const row of filesRes.results) {
      const list = filesByCommit.get(row.commit_id) || [];
      list.push({ id: row.id, filename: row.filename });
      filesByCommit.set(row.commit_id, list);
    }

    const commitsByRepo = new Map();
    for (const commit of commitsRes.results) {
      const list = commitsByRepo.get(commit.repo_id) || [];
      list.push({
        ...commit,
        branch_name: commit.branch_name || 'main',
        files: filesByCommit.get(commit.id) || [],
      });
      commitsByRepo.set(commit.repo_id, list);
    }

    const branchesByRepo = new Map();
    for (const branch of branchesRes.results) {
      const list = branchesByRepo.get(branch.repo_id) || [];
      list.push(branch);
      branchesByRepo.set(branch.repo_id, list);
    }

    const repos = reposRes.results.map((repo) => {
      const repoCommits = commitsByRepo.get(repo.id) || [];
      let repoBranches = branchesByRepo.get(repo.id) || [];
      if (repoBranches.length === 0) {
        repoBranches = [
          {
            id: 0,
            repo_id: repo.id,
            name: 'main',
            head_commit_id: repoCommits[0]?.id || null,
          },
        ];
      }
      return {
        ...repo,
        branches: repoBranches,
        commits: repoCommits,
      };
    });

    return c.json(repos);
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.post('/api/repos', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const { name, description, language } = await c.req.json();
    if (!name || !name.trim()) {
      return c.json({ error: 'Repository name is required' }, 400);
    }

    const insertRes = await c.env.DB.prepare(
      'INSERT INTO repositories (name, description, language, owner_id) VALUES (?, ?, ?, ?)'
    )
      .bind(name.trim(), description || '', language || '', user.id)
      .run();

    const repoId = insertRes.meta.last_row_id;
    const branchRes = await c.env.DB.prepare(
      'INSERT INTO branches (repo_id, name, head_commit_id) VALUES (?, ?, NULL)'
    )
      .bind(repoId, 'main')
      .run();

    const repo = await c.env.DB.prepare('SELECT * FROM repositories WHERE id = ?')
      .bind(repoId)
      .first();

    return c.json({
      ...repo,
      branches: [{ id: branchRes.meta.last_row_id, repo_id: repoId, name: 'main', head_commit_id: null }],
      commits: [],
    });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.delete('/api/repos/:id', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const id = Number(c.req.param('id'));
    await c.env.DB.prepare('DELETE FROM repositories WHERE id = ? AND owner_id = ?')
      .bind(id, user.id)
      .run();
    return c.json({ message: 'Repository deleted' });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.post('/api/repos/:id/branches', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const repoId = Number(c.req.param('id'));
    const { name, from_branch = 'main' } = await c.req.json();
    const branchName = (name || '').trim();

    if (!BRANCH_NAME_RE.test(branchName)) {
      return c.json(
        { error: 'Branch name must be 1-64 chars (letters, numbers, ., _, /, -)' },
        400
      );
    }

    const repo = await c.env.DB.prepare(
      'SELECT id FROM repositories WHERE id = ? AND owner_id = ?'
    )
      .bind(repoId, user.id)
      .first();

    if (!repo) {
      return c.json({ error: 'Repository not found' }, 404);
    }

    const existing = await c.env.DB.prepare(
      'SELECT id FROM branches WHERE repo_id = ? AND name = ?'
    )
      .bind(repoId, branchName)
      .first();
    if (existing) {
      return c.json({ error: `Branch "${branchName}" already exists` }, 409);
    }

    const baseBranch = await c.env.DB.prepare(
      'SELECT head_commit_id FROM branches WHERE repo_id = ? AND name = ?'
    )
      .bind(repoId, from_branch)
      .first();

    const headCommitId = baseBranch ? baseBranch.head_commit_id : null;
    const insertRes = await c.env.DB.prepare(
      'INSERT INTO branches (repo_id, name, head_commit_id) VALUES (?, ?, ?)'
    )
      .bind(repoId, branchName, headCommitId)
      .run();

    const created = await c.env.DB.prepare('SELECT * FROM branches WHERE id = ?')
      .bind(insertRes.meta.last_row_id)
      .first();

    return c.json(created);
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.post('/api/repos/:id/merge', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const repoId = Number(c.req.param('id'));
    const { source_branch, target_branch = 'main' } = await c.req.json();

    if (!source_branch || !target_branch || source_branch === target_branch) {
      return c.json({ error: 'Select two distinct branches to merge' }, 400);
    }

    const repo = await c.env.DB.prepare(
      'SELECT id FROM repositories WHERE id = ? AND owner_id = ?'
    )
      .bind(repoId, user.id)
      .first();
    if (!repo) {
      return c.json({ error: 'Repository not found' }, 404);
    }

    const [source, target] = await Promise.all([
      c.env.DB.prepare('SELECT * FROM branches WHERE repo_id = ? AND name = ?')
        .bind(repoId, source_branch)
        .first(),
      c.env.DB.prepare('SELECT * FROM branches WHERE repo_id = ? AND name = ?')
        .bind(repoId, target_branch)
        .first(),
    ]);

    if (!source || !target) {
      return c.json({ error: 'Source or target branch not found' }, 404);
    }
    if (!source.head_commit_id) {
      return c.json({ error: `Branch "${source_branch}" has no commits to merge` }, 400);
    }
    if (source.head_commit_id === target.head_commit_id) {
      return c.json({ error: 'Branches are already at the same commit' }, 400);
    }

    const allCommitsRes = await c.env.DB.prepare(
      'SELECT id, parent_id, merge_parent_id FROM commits WHERE repo_id = ?'
    )
      .bind(repoId)
      .all();

    const lcaId = target.head_commit_id
      ? findLowestCommonAncestor(allCommitsRes.results, target.head_commit_id, source.head_commit_id)
      : null;

    const [baseMap, targetMap, sourceMap] = await Promise.all([
      getCommitFilesMap(c.env.DB, lcaId),
      getCommitFilesMap(c.env.DB, target.head_commit_id),
      getCommitFilesMap(c.env.DB, source.head_commit_id),
    ]);

    const allNames = new Set([...baseMap.keys(), ...targetMap.keys(), ...sourceMap.keys()]);
    const mergedFileIds = [];

    for (const filename of allNames) {
      const baseFile = baseMap.get(filename);
      const targetFile = targetMap.get(filename);
      const sourceFile = sourceMap.get(filename);

      const sourceChanged =
        (baseFile?.sha256 || null) !== (sourceFile?.sha256 || null);
      const targetChanged =
        (baseFile?.sha256 || null) !== (targetFile?.sha256 || null);

      let chosen = targetFile;
      if (sourceChanged && !targetChanged) {
        chosen = sourceFile;
      } else if (sourceChanged && targetChanged) {
        chosen = sourceFile || targetFile;
      }

      if (chosen) {
        mergedFileIds.push(chosen.id);
      }
    }

    const mergeMessage = `Merge branch '${source_branch}' into ${target_branch}`;
    const commitInsert = await c.env.DB.prepare(
      `INSERT INTO commits (repo_id, message, branch_name, parent_id, merge_parent_id)
       VALUES (?, ?, ?, ?, ?)`
    )
      .bind(repoId, mergeMessage, target_branch, target.head_commit_id, source.head_commit_id)
      .run();

    const mergeCommitId = commitInsert.meta.last_row_id;

    if (mergedFileIds.length > 0) {
      await c.env.DB.batch(
        mergedFileIds.map((fileId) =>
          c.env.DB.prepare('INSERT INTO commit_files (commit_id, file_id) VALUES (?, ?)').bind(
            mergeCommitId,
            fileId
          )
        )
      );
    }

    await c.env.DB.prepare('UPDATE branches SET head_commit_id = ? WHERE id = ?')
      .bind(mergeCommitId, target.id)
      .run();

    const commit = await c.env.DB.prepare('SELECT * FROM commits WHERE id = ?')
      .bind(mergeCommitId)
      .first();

    return c.json({ commit, merged_files_count: mergedFileIds.length });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.post('/api/commits', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const { repo_id, message, branch_name = 'main', inline_files = [] } = await c.req.json();
    const repoId = Number(repo_id);

    if (!message || !message.trim()) {
      return c.json({ error: 'Commit message is required' }, 400);
    }

    const repo = await c.env.DB.prepare(
      'SELECT id FROM repositories WHERE id = ? AND owner_id = ?'
    )
      .bind(repoId, user.id)
      .first();

    if (!repo) {
      return c.json({ error: 'Repository not found' }, 404);
    }

    for (const item of inline_files) {
      const filename = (item.filename || '').trim();
      if (!filename) {
        return c.json({ error: 'Each inline file must have a filename' }, 400);
      }
      const byteLen = textEncoder.encode(item.content || '').length;
      if (byteLen > MAX_FILE_BYTES) {
        return c.json({ error: `File "${filename}" exceeds 15 MB free database limit` }, 413);
      }
    }

    const branch = await ensureBranch(c.env.DB, repoId, branch_name);
    const parentId = branch.head_commit_id || null;

    const insertRes = await c.env.DB.prepare(
      'INSERT INTO commits (repo_id, message, branch_name, parent_id) VALUES (?, ?, ?, ?)'
    )
      .bind(repoId, message.trim(), branch.name, parentId)
      .run();

    const commitId = insertRes.meta.last_row_id;

    // Carry forward parent commit's snapshot, replacing any filenames overridden by inline_files
    const inheritedMap = await getCommitFilesMap(c.env.DB, parentId);
    for (const item of inline_files) {
      inheritedMap.delete(item.filename.trim());
    }

    const commitFileLinks = Array.from(inheritedMap.values()).map((f) => f.id);

    for (const item of inline_files) {
      const filename = item.filename.trim();
      const bytes = textEncoder.encode(item.content ?? '');
      const fileId = await saveFileToD1(c.env.DB, {
        repoId,
        filename,
        contentType: 'text/plain; charset=utf-8',
        bytes,
      });
      commitFileLinks.push(fileId);
    }

    if (commitFileLinks.length > 0) {
      await c.env.DB.batch(
        commitFileLinks.map((fileId) =>
          c.env.DB.prepare('INSERT INTO commit_files (commit_id, file_id) VALUES (?, ?)').bind(
            commitId,
            fileId
          )
        )
      );
    }

    await c.env.DB.prepare('UPDATE branches SET head_commit_id = ? WHERE id = ?')
      .bind(commitId, branch.id)
      .run();

    const commit = await c.env.DB.prepare('SELECT * FROM commits WHERE id = ?')
      .bind(commitId)
      .first();

    return c.json(commit);
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.post('/api/commits/:commitId/files', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const commitId = Number(c.req.param('commitId'));
    const body = await c.req.parseBody({ all: true });
    const repoIdRaw = Array.isArray(body.repo_id) ? body.repo_id[0] : body.repo_id;
    const repoId = Number(repoIdRaw);

    const rawFiles = body.files ?? body.file;
    const uploadedFiles = (Array.isArray(rawFiles) ? rawFiles : [rawFiles]).filter(
      (f) => f instanceof File
    );

    if (uploadedFiles.length === 0) {
      return c.json({ error: 'No file uploaded' }, 400);
    }

    for (const file of uploadedFiles) {
      if (file.size > MAX_FILE_BYTES) {
        return c.json({ error: `File "${file.name}" exceeds 15 MB free database limit` }, 413);
      }
    }

    const commit = await c.env.DB.prepare(
      `SELECT c.id FROM commits c
       JOIN repositories r ON c.repo_id = r.id
       WHERE c.id = ? AND c.repo_id = ? AND r.owner_id = ?`
    )
      .bind(commitId, repoId, user.id)
      .first();

    if (!commit) {
      return c.json({ error: 'Commit not found' }, 404);
    }

    const existingMap = await getCommitFilesMap(c.env.DB, commitId);
    const savedIds = [];

    for (const file of uploadedFiles) {
      const existing = existingMap.get(file.name);
      if (existing) {
        await c.env.DB.prepare(
          'DELETE FROM commit_files WHERE commit_id = ? AND file_id = ?'
        )
          .bind(commitId, existing.id)
          .run();
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const contentType = file.type || 'application/octet-stream';
      const fileId = await saveFileToD1(c.env.DB, {
        repoId,
        filename: file.name,
        contentType,
        bytes,
      });

      await c.env.DB.prepare('INSERT INTO commit_files (commit_id, file_id) VALUES (?, ?)')
        .bind(commitId, fileId)
        .run();

      savedIds.push(fileId);
    }

    return c.json({
      message: 'File snapshotted successfully',
      fileId: savedIds[0],
      fileIds: savedIds,
    });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.get('/api/files/:id', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const fileId = Number(c.req.param('id'));

    const file = await c.env.DB.prepare(
      `SELECT f.id, f.filename, f.content_type, f.content, f.chunk_count, f.size_bytes
       FROM files f
       JOIN repositories r ON f.repo_id = r.id
       WHERE f.id = ? AND r.owner_id = ?`
    )
      .bind(fileId, user.id)
      .first();

    if (!file) {
      return c.json({ error: 'File not found' }, 404);
    }

    const headers = new Headers({
      'Content-Type': file.content_type || 'application/octet-stream',
    });

    if (c.req.query('action') === 'download') {
      const safeName = file.filename.split('/').pop().replace(/["\r\n]/g, '_');
      headers.set('Content-Disposition', `attachment; filename="${safeName}"`);
    }

    if (file.chunk_count > 0) {
      if (file.size_bytes) {
        headers.set('Content-Length', String(file.size_bytes));
      }
      const stream = createChunkedStream(c.env.DB, file.id, file.chunk_count);
      return new Response(stream, { status: 200, headers });
    }

    const bytes = toUint8Array(file.content);
    headers.set('Content-Length', String(bytes.length));
    return new Response(bytes, { status: 200, headers });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.get('/api/repos/:id/files/history', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const repoId = Number(c.req.param('id'));
    const filename = (c.req.query('filename') || '').trim();

    if (!filename) {
      return c.json({ error: 'filename query parameter is required' }, 400);
    }

    const repo = await c.env.DB.prepare(
      'SELECT id FROM repositories WHERE id = ? AND owner_id = ?'
    )
      .bind(repoId, user.id)
      .first();

    if (!repo) {
      return c.json({ error: 'Repository not found' }, 404);
    }

    const rowsRes = await c.env.DB.prepare(
      `SELECT c.id AS commit_id, c.message, c.branch_name, c.parent_id, c.merge_parent_id, c.created_at,
              f.id AS file_id, f.filename, f.sha256, f.content, f.chunk_count, f.size_bytes
       FROM commits c
       JOIN commit_files cf ON c.id = cf.commit_id
       JOIN files f ON cf.file_id = f.id
       WHERE c.repo_id = ? AND f.filename = ?
       ORDER BY c.created_at ASC, c.id ASC`
    )
      .bind(repoId, filename)
      .all();

    const ext = filename.split('.').pop().toLowerCase();
    const isBinary = BINARY_EXTS.has(ext);
    const shaByCommitId = new Map(rowsRes.results.map((r) => [r.commit_id, r.sha256]));

    const versions = await Promise.all(
      rowsRes.results.map(async (row) => {
        const parentSha = row.parent_id ? shaByCommitId.get(row.parent_id) : null;
        const changed = !parentSha || parentSha !== row.sha256;
        let content = null;
        if (!isBinary) {
          const bytes = await readFileBytes(c.env.DB, {
            id: row.file_id,
            content: row.content,
            chunk_count: row.chunk_count,
            size_bytes: row.size_bytes,
          });
          content = textDecoder.decode(bytes);
        }
        return {
          commit_id: row.commit_id,
          message: row.message,
          branch_name: row.branch_name || 'main',
          parent_id: row.parent_id,
          merge_parent_id: row.merge_parent_id,
          created_at: row.created_at,
          file_id: row.file_id,
          sha256: row.sha256,
          changed,
          content,
        };
      })
    );

    return c.json({ filename, binary: isBinary, versions });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.get('/api/compare/:commitA/:commitB', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const commitA = Number(c.req.param('commitA'));
    const commitB = Number(c.req.param('commitB'));

    const query = `
      SELECT f.id, f.filename, f.sha256, f.content, f.chunk_count, f.size_bytes
      FROM files f
      JOIN commit_files cf ON f.id = cf.file_id
      JOIN repositories r ON f.repo_id = r.id
      WHERE cf.commit_id = ? AND r.owner_id = ?
    `;

    const [resultA, resultB] = await Promise.all([
      c.env.DB.prepare(query).bind(commitA, user.id).all(),
      c.env.DB.prepare(query).bind(commitB, user.id).all(),
    ]);

    const mapA = new Map();
    for (const f of resultA.results) {
      mapA.set(f.filename, f);
    }

    const mapB = new Map();
    for (const f of resultB.results) {
      mapB.set(f.filename, f);
    }

    const added = [];
    const removed = [];
    const modified = [];
    const unchanged = [];

    for (const [filename, fileB] of mapB.entries()) {
      const fileA = mapA.get(filename);
      if (!fileA) {
        added.push(filename);
      } else if (fileA.sha256 === fileB.sha256) {
        unchanged.push(filename);
      } else {
        const ext = filename.split('.').pop().toLowerCase();
        if (BINARY_EXTS.has(ext)) {
          modified.push({ filename, diff: ['File changed'] });
        } else {
          const [bytesA, bytesB] = await Promise.all([
            readFileBytes(c.env.DB, fileA),
            readFileBytes(c.env.DB, fileB),
          ]);
          const textA = textDecoder.decode(bytesA);
          const textB = textDecoder.decode(bytesB);
          modified.push({ filename, diff: formatContextDiff(textA, textB) });
        }
      }
    }

    for (const filename of mapA.keys()) {
      if (!mapB.has(filename)) {
        removed.push(filename);
      }
    }

    return c.json({ added, removed, modified, unchanged });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

export default app;
