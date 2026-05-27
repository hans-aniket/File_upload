const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const diff = require('diff');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('./db');

const app = express();
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key';

app.use(cors());
app.use(express.json());

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ storage: storage });

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Middleware to protect routes
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// Auth Routes
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await db.query(
      'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email',
      [username, email, hashedPassword]
    );
    const user = result.rows[0];
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const result = await db.query('SELECT * FROM users WHERE username = $1', [username]);
    if (result.rows.length === 0) return res.status(401).json({ error: 'Invalid credentials' });
    
    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) return res.status(401).json({ error: 'Invalid credentials' });
    
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, username: user.username, email: user.email } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/repos', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(`
      SELECT r.*, 
             json_agg(
               json_build_object(
                 'id', c.id,
                 'message', c.message,
                 'created_at', c.created_at,
                 'files', (
                    SELECT COALESCE(json_agg(json_build_object('id', f.id, 'filename', f.filename)), '[]')
                    FROM files f
                    JOIN commit_files cf ON f.id = cf.file_id
                    WHERE cf.commit_id = c.id
                 )
               ) ORDER BY c.created_at DESC
             ) as commits
      FROM repositories r
      LEFT JOIN commits c ON r.id = c.repo_id
      WHERE r.owner_id = $1
      GROUP BY r.id
      ORDER BY r.created_at DESC;
    `, [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/repos', authenticateToken, async (req, res) => {
  try {
    const { name, description, language } = req.body;
    const result = await db.query(
      'INSERT INTO repositories (name, description, language, owner_id) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, description, language, req.user.id]
    );
    res.json({ ...result.rows[0], commits: [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/commits', authenticateToken, async (req, res) => {
  try {
    const { repo_id, message } = req.body;
    const result = await db.query(
      'INSERT INTO commits (repo_id, message) VALUES ($1, $2) RETURNING *',
      [repo_id, message]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/commits/:commitId/files', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const { commitId } = req.params;
    const { repo_id } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const filename = req.file.originalname;
    const filepath = req.file.path;

    await db.query('BEGIN');

    const fileResult = await db.query(
      'INSERT INTO files (repo_id, filename, filepath) VALUES ($1, $2, $3) RETURNING id',
      [repo_id, filename, filepath]
    );
    
    const fileId = fileResult.rows[0].id;

    await db.query(
      'INSERT INTO commit_files (commit_id, file_id, snapshot_path) VALUES ($1, $2, $3)',
      [commitId, fileId, filepath]
    );

    await db.query('COMMIT');

    res.json({ message: 'File snapshotted successfully', filepath });
  } catch (err) {
    await db.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/files/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query('SELECT filename, filepath FROM files WHERE id = $1', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'File not found' });
    }

    const file = result.rows[0];
    const absolutePath = path.join(__dirname, file.filepath);

    // If the URL says ?action=download, force a save. Otherwise, display it.
    if (req.query.action === 'download') {
      res.download(absolutePath, file.filename);
    } else {
      res.sendFile(absolutePath);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/compare/:commitA/:commitB', authenticateToken, async (req, res) => {
  try {
    const { commitA, commitB } = req.params;

    const query = `
      SELECT f.filename, cf.snapshot_path 
      FROM files f 
      JOIN commit_files cf ON f.id = cf.file_id 
      WHERE cf.commit_id = $1
    `;

    const [resultA, resultB] = await Promise.all([
      db.query(query, [commitA]),
      db.query(query, [commitB])
    ]);

    const filesA = resultA.rows;
    const filesB = resultB.rows;
    
    const mapA = {};
    filesA.forEach(f => mapA[f.filename] = f.snapshot_path);
    
    const mapB = {};
    filesB.forEach(f => mapB[f.filename] = f.snapshot_path);

    const added = [];
    const removed = [];
    const modified = [];
    const unchanged = [];

    const binaryExts = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'pdf'];

    for (const filename of Object.keys(mapB)) {
      if (!mapA[filename]) {
        added.push(filename);
      } else if (mapA[filename] === mapB[filename]) {
        unchanged.push(filename);
      } else {
        const extension = filename.split('.').pop().toLowerCase();
        if (binaryExts.includes(extension)) {
          modified.push({ filename, diff: ["File changed"] });
        } else {
          try {
            const textA = await fs.promises.readFile(mapA[filename], 'utf8');
            const textB = await fs.promises.readFile(mapB[filename], 'utf8');
            const diffResult = diff.diffLines(textA, textB);
            
            const formattedDiff = [];
            diffResult.forEach(part => {
              if (part.added || part.removed) {
                const prefix = part.added ? '+ ' : '- ';
                part.value.split('\n').forEach(line => {
                  if (line) formattedDiff.push(prefix + line);
                });
              }
            });

            modified.push({ filename, diff: formattedDiff });
          } catch(e) {
            modified.push({ filename, diff: ["Error reading file differences"] });
          }
        }
      }
    }

    for (const filename of Object.keys(mapA)) {
      if (!mapB[filename]) {
        removed.push(filename);
      }
    }

    res.json({ added, removed, modified, unchanged });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


app.delete('/api/repos/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    await db.query('DELETE FROM repositories WHERE id = $1 AND owner_id = $2', [id, req.user.id]);
    res.json({ message: 'Repository deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});