require('dotenv').config();

const crypto = require('node:crypto');
const dns = require('node:dns').promises;
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const sharp = require('sharp');
const { pool, initDb, hashPassword, verifyPassword } = require('./db');
const { addClient, broadcast } = require('./sse');

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 5000;

// Production: require JWT_SECRET; development: safe fallback only
if (process.env.NODE_ENV === 'production') {
  if (!process.env.JWT_SECRET) {
    console.error('FATAL: JWT_SECRET must be set in production environment');
    process.exit(1);
  }
}
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';
const ALLOWED_ORIGINS = CLIENT_URL.split(',').map((s) => s.trim()).filter(Boolean);

app.use(
  cors({
    origin: ALLOWED_ORIGINS.length <= 1 ? ALLOWED_ORIGINS[0] || CLIENT_URL : ALLOWED_ORIGINS,
    credentials: true,
  })
);

app.use(express.json({ limit: '20mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later.' },
});

const UPLOAD_DIR = path.join(__dirname, 'uploads');
const MIME_TO_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

function saveBase64Image(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    const err = new Error('Only PNG, JPEG, or WEBP base64 images are allowed');
    err.statusCode = 400;
    throw err;
  }
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length > 4 * 1024 * 1024) {
    const err = new Error('Image exceeds 4MB limit');
    err.statusCode = 400;
    throw err;
  }
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const ext = MIME_TO_EXT[match[1]];
  const filename = `maint-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buf);
  return `/api/uploads/${filename}`;
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signToken(payload) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: now,
      exp: now + 60 * 60 * 24 * 7,
    })
  );
  const data = `${header}.${body}`;
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const data = `${header}.${body}`;
  const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(body));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (
    payload.scope === 'explore' &&
    !req.path.startsWith('/api/properties') &&
    req.path !== '/api/auth/me' &&
    req.path !== '/api/auth/password'
  ) {
    return res.status(403).json({ error: 'Explore portal accounts cannot access SaaS workspace APIs' });
  }
  req.user = payload;
  next();
}

function requireOwner(req, res, next) {
  if (req.user?.role !== 'owner') {
    return res.status(403).json({ error: 'Owner role required' });
  }
  next();
}

function rejectSuperAdmin(req, res, next) {
  if (req.user?.role === 'super_admin') {
    return res.status(403).json({ error: 'Super Admin is restricted to Owner Management only' });
  }
  next();
}

function requireSuperAdmin(req, res, next) {
  if (req.user?.role !== 'super_admin') {
    return res.status(403).json({ error: 'Super Admin role required' });
  }
  next();
}

function sanitizeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    portal: row.portal || 'saas',
    created_at: row.created_at,
  };
}

async function createNotification(
  userId,
  { title, type = 'info', priority = 'normal', message, linked_type = null, linked_id = null }
) {
  if (!userId) return null;
  const res = await pool.query(
    `INSERT INTO notifications (user_id, title, type, priority, message, linked_type, linked_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, user_id, title, type, priority, message, linked_type, linked_id, is_read, created_at`,
    [userId, title, type, priority, message, linked_type, linked_id]
  );
  const notification = res.rows[0];
  broadcast('notification:created', notification);
  return notification;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

async function convertImageToWebp(dataUrl, originalName = 'property-image') {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    const err = new Error('Invalid image format. Please upload image files.');
    err.statusCode = 400;
    throw err;
  }
  const inputBuffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (inputBuffer.length > 8 * 1024 * 1024) {
    const err = new Error('Each image must be 8MB or smaller');
    err.statusCode = 400;
    throw err;
  }
  const webpBuffer = await sharp(inputBuffer)
    .rotate()
    .webp({ quality: 82 })
    .toBuffer();
  const baseName = path.basename(String(originalName || 'property-image')).replace(/\.[^.]+$/, '') || 'property-image';
  return {
    filename: `${baseName}.webp`,
    mime_type: 'image/webp',
    data: webpBuffer,
  };
}

app.get('/api/public/properties', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.id, p.name, p.address, p.owner_id,
              u.name AS owner_name, u.email AS owner_email, p.owner_phone,
              p.listing_type, p.monthly_rent_cents, p.sale_price_cents,
              p.bedrooms, p.bathrooms, p.area_sqft, p.image_url, p.description,
              COALESCE(
                (
                  SELECT json_agg(
                    json_build_object(
                      'id', pi.id,
                      'filename', pi.filename,
                      'mime_type', pi.mime_type,
                      'url', '/api/property-images/' || pi.id
                    )
                    ORDER BY pi.sort_order ASC, pi.id ASC
                  )
                  FROM property_images pi
                  WHERE pi.property_id = p.id
                ),
                '[]'::json
              ) AS images
       FROM properties p
       LEFT JOIN users u ON u.id = p.owner_id
       ORDER BY p.id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get public properties error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/property-images/:imageId', async (req, res) => {
  try {
    const imageId = Number(req.params.imageId);
    if (!Number.isFinite(imageId)) {
      return res.status(400).json({ error: 'Invalid image id' });
    }
    const result = await pool.query(
      `SELECT mime_type, data FROM property_images WHERE id = $1 LIMIT 1`,
      [imageId]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Image not found' });
    }
    const row = result.rows[0];
    res.setHeader('Content-Type', row.mime_type || 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(row.data);
  } catch (err) {
    console.error('Get property image error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/uploads/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename);
  const ext = path.extname(safeName).toLowerCase();
  if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    return res.status(400).json({ error: 'Invalid file type' });
  }
  const fullPath = path.join(UPLOAD_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'File not found' });
  }
  return res.sendFile(fullPath);
});

app.get('/api/events', (req, res) => {
  addClient(req, res, verifyToken);
});

const POPULAR_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
  'zoho.com',
  'aol.com',
]);

const DISPOSABLE_OR_FAKE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
  'trashmail.com',
  'fakeinbox.com',
  'throwawaymail.com',
  'sharklasers.com',
  'getnada.com',
  'dispostable.com',
  'maildrop.cc',
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'fake.com',
  'invalid.com',
  'asdf.com',
  'demo.com',
]);

async function validateRealEmail(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address' };
  }
  const domain = email.split('@')[1];
  if (POPULAR_EMAIL_DOMAINS.has(domain)) {
    return { ok: true, email };
  }
  if (DISPOSABLE_OR_FAKE_DOMAINS.has(domain)) {
    return { ok: false, error: 'Only popular or verified business email domains are allowed' };
  }
  try {
    const mx = await Promise.race([
      dns.resolveMx(domain),
      new Promise((_, reject) => setTimeout(() => reject(new Error('DNS timeout')), 2500)),
    ]);
    if (!Array.isArray(mx) || mx.length === 0) {
      return { ok: false, error: 'Business email domain must have valid mail (MX) records' };
    }
  } catch {
    return { ok: false, error: 'Only popular or verified business email domains are allowed' };
  }
  return { ok: true, email };
}

app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email, and password are required' });
    }

    const check = await validateRealEmail(email);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }

    const role = 'tenant';
    const normalizedEmail = check.email;
    const passwordHash = hashPassword(String(password));

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, portal)
       VALUES ($1, $2, $3, $4, 'saas')
       RETURNING id, name, email, role, portal, created_at`,
      [String(name).trim(), normalizedEmail, passwordHash, role]
    );

    const user = sanitizeUser(result.rows[0]);
    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      scope: 'saas',
    });
    res.status(201).json({ token, user });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    console.error('Register error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

async function handleExploreRegister(req, res, forcedRole = null) {
  try {
    const { name, email, password, role: bodyRole } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email, and password are required' });
    }
    const check = await validateRealEmail(email);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }
    const role = forcedRole || (bodyRole === 'owner' ? 'owner' : 'tenant');
    const normalizedEmail = check.email;
    const passwordHash = hashPassword(String(password));
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, portal)
       VALUES ($1, $2, $3, $4, 'explore')
       RETURNING id, name, email, role, portal, created_at`,
      [String(name).trim(), normalizedEmail, passwordHash, role]
    );
    const user = sanitizeUser(result.rows[0]);
    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      scope: 'explore',
    });
    return res.status(201).json({ token, user });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    console.error('Explore register error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

app.post('/api/public/register', authLimiter, (req, res) => handleExploreRegister(req, res));

app.post('/api/public/register-owner', authLimiter, (req, res) =>
  handleExploreRegister(req, res, 'owner')
);

app.post('/api/public/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const result = await pool.query(
      `SELECT id, name, email, password_hash, role, portal, created_at
       FROM users WHERE email = $1 LIMIT 1`,
      [normalizedEmail]
    );
    if (result.rowCount === 0 || !verifyPassword(String(password), result.rows[0].password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const row = result.rows[0];
    if (row.portal !== 'explore' && row.role !== 'super_admin') {
      return res.status(403).json({
        error: 'This is a PropFlow SaaS account. Please sign in at the Property SaaS login page (/).',
      });
    }
    const user = sanitizeUser(row);
    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      scope: 'explore',
    });
    return res.json({ token, user });
  } catch (err) {
    console.error('Explore login error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/public/google', authLimiter, async (req, res) => {
  try {
    const { credential, role: bodyRole } = req.body || {};
    if (!credential) {
      return res.status(400).json({ error: 'Google credential token is required' });
    }
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(String(credential))}`
    );
    if (!verifyRes.ok) {
      return res.status(401).json({ error: 'Invalid Google sign-in token' });
    }
    const info = await verifyRes.json();
    const expectedAud = process.env.GOOGLE_CLIENT_ID;
    if (expectedAud && info.aud !== expectedAud) {
      return res.status(401).json({ error: 'Google token audience mismatch' });
    }
    if (info.email_verified !== 'true' && info.email_verified !== true) {
      return res.status(401).json({ error: 'Google email is not verified' });
    }

    const email = String(info.email || '').trim().toLowerCase();
    const name = String(info.name || email.split('@')[0] || 'Google User').trim();
    const existing = await pool.query(
      `SELECT id, name, email, role, portal, created_at FROM users WHERE email = $1 LIMIT 1`,
      [email]
    );

    let row;
    if (existing.rowCount > 0) {
      row = existing.rows[0];
      if (row.portal !== 'explore' && row.role !== 'super_admin') {
        return res.status(403).json({
          error: 'This email belongs to a PropFlow SaaS account. Please sign in at /.',
        });
      }
    } else {
      const role = bodyRole === 'owner' ? 'owner' : 'tenant';
      const randomPassHash = hashPassword(crypto.randomBytes(24).toString('hex'));
      const inserted = await pool.query(
        `INSERT INTO users (name, email, password_hash, role, portal)
         VALUES ($1, $2, $3, $4, 'explore')
         RETURNING id, name, email, role, portal, created_at`,
        [name, email, randomPassHash, role]
      );
      row = inserted.rows[0];
    }

    const user = sanitizeUser(row);
    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      scope: 'explore',
    });
    return res.json({ token, user });
  } catch (err) {
    console.error('Google One Tap error:', err);
    return res.status(500).json({ error: 'Google authentication failed' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const result = await pool.query(
      `SELECT id, name, email, password_hash, role, portal, owner_id, created_at
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [normalizedEmail]
    );

    if (result.rowCount === 0 || !verifyPassword(String(password), result.rows[0].password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const row = result.rows[0];
    if (row.portal === 'explore') {
      return res.status(403).json({
        error: 'This account is registered for the Buy & Rent website (/explore). Please sign in there.',
      });
    }

    const user = sanitizeUser(row);
    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      owner_id: row.owner_id || null,
      scope: 'saas',
    });
    res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, created_at FROM users WHERE id = $1 LIMIT 1`,
      [req.user.id]
    );
    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'User not found' });
    }
    res.json({ user: sanitizeUser(result.rows[0]) });
  } catch (err) {
    console.error('Auth me error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.patch('/api/auth/password', authMiddleware, async (req, res) => {
  try {
    const { current_password, new_password } = req.body || {};
    if (!current_password || !new_password || String(new_password).length < 6) {
      return res.status(400).json({ error: 'current_password and new_password (min 6 chars) are required' });
    }
    const userRes = await pool.query(
      `SELECT id, password_hash FROM users WHERE id = $1 LIMIT 1`,
      [req.user.id]
    );
    if (userRes.rowCount === 0 || !verifyPassword(String(current_password), userRes.rows[0].password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    await pool.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [
      hashPassword(String(new_password)),
      req.user.id,
    ]);
    return res.json({ ok: true });
  } catch (err) {
    console.error('Change password error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/admin/owners', authMiddleware, requireSuperAdmin, async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.created_at,
              COUNT(DISTINCT p.id)::int AS property_count,
              COUNT(DISTINCT un.id)::int AS unit_count
       FROM users u
       LEFT JOIN properties p ON p.owner_id = u.id
       LEFT JOIN units un ON un.property_id = p.id
       WHERE u.role = 'owner'
       GROUP BY u.id
       ORDER BY u.id ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get owners error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/admin/owners', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { name, email, password = 'password123' } = req.body || {};
    if (!name || !String(name).trim() || !email || !String(email).trim()) {
      return res.status(400).json({ error: 'name and email are required' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const passwordHash = hashPassword(String(password || 'password123'));
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'owner')
       RETURNING id, name, email, role, created_at`,
      [String(name).trim(), normalizedEmail, passwordHash]
    );
    res.status(201).json({ ...result.rows[0], property_count: 0, unit_count: 0 });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    console.error('Create owner error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/admin/owners/:id', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const ownerId = Number(req.params.id);
    const result = await pool.query(
      `DELETE FROM users WHERE id = $1 AND role = 'owner' RETURNING id`,
      [ownerId]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Owner not found' });
    }
    res.json({ ok: true, id: ownerId });
  } catch (err) {
    console.error('Delete owner error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/properties', authMiddleware, rejectSuperAdmin, async (req, res) => {
  try {
    const ownerScoped = req.user.role === 'owner';
    const result = await pool.query(
      `SELECT p.id, p.name, p.address, p.owner_id,
              u.name AS owner_name, u.email AS owner_email, p.owner_phone,
              p.listing_type, p.monthly_rent_cents, p.sale_price_cents,
              p.bedrooms, p.bathrooms, p.area_sqft, p.image_url, p.description,
              COALESCE(
                (
                  SELECT json_agg(
                    json_build_object(
                      'id', pi.id,
                      'filename', pi.filename,
                      'mime_type', pi.mime_type,
                      'url', '/api/property-images/' || pi.id
                    )
                    ORDER BY pi.sort_order ASC, pi.id ASC
                  )
                  FROM property_images pi
                  WHERE pi.property_id = p.id
                ),
                '[]'::json
              ) AS images
       FROM properties p
       LEFT JOIN users u ON u.id = p.owner_id
       ${ownerScoped ? 'WHERE p.owner_id = $1' : ''}
       ORDER BY p.id DESC`,
      ownerScoped ? [req.user.id] : []
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get properties error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/properties', authMiddleware, async (req, res) => {
  if (!['owner', 'super_admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only property owners or super admin can list properties' });
  }
  const client = await pool.connect();
  try {
    const {
      name,
      address,
      listing_type = 'Rent',
      monthly_rent_cents = 150000,
      sale_price_cents = null,
      bedrooms = 2,
      bathrooms = 2,
      area_sqft = 1150,
      description = '',
      owner_phone = '',
      owner_id,
      images = [],
    } = req.body || {};

    if (!name || !String(name).trim() || !address || !String(address).trim()) {
      return res.status(400).json({ error: 'name and address are required' });
    }
    if (!['Rent', 'Buy', 'Rent & Buy'].includes(listing_type)) {
      return res.status(400).json({ error: 'listing_type must be Rent, Buy, or Rent & Buy' });
    }

    const imageList = Array.isArray(images) ? images.slice(0, 8) : [];
    const convertedImages = [];
    for (let i = 0; i < imageList.length; i++) {
      const item = imageList[i];
      const dataUrl = typeof item === 'string' ? item : item?.dataUrl;
      const origName = typeof item === 'string' ? `photo-${i + 1}` : item?.name || `photo-${i + 1}`;
      const webp = await convertImageToWebp(dataUrl, origName);
      if (webp) convertedImages.push(webp);
    }

    const targetOwnerId =
      req.user.role === 'super_admin' && owner_id ? Number(owner_id) : req.user.id;

    await client.query('BEGIN');
    const propRes = await client.query(
      `INSERT INTO properties (
         name, address, owner_id, listing_type, monthly_rent_cents, sale_price_cents,
         bedrooms, bathrooms, area_sqft, image_url, description, owner_phone
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        String(name).trim(),
        String(address).trim(),
        targetOwnerId,
        listing_type,
        Number(monthly_rent_cents) || 0,
        sale_price_cents !== null && sale_price_cents !== '' ? Number(sale_price_cents) : null,
        Number(bedrooms) || 1,
        Number(bathrooms) || 1,
        Number(area_sqft) || 500,
        '/properties/sunset.svg',
        String(description || '').trim(),
        String(owner_phone || '').trim() || null,
      ]
    );
    const createdProp = propRes.rows[0];

    const savedImages = [];
    for (let i = 0; i < convertedImages.length; i++) {
      const img = convertedImages[i];
      const imgRes = await client.query(
        `INSERT INTO property_images (property_id, filename, mime_type, data, sort_order)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, filename, mime_type`,
        [createdProp.id, img.filename, img.mime_type, img.data, i]
      );
      const row = imgRes.rows[0];
      savedImages.push({
        id: row.id,
        filename: row.filename,
        mime_type: row.mime_type,
        url: `/api/property-images/${row.id}`,
      });
    }

    if (savedImages.length > 0) {
      await client.query(`UPDATE properties SET image_url = $1 WHERE id = $2`, [
        savedImages[0].url,
        createdProp.id,
      ]);
      createdProp.image_url = savedImages[0].url;
    }

    await client.query('COMMIT');
    const ownerRow = await pool.query(`SELECT name, email FROM users WHERE id = $1 LIMIT 1`, [
      targetOwnerId,
    ]);
    return res.status(201).json({
      ...createdProp,
      owner_name: ownerRow.rows[0]?.name || req.user.name,
      owner_email: ownerRow.rows[0]?.email || req.user.email,
      images: savedImages,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('Create property error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

app.patch('/api/properties/:id', authMiddleware, async (req, res) => {
  if (!['owner', 'super_admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only property owners or super admin can update listings' });
  }
  const propertyId = Number(req.params.id);
  if (!Number.isFinite(propertyId)) {
    return res.status(400).json({ error: 'Invalid property id' });
  }
  const client = await pool.connect();
  try {
    const existingRes = await client.query(
      `SELECT * FROM properties WHERE id = $1 LIMIT 1`,
      [propertyId]
    );
    if (existingRes.rowCount === 0) {
      return res.status(404).json({ error: 'Property not found' });
    }
    const existing = existingRes.rows[0];
    if (req.user.role === 'owner' && Number(existing.owner_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only update your own properties' });
    }

    const {
      name = existing.name,
      address = existing.address,
      listing_type = existing.listing_type,
      monthly_rent_cents = existing.monthly_rent_cents,
      sale_price_cents = existing.sale_price_cents,
      bedrooms = existing.bedrooms,
      bathrooms = existing.bathrooms,
      area_sqft = existing.area_sqft,
      description = existing.description,
      owner_phone = existing.owner_phone,
      images = [],
      remove_image_ids = [],
    } = req.body || {};

    if (!String(name).trim() || !String(address).trim()) {
      return res.status(400).json({ error: 'name and address are required' });
    }
    if (!['Rent', 'Buy', 'Rent & Buy'].includes(listing_type)) {
      return res.status(400).json({ error: 'listing_type must be Rent, Buy, or Rent & Buy' });
    }

    const imageList = Array.isArray(images) ? images.slice(0, 8) : [];
    const convertedImages = [];
    for (let i = 0; i < imageList.length; i++) {
      const item = imageList[i];
      const dataUrl = typeof item === 'string' ? item : item?.dataUrl;
      const origName = typeof item === 'string' ? `photo-${i + 1}` : item?.name || `photo-${i + 1}`;
      const webp = await convertImageToWebp(dataUrl, origName);
      if (webp) convertedImages.push(webp);
    }

    await client.query('BEGIN');

    if (Array.isArray(remove_image_ids) && remove_image_ids.length > 0) {
      await client.query(
        `DELETE FROM property_images WHERE property_id = $1 AND id = ANY($2::int[])`,
        [propertyId, remove_image_ids.map(Number).filter(Number.isFinite)]
      );
    }

    for (let i = 0; i < convertedImages.length; i++) {
      const img = convertedImages[i];
      await client.query(
        `INSERT INTO property_images (property_id, filename, mime_type, data, sort_order)
         VALUES ($1, $2, $3, $4, $5)`,
        [propertyId, img.filename, img.mime_type, img.data, 100 + i]
      );
    }

    const imgsRes = await client.query(
      `SELECT id, filename, mime_type, ('/api/property-images/' || id) AS url
       FROM property_images WHERE property_id = $1 ORDER BY sort_order ASC, id ASC`,
      [propertyId]
    );
    const nextCoverUrl =
      imgsRes.rows.length > 0 ? imgsRes.rows[0].url : '/properties/sunset.svg';

    const updRes = await client.query(
      `UPDATE properties
       SET name = $1,
           address = $2,
           listing_type = $3,
           monthly_rent_cents = $4,
           sale_price_cents = $5,
           bedrooms = $6,
           bathrooms = $7,
           area_sqft = $8,
           description = $9,
           owner_phone = $10,
           image_url = $11
       WHERE id = $12
       RETURNING *`,
      [
        String(name).trim(),
        String(address).trim(),
        listing_type,
        Number(monthly_rent_cents) || 0,
        sale_price_cents !== null && sale_price_cents !== '' ? Number(sale_price_cents) : null,
        Number(bedrooms) || 1,
        Number(bathrooms) || 1,
        Number(area_sqft) || 500,
        String(description || '').trim(),
        String(owner_phone || '').trim() || null,
        nextCoverUrl,
        propertyId,
      ]
    );

    await client.query('COMMIT');
    return res.json({ ...updRes.rows[0], images: imgsRes.rows });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('Update property error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

app.delete('/api/properties/:id', authMiddleware, async (req, res) => {
  if (!['owner', 'super_admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only property owners or super admin can remove listings' });
  }
  try {
    const propertyId = Number(req.params.id);
    const result =
      req.user.role === 'super_admin'
        ? await pool.query(`DELETE FROM properties WHERE id = $1 RETURNING id`, [propertyId])
        : await pool.query(
            `DELETE FROM properties WHERE id = $1 AND owner_id = $2 RETURNING id`,
            [propertyId, req.user.id]
          );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Property not found or not owned by you' });
    }
    return res.json({ ok: true, id: propertyId });
  } catch (err) {
    console.error('Delete property error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/properties/inquiries', authMiddleware, async (req, res) => {
  try {
    const isSuper = req.user.role === 'super_admin';
    const isOwner = req.user.role === 'owner';
    const whereClause = isSuper
      ? ''
      : isOwner
      ? 'WHERE p.owner_id = $1'
      : 'WHERE pi.user_id = $1';
    const result = await pool.query(
      `SELECT pi.id, pi.property_id, p.name AS property_name, pi.user_id, u.name AS requester_name,
              pi.inquiry_type, pi.message, pi.status, pi.created_at
       FROM property_inquiries pi
       JOIN properties p ON p.id = pi.property_id
       JOIN users u ON u.id = pi.user_id
       ${whereClause}
       ORDER BY pi.created_at DESC, pi.id DESC`,
      isSuper ? [] : [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get property inquiries error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/properties/:id/inquire', authMiddleware, rejectSuperAdmin, async (req, res) => {
  try {
    const propertyId = Number(req.params.id);
    const { inquiry_type, message } = req.body || {};
    if (!['Rent', 'Buy'].includes(inquiry_type) || !message || !String(message).trim()) {
      return res.status(400).json({ error: 'inquiry_type (Rent|Buy) and message are required' });
    }

    const propRes = await pool.query(
      `SELECT id, name, owner_id FROM properties WHERE id = $1 LIMIT 1`,
      [propertyId]
    );
    if (propRes.rowCount === 0) {
      return res.status(404).json({ error: 'Property not found' });
    }

    const insertRes = await pool.query(
      `INSERT INTO property_inquiries (property_id, user_id, inquiry_type, message)
       VALUES ($1, $2, $3, $4)
       RETURNING id, property_id, user_id, inquiry_type, message, status, created_at`,
      [propertyId, req.user.id, inquiry_type, String(message).trim()]
    );

    const prop = propRes.rows[0];
    if (prop.owner_id) {
      await createNotification(prop.owner_id, {
        title: `New ${inquiry_type} Inquiry`,
        type: 'inquiry',
        priority: 'high',
        message: `${req.user.name} inquired to ${inquiry_type.toLowerCase()} ${prop.name}`,
        linked_type: 'property',
        linked_id: prop.id,
      });
    }

    res.status(201).json({
      ...insertRes.rows[0],
      property_name: prop.name,
      requester_name: req.user.name,
    });
  } catch (err) {
    console.error('Create property inquiry error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function getOwnerScopeId(user) {
  if (!user) return null;
  if (user.role === 'owner') return Number(user.id);
  if (user.owner_id) return Number(user.owner_id);
  return null;
}

app.get('/api/units', authMiddleware, rejectSuperAdmin, async (req, res) => {
  try {
    const scopeId = getOwnerScopeId(req.user);
    const result = await pool.query(
      `SELECT u.id, u.property_id, p.name AS property_name, u.unit_number, u.floor, u.created_at,
              t.user_id AS tenant_id, usr.name AS tenant_name, t.start_date, t.is_active
       FROM units u
       JOIN properties p ON p.id = u.property_id
       LEFT JOIN tenancies t ON t.unit_id = u.id AND t.is_active = TRUE
       LEFT JOIN users usr ON usr.id = t.user_id
       ${scopeId ? 'WHERE p.owner_id = $1' : ''}
       ORDER BY u.id ASC`,
      scopeId ? [scopeId] : []
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get units error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/staff', authMiddleware, rejectSuperAdmin, async (req, res) => {
  try {
    const isSuper = req.user.role === 'super_admin';
    const isOwner = req.user.role === 'owner';
    const query = isSuper
      ? `SELECT id, name, email, role, owner_id, upi_id, bank_account FROM users WHERE role = 'staff' ORDER BY id ASC`
      : isOwner
      ? `SELECT id, name, email, role, owner_id, upi_id, bank_account FROM users WHERE role = 'staff' AND owner_id = $1 ORDER BY id ASC`
      : `SELECT id, name, email, role, owner_id, upi_id, bank_account FROM users WHERE role = 'staff' AND owner_id = (SELECT owner_id FROM users WHERE id = $1) ORDER BY id ASC`;
    const result = await pool.query(query, isSuper ? [] : [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    console.error('Get staff error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/staff', authMiddleware, requireOwner, async (req, res) => {
  try {
    const { name, email, password = 'password123', owner_id, upi_id, bank_account } = req.body || {};
    if (!name || !String(name).trim() || !email || !String(email).trim()) {
      return res.status(400).json({ error: 'name and email are required' });
    }
    const resolvedOwnerId = req.user.role === 'owner' ? req.user.id : (owner_id ? Number(owner_id) : null);
    const normalizedEmail = String(email).trim().toLowerCase();
    const passwordHash = hashPassword(String(password || 'password123'));
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, owner_id, upi_id, bank_account)
       VALUES ($1, $2, $3, 'staff', $4, $5, $6)
       RETURNING id, name, email, role, owner_id, upi_id, bank_account, created_at`,
      [
        String(name).trim(),
        normalizedEmail,
        passwordHash,
        resolvedOwnerId,
        upi_id ? String(upi_id).trim() : null,
        bank_account ? String(bank_account).trim() : null,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    console.error('Create staff error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/staff/:id', authMiddleware, requireOwner, async (req, res) => {
  try {
    const staffId = Number(req.params.id);
    const isOwner = req.user.role === 'owner';
    const result = await pool.query(
      `DELETE FROM users WHERE id = $1 AND role = 'staff' ${isOwner ? 'AND owner_id = $2' : ''} RETURNING id`,
      isOwner ? [staffId, req.user.id] : [staffId]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Staff member not found' });
    }
    res.json({ ok: true, id: staffId });
  } catch (err) {
    console.error('Delete staff error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/tenants', authMiddleware, requireOwner, async (req, res) => {
  try {
    const isOwner = req.user.role === 'owner';
    const result = await pool.query(
      `SELECT id, name, email, owner_id FROM users WHERE role = 'tenant' ${isOwner ? 'AND owner_id = $1' : ''} ORDER BY id ASC`,
      isOwner ? [req.user.id] : []
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get tenants error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/tenants', authMiddleware, requireOwner, async (req, res) => {
  try {
    const { name, email, password = 'password123', owner_id } = req.body || {};
    if (!name || !String(name).trim() || !email || !String(email).trim()) {
      return res.status(400).json({ error: 'name and email are required' });
    }
    const resolvedOwnerId = req.user.role === 'owner' ? req.user.id : (owner_id ? Number(owner_id) : null);
    const normalizedEmail = String(email).trim().toLowerCase();
    const passwordHash = hashPassword(String(password || 'password123'));
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, owner_id)
       VALUES ($1, $2, $3, 'tenant', $4)
       RETURNING id, name, email, role, owner_id, created_at`,
      [String(name).trim(), normalizedEmail, passwordHash, resolvedOwnerId]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    console.error('Create tenant error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/tenants/:id', authMiddleware, requireOwner, async (req, res) => {
  try {
    const tenantId = Number(req.params.id);
    const isOwner = req.user.role === 'owner';
    const result = await pool.query(
      `DELETE FROM users WHERE id = $1 AND role = 'tenant' ${isOwner ? 'AND owner_id = $2' : ''} RETURNING id`,
      isOwner ? [tenantId, req.user.id] : [tenantId]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Tenant not found' });
    }
    res.json({ ok: true, id: tenantId });
  } catch (err) {
    console.error('Delete tenant error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/units', authMiddleware, requireOwner, async (req, res) => {
  try {
    const { property_id, unit_number, floor = 1 } = req.body || {};
    if (!unit_number || !String(unit_number).trim()) {
      return res.status(400).json({ error: 'unit_number is required' });
    }

    let propId = property_id ? Number(property_id) : null;
    if (!propId) {
      const firstProp = await pool.query(
        `SELECT id FROM properties WHERE owner_id = $1 ORDER BY id ASC LIMIT 1`,
        [req.user.id]
      );
      if (firstProp.rowCount === 0) {
        return res.status(400).json({ error: 'No property found for your account' });
      }
      propId = firstProp.rows[0].id;
    } else {
      const ownProp = await pool.query(
        `SELECT id FROM properties WHERE id = $1 AND owner_id = $2 LIMIT 1`,
        [propId, req.user.id]
      );
      if (ownProp.rowCount === 0) {
        return res.status(403).json({ error: 'You can only add units to your own properties' });
      }
    }

    const result = await pool.query(
      `INSERT INTO units (property_id, unit_number, floor)
       VALUES ($1, $2, $3)
       RETURNING id, property_id, unit_number, floor, created_at`,
      [propId, String(unit_number).trim(), Number(floor) || 1]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Unit number already exists for this property' });
    }
    if (err.code === '23503') {
      return res.status(400).json({ error: 'Invalid property_id' });
    }
    console.error('Create unit error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/tenancies', authMiddleware, requireOwner, async (req, res) => {
  const { unit_id, user_id, start_date } = req.body || {};
  if (!unit_id || !user_id) {
    return res.status(400).json({ error: 'unit_id and user_id are required' });
  }

  const client = await pool.connect();
  try {
    const unitOwnRes = await client.query(
      `SELECT un.id FROM units un JOIN properties p ON p.id = un.property_id
       WHERE un.id = $1 AND p.owner_id = $2 LIMIT 1`,
      [Number(unit_id), req.user.id]
    );
    if (unitOwnRes.rowCount === 0) {
      return res.status(403).json({ error: 'You can only assign tenancies to your own units' });
    }
    await client.query('BEGIN');
    await client.query(
      `UPDATE tenancies
       SET is_active = FALSE, end_date = COALESCE(end_date, CURRENT_DATE)
       WHERE unit_id = $1 AND is_active = TRUE`,
      [Number(unit_id)]
    );

    const insertRes = await client.query(
      `INSERT INTO tenancies (unit_id, user_id, start_date, is_active)
       VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE), TRUE)
       RETURNING id, unit_id, user_id, TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date, end_date, is_active`,
      [Number(unit_id), Number(user_id), start_date || null]
    );

    await client.query('COMMIT');
    res.status(201).json(insertRes.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23503') {
      return res.status(400).json({ error: 'Invalid unit_id or user_id' });
    }
    console.error('Create tenancy error:', err);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

async function getMaintenanceById(requestId) {
  const result = await pool.query(
    `SELECT m.request_id, m.property_id, p.name AS property_name,
            m.unit_id, un.unit_number,
            m.tenant_id, u.name AS tenant_name,
            ma.staff_id AS assigned_staff_id, su.name AS assigned_staff_name,
            m.issue_description, m.attachment_url, m.status, m.created_date, m.resolution_date,
            m.satisfaction_rating, m.satisfaction_feedback
     FROM maintenance_requests m
     JOIN properties p ON p.id = m.property_id
     LEFT JOIN units un ON un.id = m.unit_id
     JOIN users u ON u.id = m.tenant_id
     LEFT JOIN maintenance_assignments ma ON ma.request_id = m.request_id
     LEFT JOIN users su ON su.id = ma.staff_id
     WHERE m.request_id = $1
     LIMIT 1`,
    [requestId]
  );
  return result.rows[0] || null;
}

app.get('/api/maintenance', authMiddleware, rejectSuperAdmin, async (req, res) => {
  try {
    const scopeId = getOwnerScopeId(req.user);
    const whereClause = scopeId
      ? 'WHERE p.owner_id = $1'
      : req.user.role === 'tenant'
      ? 'WHERE m.tenant_id = $1'
      : '';
    const params = scopeId ? [scopeId] : req.user.role === 'tenant' ? [req.user.id] : [];
    const result = await pool.query(
      `SELECT m.request_id, m.property_id, p.name AS property_name,
              m.unit_id, un.unit_number,
              m.tenant_id, u.name AS tenant_name,
              ma.staff_id AS assigned_staff_id, su.name AS assigned_staff_name,
              m.issue_description, m.attachment_url, m.status, m.created_date, m.resolution_date,
              m.satisfaction_rating, m.satisfaction_feedback
       FROM maintenance_requests m
       JOIN properties p ON p.id = m.property_id
       LEFT JOIN units un ON un.id = m.unit_id
       JOIN users u ON u.id = m.tenant_id
       LEFT JOIN maintenance_assignments ma ON ma.request_id = m.request_id
       LEFT JOIN users su ON su.id = ma.staff_id
       ${whereClause}
       ORDER BY m.created_date DESC, m.request_id DESC`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get maintenance error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/maintenance', authMiddleware, rejectSuperAdmin, async (req, res) => {
  try {
    const { property_id, unit_id, issue_description, image_data } = req.body || {};
    if (!issue_description || !String(issue_description).trim()) {
      return res.status(400).json({ error: 'issue_description is required' });
    }

    const attachmentUrl = image_data ? saveBase64Image(image_data) : null;

    let resolvedUnitId = unit_id ? Number(unit_id) : null;
    let propId = property_id ? Number(property_id) : null;

    if (!resolvedUnitId) {
      const tenancyRes = await pool.query(
        `SELECT t.unit_id, un.property_id
         FROM tenancies t
         JOIN units un ON un.id = t.unit_id
         WHERE t.user_id = $1 AND t.is_active = TRUE
         ORDER BY t.id ASC LIMIT 1`,
        [req.user.id]
      );
      resolvedUnitId = tenancyRes.rows[0]?.unit_id || null;
      if (!propId) propId = tenancyRes.rows[0]?.property_id || null;
    } else if (!propId) {
      const unitPropRes = await pool.query(
        `SELECT property_id FROM units WHERE id = $1 LIMIT 1`,
        [resolvedUnitId]
      );
      propId = unitPropRes.rows[0]?.property_id || null;
    }

    if (!propId) {
      const ownerScopeId = req.user.role === 'owner' ? req.user.id : req.user.owner_id;
      const scopedProp = ownerScopeId
        ? await pool.query(
            `SELECT id FROM properties WHERE owner_id = $1 ORDER BY id ASC LIMIT 1`,
            [ownerScopeId]
          )
        : await pool.query(`SELECT id FROM properties ORDER BY id ASC LIMIT 1`);
      if (scopedProp.rowCount === 0) {
        return res.status(400).json({ error: 'No property found' });
      }
      propId = scopedProp.rows[0].id;
    }

    const insertRes = await pool.query(
      `INSERT INTO maintenance_requests (property_id, unit_id, tenant_id, issue_description, attachment_url, status)
       VALUES ($1, $2, $3, $4, $5, 'Pending')
       RETURNING request_id`,
      [propId, resolvedUnitId, req.user.id, String(issue_description).trim(), attachmentUrl]
    );

    const created = await getMaintenanceById(insertRes.rows[0].request_id);
    broadcast('maintenance:created', created);

    const ownerRes = await pool.query(`SELECT owner_id FROM properties WHERE id = $1 LIMIT 1`, [
      propId,
    ]);
    const ownerId = ownerRes.rows[0]?.owner_id;
    if (ownerId && ownerId !== req.user.id) {
      await createNotification(ownerId, {
        title: 'New Maintenance Request',
        type: 'maintenance',
        priority: 'normal',
        message: `${created.unit_number || created.property_name}: ${created.issue_description}`,
        linked_type: 'maintenance',
        linked_id: created.request_id,
      });
    }

    res.status(201).json(created);
  } catch (err) {
    if (err.statusCode === 400) {
      return res.status(400).json({ error: err.message });
    }
    if (err.code === '23503') {
      return res.status(400).json({ error: 'Invalid property_id or unit_id' });
    }
    console.error('Create maintenance error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/maintenance/:id/assign', authMiddleware, async (req, res) => {
  try {
    if (!['owner', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only owners or staff can assign maintenance requests' });
    }

    const requestId = Number(req.params.id);
    const { staff_id } = req.body || {};
    if (!staff_id) {
      return res.status(400).json({ error: 'staff_id is required' });
    }

    const staffRes = await pool.query(
      `SELECT id, owner_id FROM users WHERE id = $1 AND role = 'staff' LIMIT 1`,
      [Number(staff_id)]
    );
    if (staffRes.rowCount === 0) {
      return res.status(400).json({ error: 'Valid staff_id is required' });
    }

    const reqRes = await pool.query(
      `SELECT m.request_id, p.owner_id
       FROM maintenance_requests m
       JOIN properties p ON p.id = m.property_id
       WHERE m.request_id = $1 LIMIT 1`,
      [requestId]
    );
    if (reqRes.rowCount === 0) {
      return res.status(404).json({ error: 'Maintenance request not found' });
    }
    if (req.user.role === 'owner' && Number(reqRes.rows[0].owner_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Not authorized for this maintenance request' });
    }
    if (
      reqRes.rows[0].owner_id &&
      staffRes.rows[0].owner_id &&
      Number(staffRes.rows[0].owner_id) !== Number(reqRes.rows[0].owner_id)
    ) {
      return res.status(403).json({ error: 'Staff member belongs to a different property owner' });
    }

    await pool.query(
      `INSERT INTO maintenance_assignments (request_id, staff_id)
       VALUES ($1, $2)
       ON CONFLICT (request_id) DO UPDATE
       SET staff_id = EXCLUDED.staff_id, assigned_at = NOW()`,
      [requestId, Number(staff_id)]
    );

    const updated = await getMaintenanceById(requestId);
    broadcast('maintenance:updated', updated);

    await createNotification(Number(staff_id), {
      title: 'Maintenance Assigned',
      type: 'maintenance',
      priority: 'normal',
      message: `Assigned #${updated.request_id} (${updated.unit_number || updated.property_name}): ${updated.issue_description}`,
      linked_type: 'maintenance',
      linked_id: updated.request_id,
    });

    res.json(updated);
  } catch (err) {
    console.error('Assign maintenance error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.patch('/api/maintenance/:id', authMiddleware, async (req, res) => {
  try {
    if (!['owner', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only owners or staff can update maintenance status' });
    }

    const requestId = Number(req.params.id);
    const { status } = req.body || {};
    if (!['Pending', 'In Progress', 'Completed'].includes(status)) {
      return res.status(400).json({ error: 'status must be Pending, In Progress, or Completed' });
    }

    if (req.user.role === 'owner') {
      const ownMaint = await pool.query(
        `SELECT m.request_id FROM maintenance_requests m
         JOIN properties p ON p.id = m.property_id
         WHERE m.request_id = $1 AND p.owner_id = $2 LIMIT 1`,
        [requestId, req.user.id]
      );
      if (ownMaint.rowCount === 0) {
        return res.status(403).json({ error: 'Not authorized to update this maintenance request' });
      }
    }

    const updateRes = await pool.query(
      `UPDATE maintenance_requests
       SET status = $1::text,
           resolution_date = CASE WHEN $1::text = 'Completed' THEN NOW() ELSE NULL END
       WHERE request_id = $2
       RETURNING request_id`,
      [status, requestId]
    );

    if (updateRes.rowCount === 0) {
      return res.status(404).json({ error: 'Maintenance request not found' });
    }

    const updated = await getMaintenanceById(requestId);
    broadcast('maintenance:updated', updated);

    if (updated.tenant_id !== req.user.id) {
      await createNotification(updated.tenant_id, {
        title: 'Maintenance Status Updated',
        type: 'maintenance',
        priority: 'normal',
        message: `Request #${updated.request_id} is now ${updated.status}`,
        linked_type: 'maintenance',
        linked_id: updated.request_id,
      });
    }

    res.json(updated);
  } catch (err) {
    console.error('Update maintenance error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/maintenance/:id/rating', authMiddleware, async (req, res) => {
  try {
    const requestId = Number(req.params.id);
    const parsedRating = Number(req.body?.rating);
    const feedback = req.body?.feedback ? String(req.body.feedback).trim() : null;
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      return res.status(400).json({ error: 'rating must be an integer between 1 and 5' });
    }

    const existing = await pool.query(
      `SELECT request_id, tenant_id, status FROM maintenance_requests WHERE request_id = $1 LIMIT 1`,
      [requestId]
    );
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Maintenance request not found' });
    }
    if (Number(existing.rows[0].tenant_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Only the reporting tenant can rate this request' });
    }
    if (existing.rows[0].status !== 'Completed') {
      return res.status(400).json({ error: 'You can only rate completed maintenance requests' });
    }

    await pool.query(
      `UPDATE maintenance_requests
       SET satisfaction_rating = $1, satisfaction_feedback = $2
       WHERE request_id = $3`,
      [parsedRating, feedback, requestId]
    );
    const updated = await getMaintenanceById(requestId);
    broadcast('maintenance:updated', updated);
    return res.json(updated);
  } catch (err) {
    console.error('Rate maintenance error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/amenities', authMiddleware, rejectSuperAdmin, async (req, res) => {
  try {
    const scopeId = getOwnerScopeId(req.user);
    const amenitiesRes = await pool.query(
      `SELECT a.id, a.property_id, p.name AS property_name, a.amenity_name, a.availability_status
       FROM amenities a
       JOIN properties p ON p.id = a.property_id
       ${scopeId ? 'WHERE p.owner_id = $1' : ''}
       ORDER BY a.id ASC`,
      scopeId ? [scopeId] : []
    );

    const bookingsRes = await pool.query(
      `SELECT b.id, b.amenity_id, b.property_id, b.user_id, u.name AS user_name,
              TO_CHAR(b.booking_date, 'YYYY-MM-DD') AS booking_date,
              TO_CHAR(b.check_in_time, 'HH24:MI') AS check_in_time,
              TO_CHAR(b.check_out_time, 'HH24:MI') AS check_out_time,
              b.status, b.created_at,
              cio.checked_in_at, cio.checked_out_at
       FROM amenity_bookings b
       JOIN properties p ON p.id = b.property_id
       JOIN users u ON u.id = b.user_id
       LEFT JOIN check_in_out cio ON cio.booking_id = b.id
       WHERE b.booking_date >= CURRENT_DATE AND b.status != 'Cancelled'
         ${scopeId ? 'AND p.owner_id = $1' : ''}
       ORDER BY b.booking_date ASC, b.check_in_time ASC, b.id ASC`,
      scopeId ? [scopeId] : []
    );

    const bookingsByAmenity = new Map();
    for (const b of bookingsRes.rows) {
      if (!bookingsByAmenity.has(b.amenity_id)) {
        bookingsByAmenity.set(b.amenity_id, []);
      }
      bookingsByAmenity.get(b.amenity_id).push(b);
    }

    const result = amenitiesRes.rows.map((a) => ({
      ...a,
      bookings: bookingsByAmenity.get(a.id) || [],
    }));

    res.json(result);
  } catch (err) {
    console.error('Get amenities error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/amenities', authMiddleware, requireOwner, async (req, res) => {
  try {
    const { property_id, amenity_name, availability_status = 'Available' } = req.body || {};
    if (!amenity_name || !String(amenity_name).trim()) {
      return res.status(400).json({ error: 'amenity_name is required' });
    }
    if (!['Available', 'Maintenance'].includes(availability_status)) {
      return res.status(400).json({ error: 'availability_status must be Available or Maintenance' });
    }

    let propId = property_id ? Number(property_id) : null;
    if (!propId) {
      const firstProp = await pool.query(
        `SELECT id FROM properties WHERE owner_id = $1 ORDER BY id ASC LIMIT 1`,
        [req.user.id]
      );
      if (firstProp.rowCount === 0) {
        return res.status(400).json({ error: 'No property found for your account' });
      }
      propId = firstProp.rows[0].id;
    } else {
      const ownProp = await pool.query(
        `SELECT id FROM properties WHERE id = $1 AND owner_id = $2 LIMIT 1`,
        [propId, req.user.id]
      );
      if (ownProp.rowCount === 0) {
        return res.status(403).json({ error: 'You can only add amenities to your own properties' });
      }
    }

    const result = await pool.query(
      `INSERT INTO amenities (property_id, amenity_name, availability_status)
       VALUES ($1, $2, $3)
       RETURNING id, property_id, amenity_name, availability_status`,
      [propId, String(amenity_name).trim(), availability_status]
    );

    broadcast('amenity:updated', result.rows[0]);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23503') {
      return res.status(400).json({ error: 'Invalid property_id' });
    }
    console.error('Create amenity error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.patch('/api/amenities/:id', authMiddleware, requireOwner, async (req, res) => {
  try {
    const amenityId = Number(req.params.id);
    const { availability_status } = req.body || {};
    if (!['Available', 'Maintenance'].includes(availability_status)) {
      return res.status(400).json({ error: 'availability_status must be Available or Maintenance' });
    }

    const result = await pool.query(
      `UPDATE amenities a
       SET availability_status = $1
       FROM properties p
       WHERE a.id = $2 AND p.id = a.property_id AND p.owner_id = $3
       RETURNING a.id, a.property_id, a.amenity_name, a.availability_status`,
      [availability_status, amenityId, req.user.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Amenity not found or not owned by you' });
    }

    broadcast('amenity:updated', result.rows[0]);
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update amenity error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/bookings', authMiddleware, rejectSuperAdmin, async (req, res) => {
  const { amenity_id, property_id, booking_date, check_in_time, check_out_time } = req.body || {};
  if (!amenity_id || !booking_date || !check_in_time || !check_out_time) {
    return res
      .status(400)
      .json({ error: 'amenity_id, booking_date, check_in_time, and check_out_time are required' });
  }
  if (String(check_in_time) >= String(check_out_time)) {
    return res.status(400).json({ error: 'check_out_time must be after check_in_time' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const amenityId = Number(amenity_id);
    await client.query('SELECT pg_advisory_xact_lock($1)', [amenityId]);

    const amenityRes = await client.query(
      `SELECT id, property_id, availability_status FROM amenities WHERE id = $1 FOR UPDATE`,
      [amenityId]
    );
    if (amenityRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Amenity not found' });
    }
    if (amenityRes.rows[0].availability_status !== 'Available') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Amenity is currently under maintenance' });
    }

    const resolvedPropertyId = property_id ? Number(property_id) : amenityRes.rows[0].property_id;

    const overlapRes = await client.query(
      `SELECT id
       FROM amenity_bookings
       WHERE amenity_id = $1
         AND booking_date = $2::date
         AND status != 'Cancelled'
         AND check_in_time < $4::time
         AND check_out_time > $3::time
       LIMIT 1`,
      [amenityId, booking_date, check_in_time, check_out_time]
    );

    if (overlapRes.rowCount > 0) {
      await client.query('ROLLBACK');
      return res
        .status(409)
        .json({ error: 'Time slot overlaps with an existing booking for this amenity' });
    }

    const insertRes = await client.query(
      `INSERT INTO amenity_bookings (amenity_id, property_id, user_id, booking_date, check_in_time, check_out_time, status)
       VALUES ($1, $2, $3, $4::date, $5::time, $6::time, 'Booked')
       RETURNING id, amenity_id, property_id, user_id,
                 TO_CHAR(booking_date, 'YYYY-MM-DD') AS booking_date,
                 TO_CHAR(check_in_time, 'HH24:MI') AS check_in_time,
                 TO_CHAR(check_out_time, 'HH24:MI') AS check_out_time,
                 status, created_at`,
      [amenityId, resolvedPropertyId, req.user.id, booking_date, check_in_time, check_out_time]
    );

    await client.query('COMMIT');

    const booking = {
      ...insertRes.rows[0],
      user_name: req.user.name,
    };
    broadcast('booking:created', booking);
    res.status(201).json(booking);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Create booking error:', err);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

async function updateBookingStatus(bookingId, nextStatus, allowedFrom, user) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query(
      `SELECT id, user_id, status FROM amenity_bookings WHERE id = $1 FOR UPDATE`,
      [bookingId]
    );
    if (existing.rowCount === 0) {
      await client.query('ROLLBACK');
      return { error: 404, message: 'Booking not found' };
    }
    const row = existing.rows[0];
    if (row.user_id !== user.id && !['owner', 'staff'].includes(user.role)) {
      await client.query('ROLLBACK');
      return { error: 403, message: 'Not authorized to modify this booking' };
    }
    if (!allowedFrom.includes(row.status)) {
      await client.query('ROLLBACK');
      return {
        error: 400,
        message: `Cannot transition booking from ${row.status} to ${nextStatus}`,
      };
    }

    await client.query(`UPDATE amenity_bookings SET status = $1 WHERE id = $2`, [
      nextStatus,
      bookingId,
    ]);

    if (nextStatus === 'Checked In') {
      await client.query(
        `INSERT INTO check_in_out (booking_id, checked_in_at)
         VALUES ($1, NOW())
         ON CONFLICT (booking_id) DO UPDATE
         SET checked_in_at = COALESCE(check_in_out.checked_in_at, NOW())`,
        [bookingId]
      );
    } else if (nextStatus === 'Checked Out') {
      await client.query(
        `INSERT INTO check_in_out (booking_id, checked_out_at)
         VALUES ($1, NOW())
         ON CONFLICT (booking_id) DO UPDATE
         SET checked_out_at = NOW()`,
        [bookingId]
      );
    }

    const updated = await client.query(
      `SELECT b.id, b.amenity_id, b.property_id, b.user_id, u.name AS user_name,
              TO_CHAR(b.booking_date, 'YYYY-MM-DD') AS booking_date,
              TO_CHAR(b.check_in_time, 'HH24:MI') AS check_in_time,
              TO_CHAR(b.check_out_time, 'HH24:MI') AS check_out_time,
              b.status, b.created_at,
              cio.checked_in_at, cio.checked_out_at
       FROM amenity_bookings b
       JOIN users u ON u.id = b.user_id
       LEFT JOIN check_in_out cio ON cio.booking_id = b.id
       WHERE b.id = $1
       LIMIT 1`,
      [bookingId]
    );

    await client.query('COMMIT');
    return { booking: updated.rows[0] };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

app.patch('/api/bookings/:id/checkin', authMiddleware, async (req, res) => {
  try {
    const result = await updateBookingStatus(
      Number(req.params.id),
      'Checked In',
      ['Booked'],
      req.user
    );
    if (result.error) {
      return res.status(result.error).json({ error: result.message });
    }
    broadcast('booking:updated', result.booking);
    res.json(result.booking);
  } catch (err) {
    console.error('Check-in error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.patch('/api/bookings/:id/checkout', authMiddleware, async (req, res) => {
  try {
    const result = await updateBookingStatus(
      Number(req.params.id),
      'Checked Out',
      ['Booked', 'Checked In'],
      req.user
    );
    if (result.error) {
      return res.status(result.error).json({ error: result.message });
    }
    broadcast('booking:updated', result.booking);
    res.json(result.booking);
  } catch (err) {
    console.error('Check-out error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.patch('/api/bookings/:id/cancel', authMiddleware, async (req, res) => {
  try {
    const result = await updateBookingStatus(
      Number(req.params.id),
      'Cancelled',
      ['Booked'],
      req.user
    );
    if (result.error) {
      return res.status(result.error).json({ error: result.message });
    }
    broadcast('booking:updated', result.booking);
    res.json(result.booking);
  } catch (err) {
    console.error('Cancel booking error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/dashboard', authMiddleware, rejectSuperAdmin, async (req, res) => {
  try {
    const scopeId = getOwnerScopeId(req.user);
    const ownerJoin = scopeId ? 'JOIN properties p ON p.id = m.property_id WHERE p.owner_id = $1' : '';
    const ownerAvgWhere = scopeId
      ? `JOIN properties p ON p.id = m.property_id WHERE p.owner_id = $1 AND m.status = 'Completed' AND m.resolution_date IS NOT NULL`
      : `WHERE m.status = 'Completed' AND m.resolution_date IS NOT NULL`;
    const ownerParams = scopeId ? [scopeId] : [];

    const maintRes = await pool.query(
      `SELECT m.status, COUNT(*)::int AS count
       FROM maintenance_requests m
       ${ownerJoin}
       GROUP BY m.status`,
      ownerParams
    );

    const avgRes = await pool.query(
      `SELECT ROUND(AVG(EXTRACT(EPOCH FROM (m.resolution_date - m.created_date)) / 3600)::numeric, 1)::float AS avg_hours
       FROM maintenance_requests m
       ${ownerAvgWhere}`,
      ownerParams
    );

    const counts = { Pending: 0, 'In Progress': 0, Completed: 0 };
    for (const row of maintRes.rows) {
      counts[row.status] = row.count;
    }
    const total = counts.Pending + counts['In Progress'] + counts.Completed;
    const completionRate = total > 0 ? Math.round((counts.Completed / total) * 100) : 0;
    const avgResolutionHours = avgRes.rows[0]?.avg_hours ?? null;

    const bookingsRes = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE b.status IN ('Booked', 'Checked In') AND b.booking_date >= CURRENT_DATE)::int AS active_bookings,
         COUNT(*) FILTER (WHERE b.status = 'Checked In' AND b.booking_date >= CURRENT_DATE)::int AS checked_in_bookings
       FROM amenity_bookings b
       ${scopeId ? 'JOIN properties p ON p.id = b.property_id WHERE p.owner_id = $1' : ''}`,
      ownerParams
    );

    res.json({
      maintenance: {
        pending: counts.Pending,
        inProgress: counts['In Progress'],
        completed: counts.Completed,
        total,
        completionRate,
        avgResolutionHours,
      },
      bookings: {
        active: bookingsRes.rows[0].active_bookings,
        checkedIn: bookingsRes.rows[0].checked_in_bookings,
      },
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/notifications', authMiddleware, rejectSuperAdmin, async (req, res) => {
  try {
    const [listRes, countRes] = await Promise.all([
      pool.query(
        `SELECT id, user_id, title, type, priority, message, linked_type, linked_id, is_read, created_at
         FROM notifications
         WHERE user_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 20`,
        [req.user.id]
      ),
      pool.query(
        `SELECT COUNT(*)::int AS unread_count
         FROM notifications
         WHERE user_id = $1 AND is_read = FALSE`,
        [req.user.id]
      ),
    ]);
    res.json({
      notifications: listRes.rows,
      unreadCount: countRes.rows[0].unread_count,
    });
  } catch (err) {
    console.error('Get notifications error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.patch('/api/notifications/:id/read', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, title, type, priority, message, linked_type, linked_id, is_read, created_at`,
      [Number(req.params.id), req.user.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Mark notification read error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/notifications/read-all', authMiddleware, async (req, res) => {
  try {
    await pool.query(
      `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
      [req.user.id]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error('Mark all notifications read error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

async function getInvoiceById(invoiceId) {
  const res = await pool.query(
    `SELECT ri.id, ri.tenancy_id, ri.unit_id, un.unit_number,
            ri.tenant_id, u.name AS tenant_name,
            ri.amount_cents, ri.currency,
            TO_CHAR(ri.due_date, 'YYYY-MM-DD') AS due_date,
            ri.status, ri.idempotency_key, ri.payment_method, ri.payment_ref, ri.paid_at, ri.created_at
     FROM rent_invoices ri
     JOIN units un ON un.id = ri.unit_id
     JOIN users u ON u.id = ri.tenant_id
     WHERE ri.id = $1
     LIMIT 1`,
    [invoiceId]
  );
  return res.rows[0] || null;
}

app.get('/api/payments/invoices', authMiddleware, rejectSuperAdmin, async (req, res) => {
  try {
    const isSuper = req.user.role === 'super_admin';
    const isOwner = req.user.role === 'owner';
    const whereClause = isSuper
      ? ''
      : isOwner
      ? 'WHERE p.owner_id = $1'
      : 'WHERE ri.tenant_id = $1';
    const result = await pool.query(
      `SELECT ri.id, ri.tenancy_id, ri.unit_id, un.unit_number,
              ri.tenant_id, u.name AS tenant_name,
              ri.amount_cents, ri.currency,
              TO_CHAR(ri.due_date, 'YYYY-MM-DD') AS due_date,
              ri.status, ri.idempotency_key, ri.payment_method, ri.payment_ref, ri.paid_at, ri.created_at
       FROM rent_invoices ri
       JOIN units un ON un.id = ri.unit_id
       JOIN properties p ON p.id = un.property_id
       JOIN users u ON u.id = ri.tenant_id
       ${whereClause}
       ORDER BY ri.created_at DESC, ri.id DESC`,
      isSuper ? [] : [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get invoices error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/payments/invoices', authMiddleware, requireOwner, async (req, res) => {
  try {
    const { unit_id, amount_cents, due_date } = req.body || {};
    const parsedAmount = Number(amount_cents);
    if (!unit_id || !Number.isInteger(parsedAmount) || parsedAmount <= 0 || !due_date) {
      return res
        .status(400)
        .json({ error: 'unit_id, positive integer amount_cents, and due_date are required' });
    }

    const tenancyRes = await pool.query(
      `SELECT t.id, t.user_id
       FROM tenancies t
       JOIN units un ON un.id = t.unit_id
       JOIN properties p ON p.id = un.property_id
       WHERE t.unit_id = $1 AND t.is_active = TRUE AND p.owner_id = $2
       ORDER BY t.id DESC LIMIT 1`,
      [Number(unit_id), req.user.id]
    );
    if (tenancyRes.rowCount === 0) {
      return res.status(403).json({ error: 'No active tenancy found for your unit' });
    }

    const tenancy = tenancyRes.rows[0];
    const insertRes = await pool.query(
      `INSERT INTO rent_invoices (tenancy_id, unit_id, tenant_id, amount_cents, currency, due_date, status)
       VALUES ($1, $2, $3, $4, 'USD', $5::date, 'Pending')
       RETURNING id`,
      [tenancy.id, Number(unit_id), tenancy.user_id, parsedAmount, due_date]
    );

    const invoice = await getInvoiceById(insertRes.rows[0].id);
    await createNotification(tenancy.user_id, {
      title: 'New Rent Invoice',
      type: 'payment',
      priority: 'high',
      message: `Rent invoice of $${(parsedAmount / 100).toFixed(2)} for ${invoice.unit_number} due ${invoice.due_date}`,
      linked_type: 'invoice',
      linked_id: invoice.id,
    });
    broadcast('payment:updated', invoice);
    res.status(201).json(invoice);
  } catch (err) {
    console.error('Create invoice error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/payments/invoices/:id/pay', authMiddleware, async (req, res) => {
  const invoiceId = Number(req.params.id);
  const rawKey = req.headers['idempotency-key'];
  const idempotencyKey = rawKey ? String(rawKey).trim() : null;
  const { payment_method = 'UPI', simulate_outcome = 'SUCCESS' } = req.body || {};

  if (!['UPI', 'CARD', 'NETBANKING'].includes(payment_method)) {
    return res.status(400).json({ error: 'payment_method must be UPI, CARD, or NETBANKING' });
  }
  if (simulate_outcome === 'FAILED') {
    return res.status(402).json({
      error: `${payment_method} payment declined by dummy gateway. Please retry.`,
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existingRes = await client.query(
      `SELECT ri.id, ri.tenant_id, ri.status, ri.idempotency_key, p.owner_id
       FROM rent_invoices ri
       JOIN units un ON un.id = ri.unit_id
       JOIN properties p ON p.id = un.property_id
       WHERE ri.id = $1 FOR UPDATE OF ri`,
      [invoiceId]
    );
    if (existingRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Invoice not found' });
    }

    const existing = existingRes.rows[0];
    const isInvoiceOwner = req.user.role === 'owner' && Number(existing.owner_id) === Number(req.user.id);
    if (existing.tenant_id !== req.user.id && !isInvoiceOwner) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Not authorized to pay this invoice' });
    }

    if (idempotencyKey && existing.idempotency_key === idempotencyKey) {
      await client.query('COMMIT');
      const alreadyPaid = await getInvoiceById(invoiceId);
      return res.json(alreadyPaid);
    }

    if (existing.status === 'Paid') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Invoice is already paid' });
    }

    const paymentRef = `SIM-${crypto.randomUUID().slice(0, 8)}`;
    await client.query(
      `UPDATE rent_invoices
       SET status = 'Paid',
           paid_at = NOW(),
           payment_method = $1,
           payment_ref = $2,
           idempotency_key = COALESCE($3, idempotency_key)
       WHERE id = $4`,
      [payment_method, paymentRef, idempotencyKey, invoiceId]
    );
    await client.query('COMMIT');

    const paidInvoice = await getInvoiceById(invoiceId);
    broadcast('payment:updated', paidInvoice);
    res.json(paidInvoice);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Pay invoice error:', err);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

app.get('/api/payments/staff-payouts', authMiddleware, async (req, res) => {
  try {
    if (!['owner', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Owner or staff role required' });
    }
    const isSuper = req.user.role === 'super_admin';
    const isOwner = req.user.role === 'owner';
    const whereClause = isSuper
      ? ''
      : isOwner
      ? 'WHERE sp.owner_id = $1'
      : 'WHERE sp.staff_id = $1';
    const result = await pool.query(
      `SELECT sp.id, sp.staff_id, su.name AS staff_name, su.email AS staff_email,
              sp.owner_id, sp.amount_cents, sp.note, sp.status,
              sp.payment_method, sp.payment_ref, sp.paid_at, sp.created_at
       FROM staff_payouts sp
       JOIN users su ON su.id = sp.staff_id
       ${whereClause}
       ORDER BY sp.created_at DESC, sp.id DESC`,
      isSuper ? [] : [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get staff payouts error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/payments/staff-payouts', authMiddleware, requireOwner, async (req, res) => {
  try {
    const { staff_id, amount_cents, note = 'Maintenance payout' } = req.body || {};
    const parsedAmount = Number(amount_cents);
    if (!staff_id || !Number.isInteger(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: 'staff_id and positive integer amount_cents are required' });
    }

    const staffRes = await pool.query(
      `SELECT id, name, email FROM users WHERE id = $1 AND role = 'staff' LIMIT 1`,
      [Number(staff_id)]
    );
    if (staffRes.rowCount === 0) {
      return res.status(400).json({ error: 'Valid staff_id is required' });
    }

    const insertRes = await pool.query(
      `INSERT INTO staff_payouts (staff_id, owner_id, amount_cents, note, status)
       VALUES ($1, $2, $3, $4, 'Pending')
       RETURNING id, staff_id, owner_id, amount_cents, note, status, payment_method, payment_ref, paid_at, created_at`,
      [Number(staff_id), req.user.id, parsedAmount, String(note || 'Maintenance payout').trim()]
    );

    const payout = {
      ...insertRes.rows[0],
      staff_name: staffRes.rows[0].name,
      staff_email: staffRes.rows[0].email,
    };

    await createNotification(Number(staff_id), {
      title: 'New Staff Payout Issued',
      type: 'payment',
      priority: 'normal',
      message: `Payout of $${(parsedAmount / 100).toFixed(2)} issued (${payout.note})`,
      linked_type: 'payout',
      linked_id: payout.id,
    });
    broadcast('payment:updated', payout);
    res.status(201).json(payout);
  } catch (err) {
    console.error('Create staff payout error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/payments/staff-payouts/:id/pay', authMiddleware, requireOwner, async (req, res) => {
  const payoutId = Number(req.params.id);
  const { payment_method = 'UPI', simulate_outcome = 'SUCCESS' } = req.body || {};

  if (!['UPI', 'CARD', 'NETBANKING', 'CASH', 'CHECK'].includes(payment_method)) {
    return res.status(400).json({ error: 'payment_method must be UPI, CARD, NETBANKING, CASH, or CHECK' });
  }
  if (simulate_outcome === 'FAILED') {
    return res.status(402).json({
      error: `${payment_method} payout declined by dummy gateway. Please retry.`,
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existingRes = await client.query(
      `SELECT id, staff_id, owner_id, amount_cents, status FROM staff_payouts WHERE id = $1 FOR UPDATE`,
      [payoutId]
    );
    if (existingRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Staff payout not found' });
    }
    if (Number(existingRes.rows[0].owner_id) !== Number(req.user.id)) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Not authorized to pay this staff payout' });
    }
    if (existingRes.rows[0].status === 'Paid') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Staff payout is already paid' });
    }

    const prefix = payment_method === 'CASH' ? 'CASH' : payment_method === 'CHECK' ? 'CHK' : 'SIM';
    const paymentRef = `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
    const updateRes = await client.query(
      `UPDATE staff_payouts
       SET status = 'Paid', paid_at = NOW(), payment_method = $1, payment_ref = $2
       WHERE id = $3
       RETURNING id, staff_id, owner_id, amount_cents, note, status, payment_method, payment_ref, paid_at, created_at`,
      [payment_method, paymentRef, payoutId]
    );
    await client.query('COMMIT');

    const staffRes = await pool.query(`SELECT name, email FROM users WHERE id = $1`, [
      updateRes.rows[0].staff_id,
    ]);
    const paidPayout = {
      ...updateRes.rows[0],
      staff_name: staffRes.rows[0]?.name || '',
      staff_email: staffRes.rows[0]?.email || '',
    };

    await createNotification(paidPayout.staff_id, {
      title: 'Staff Payout Paid',
      type: 'payment',
      priority: 'normal',
      message: `Your payout of $${(paidPayout.amount_cents / 100).toFixed(2)} was paid (${paymentRef})`,
      linked_type: 'payout',
      linked_id: paidPayout.id,
    });
    broadcast('payment:updated', paidPayout);
    res.json(paidPayout);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Pay staff payout error:', err);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

app.get('/api/payments/staff-payouts/export', authMiddleware, requireOwner, async (req, res) => {
  try {
    const isOwner = req.user.role === 'owner';
    const result = await pool.query(
      `SELECT sp.id, su.name AS staff_name, su.email AS staff_email,
              COALESCE(su.upi_id, '') AS upi_id,
              COALESCE(su.bank_account, '') AS bank_account,
              sp.amount_cents, sp.note, sp.status,
              COALESCE(sp.payment_method, '') AS payment_method,
              COALESCE(sp.payment_ref, '') AS payment_ref,
              sp.paid_at, sp.created_at
       FROM staff_payouts sp
       JOIN users su ON su.id = sp.staff_id
       ${isOwner ? 'WHERE sp.owner_id = $1' : ''}
       ORDER BY sp.created_at DESC, sp.id DESC`,
      isOwner ? [req.user.id] : []
    );

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '';
      const str = val instanceof Date ? val.toISOString() : String(val);
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const lines = [
      'payout_id,staff_name,staff_email,upi_id,bank_account,amount_usd,note,status,payment_method,payment_ref,paid_at,created_at',
    ];
    for (const r of result.rows) {
      lines.push(
        [
          r.id,
          r.staff_name,
          r.staff_email,
          r.upi_id,
          r.bank_account,
          (r.amount_cents / 100).toFixed(2),
          r.note,
          r.status,
          r.payment_method,
          r.payment_ref,
          r.paid_at || '',
          r.created_at,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="staff-payment-report.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    console.error('Export staff payouts error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/analytics', authMiddleware, async (req, res) => {
  try {
    if (!['owner', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Owner or staff role required' });
    }
    const scopeId = getOwnerScopeId(req.user);
    const ownerParams = scopeId ? [scopeId] : [];

    const [slaRes, amenityRes, revenueRes] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(*) FILTER (WHERE m.status = 'Completed')::int AS completed_count,
           COUNT(*) FILTER (
             WHERE m.status = 'Completed'
               AND m.resolution_date IS NOT NULL
               AND EXTRACT(EPOCH FROM (m.resolution_date - m.created_date)) / 3600 <= 48
           )::int AS within_48h_count,
           ROUND(
             AVG(EXTRACT(EPOCH FROM (m.resolution_date - m.created_date)) / 3600)
               FILTER (WHERE m.status = 'Completed' AND m.resolution_date IS NOT NULL)::numeric,
             1
           )::float AS avg_hours,
           ROUND(AVG(m.satisfaction_rating)::numeric, 2)::float AS avg_rating,
           COUNT(m.satisfaction_rating)::int AS rated_count
         FROM maintenance_requests m
         ${scopeId ? 'JOIN properties p ON p.id = m.property_id WHERE p.owner_id = $1' : ''}`,
        ownerParams
      ),
      pool.query(
        `SELECT a.amenity_name,
                COUNT(b.id) FILTER (WHERE b.status != 'Cancelled')::int AS total_bookings,
                COUNT(b.id) FILTER (WHERE b.status IN ('Checked In', 'Checked Out'))::int AS checked_in_count
         FROM amenities a
         ${scopeId ? 'JOIN properties p ON p.id = a.property_id' : ''}
         LEFT JOIN amenity_bookings b ON b.amenity_id = a.id
         ${scopeId ? 'WHERE p.owner_id = $1' : ''}
         GROUP BY a.id, a.amenity_name
         ORDER BY a.id ASC`,
        ownerParams
      ),
      pool.query(
        `SELECT
           COALESCE(SUM(ri.amount_cents) FILTER (WHERE ri.status = 'Paid'), 0)::int AS collected_cents,
           COALESCE(SUM(ri.amount_cents) FILTER (WHERE ri.status != 'Paid'), 0)::int AS pending_cents
         FROM rent_invoices ri
         ${scopeId ? 'JOIN units un ON un.id = ri.unit_id JOIN properties p ON p.id = un.property_id WHERE p.owner_id = $1' : ''}`,
        ownerParams
      ),
    ]);

    const s = slaRes.rows[0];
    const slaRate = s.completed_count > 0 ? Math.round((s.within_48h_count / s.completed_count) * 100) : 0;

    res.json({
      sla: {
        within48hCount: s.within_48h_count,
        completedCount: s.completed_count,
        slaRate,
        avgHours: s.avg_hours ?? null,
      },
      satisfaction: {
        avgRating: s.avg_rating ?? null,
        ratedCount: s.rated_count ?? 0,
      },
      amenityUsage: amenityRes.rows,
      revenue: revenueRes.rows[0],
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/analytics/export', authMiddleware, async (req, res) => {
  try {
    if (!['owner', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Owner or staff role required' });
    }
    const isOwner = req.user.role === 'owner';

    const result = await pool.query(
      `SELECT m.request_id, COALESCE(un.unit_number, '') AS unit_number,
              m.status, m.created_date, m.resolution_date
       FROM maintenance_requests m
       JOIN properties p ON p.id = m.property_id
       LEFT JOIN units un ON un.id = m.unit_id
       ${isOwner ? 'WHERE p.owner_id = $1' : ''}
       ORDER BY m.request_id ASC`,
      isOwner ? [req.user.id] : []
    );

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '';
      const str = val instanceof Date ? val.toISOString() : String(val);
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const lines = ['request_id,unit_number,status,created_date,resolution_date'];
    for (const row of result.rows) {
      lines.push(
        [
          row.request_id,
          row.unit_number,
          row.status,
          row.created_date,
          row.resolution_date || '',
        ]
          .map(escapeCsv)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="maintenance-report.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    console.error('Export analytics error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

async function startServer() {
  await initDb();
  return app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
}

module.exports = { app, startServer };
