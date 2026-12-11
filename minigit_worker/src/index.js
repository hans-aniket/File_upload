import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { diffLines } from 'diff';
import { createToken, hashPassword, requireAuth, sha256Hex, verifyPassword } from './auth.js';
import { ensureDemoAccount, resetDemoAccount } from './demoSeed.js';

const MAX_FILE_BYTES = 1_500_000;
const BINARY_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'pdf']);
const textDecoder = new TextDecoder();

function toUint8Array(blobValue) {
  if (blobValue instanceof Uint8Array) return blobValue;
  if (blobValue instanceof ArrayBuffer) return new Uint8Array(blobValue);
  if (Array.isArray(blobValue)) return new Uint8Array(blobValue);
  return new Uint8Array(0);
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

// --- Protected Repository & Commit Routes ---

app.get('/api/repos', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const [reposRes, commitsRes, filesRes] = await Promise.all([
      c.env.DB.prepare(
        'SELECT * FROM repositories WHERE owner_id = ? ORDER BY created_at DESC, id DESC'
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
         ORDER BY f.id ASC`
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
        files: filesByCommit.get(commit.id) || [],
      });
      commitsByRepo.set(commit.repo_id, list);
    }

    const repos = reposRes.results.map((repo) => ({
      ...repo,
      commits: commitsByRepo.get(repo.id) || [],
    }));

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

    const repo = await c.env.DB.prepare('SELECT * FROM repositories WHERE id = ?')
      .bind(insertRes.meta.last_row_id)
      .first();

    return c.json({ ...repo, commits: [] });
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

app.post('/api/commits', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const { repo_id, message } = await c.req.json();
    const repo = await c.env.DB.prepare(
      'SELECT id FROM repositories WHERE id = ? AND owner_id = ?'
    )
      .bind(Number(repo_id), user.id)
      .first();

    if (!repo) {
      return c.json({ error: 'Repository not found' }, 404);
    }

    const insertRes = await c.env.DB.prepare(
      'INSERT INTO commits (repo_id, message) VALUES (?, ?)'
    )
      .bind(repo.id, message)
      .run();

    const commit = await c.env.DB.prepare('SELECT * FROM commits WHERE id = ?')
      .bind(insertRes.meta.last_row_id)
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
    const body = await c.req.parseBody();
    const repoId = Number(body.repo_id);
    const file = body.file;

    if (!(file instanceof File)) {
      return c.json({ error: 'No file uploaded' }, 400);
    }

    if (file.size > MAX_FILE_BYTES) {
      return c.json({ error: 'File exceeds 1.5 MB free database limit' }, 413);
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

    const bytes = new Uint8Array(await file.arrayBuffer());
    const hash = await sha256Hex(bytes);
    const contentType = file.type || 'application/octet-stream';

    const fileRes = await c.env.DB.prepare(
      'INSERT INTO files (repo_id, filename, content_type, sha256, content) VALUES (?, ?, ?, ?, ?)'
    )
      .bind(repoId, file.name, contentType, hash, bytes)
      .run();

    const fileId = fileRes.meta.last_row_id;

    await c.env.DB.prepare('INSERT INTO commit_files (commit_id, file_id) VALUES (?, ?)')
      .bind(commitId, fileId)
      .run();

    return c.json({ message: 'File snapshotted successfully', fileId });
  } catch (err) {
    return c.json({ error: err.message }, 500);
  }
});

app.get('/api/files/:id', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const fileId = Number(c.req.param('id'));

    const file = await c.env.DB.prepare(
      `SELECT f.filename, f.content_type, f.content
       FROM files f
       JOIN repositories r ON f.repo_id = r.id
       WHERE f.id = ? AND r.owner_id = ?`
    )
      .bind(fileId, user.id)
      .first();

    if (!file) {
      return c.json({ error: 'File not found' }, 404);
    }

    const bytes = toUint8Array(file.content);
    const headers = new Headers({
      'Content-Type': file.content_type || 'application/octet-stream',
    });

    if (c.req.query('action') === 'download') {
      const safeName = file.filename.replace(/["\r\n]/g, '_');
      headers.set('Content-Disposition', `attachment; filename="${safeName}"`);
    }

    return new Response(bytes, { status: 200, headers });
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
      SELECT f.filename, f.sha256, f.content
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
          const textA = textDecoder.decode(toUint8Array(fileA.content));
          const textB = textDecoder.decode(toUint8Array(fileB.content));
          const diffResult = diffLines(textA, textB);

          const formattedDiff = [];
          for (const part of diffResult) {
            if (part.added || part.removed) {
              const prefix = part.added ? '+ ' : '- ';
              for (const line of part.value.split('\n')) {
                if (line) formattedDiff.push(prefix + line);
              }
            }
          }
          modified.push({ filename, diff: formattedDiff });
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
