import { sign, verify } from 'hono/jwt';

const PBKDF2_ITERATIONS = 100_000;

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/** Hash a password with PBKDF2-SHA256 using Web Crypto. */
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(new Uint8Array(derived))}`;
}

/** Verify a plaintext password against a stored PBKDF2 hash. */
export async function verifyPassword(password, storedHash) {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  const salt = fromHex(parts[2]);
  const expected = fromHex(parts[3]);

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMaterial,
    expected.length * 8
  );
  return constantTimeEqual(new Uint8Array(derived), expected);
}

/** Compute SHA-256 hex digest for uploaded file bytes. */
export async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return toHex(new Uint8Array(digest));
}

export function getJwtSecret(env) {
  return env.JWT_SECRET || 'dev_fallback_secret_change_in_prod';
}

/** Issue a 24-hour HS256 JWT token for an authenticated user. */
export async function createToken(user, env) {
  const now = Math.floor(Date.now() / 1000);
  return sign(
    {
      id: user.id,
      username: user.username,
      exp: now + 60 * 60 * 24,
    },
    getJwtSecret(env),
    'HS256'
  );
}

/** Hono middleware that enforces a valid Bearer JWT and sets `user` on context. */
export async function requireAuth(c, next) {
  const authHeader = c.req.header('Authorization');
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return c.json({ error: 'Access denied' }, 401);
  }

  try {
    const payload = await verify(token, getJwtSecret(c.env), 'HS256');
    c.set('user', payload);
    await next();
  } catch {
    return c.json({ error: 'Invalid token' }, 403);
  }
}
