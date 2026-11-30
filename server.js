/**
 * The Hundred Healings Therapy Group — web server
 *
 * Serves the public site from /public, accepts contact messages and clinician
 * applications, and exposes a password-protected admin API.
 *
 * Data is stored as JSON files in /data; résumés are stored in /uploads
 * (outside the public folder, so they can only be downloaded by an admin).
 *
 * Set ADMIN_PASSWORD in the environment before deploying.
 */
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'change-me-now';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const FILES = {
  messages: path.join(DATA_DIR, 'messages.json'),
  applications: path.join(DATA_DIR, 'applications.json'),
};

for (const dir of [DATA_DIR, UPLOAD_DIR]) fs.mkdirSync(dir, { recursive: true });
for (const file of Object.values(FILES)) if (!fs.existsSync(file)) fs.writeFileSync(file, '[]');

if (!process.env.ADMIN_PASSWORD) {
  console.warn('\n⚠  ADMIN_PASSWORD is not set — using the default "change-me-now". Set it before deploying.\n');
}

/* ---------------- storage helpers ---------------- */

function readStore(name) {
  try {
    return JSON.parse(fs.readFileSync(FILES[name], 'utf8'));
  } catch {
    return [];
  }
}

function writeStore(name, items) {
  const tmp = FILES[name] + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(items, null, 2));
  fs.renameSync(tmp, FILES[name]);
}

const newId = () => crypto.randomUUID();
const clean = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

/* ---------------- simple in-memory rate limit ---------------- */

const hits = new Map();
function rateLimit(max, windowMs) {
  return (req, res, next) => {
    const key = req.ip + req.path;
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      return res.status(429).json({ error: 'Too many submissions. Please try again later.' });
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

/* ---------------- admin sessions ---------------- */

const sessions = new Map(); // token -> expiry

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function requireAdmin(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const expiry = sessions.get(token);
  if (!expiry || expiry < Date.now()) {
    sessions.delete(token);
    return res.status(401).json({ error: 'Not signed in.' });
  }
  next();
}

/* ---------------- uploads ---------------- */

const ALLOWED_EXT = ['.pdf', '.doc', '.docx'];
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, newId() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: MAX_RESUME_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = ALLOWED_EXT.includes(path.extname(file.originalname).toLowerCase());
    cb(ok ? null : new Error('Résumé must be a PDF, DOC or DOCX file.'), ok);
  },
});

/* ---------------- app ---------------- */

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));

// Contact form
app.post('/api/contact', rateLimit(5, 60 * 60 * 1000), (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true }); // honeypot: silently drop bots

  const msg = {
    id: newId(),
    createdAt: new Date().toISOString(),
    status: 'new',
    name: clean(b.name, 120),
    email: clean(b.email, 200),
    phone: clean(b.phone, 40),
    preferredContact: clean(b.preferredContact, 20),
    topic: clean(b.topic, 80),
    message: clean(b.message, 4000),
  };

  if (!msg.name || !isEmail(msg.email) || !msg.message) {
    return res.status(400).json({ error: 'Please provide your name, a valid email and a message.' });
  }

  const items = readStore('messages');
  items.unshift(msg);
  writeStore('messages', items);
  res.json({ ok: true });
});

// Clinician application
app.post('/api/applications', rateLimit(5, 60 * 60 * 1000), (req, res) => {
  upload.single('resume')(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'Résumé must be 5 MB or smaller.' : err.message;
      return res.status(400).json({ error: message });
    }
    const b = req.body || {};
    const discard = () => req.file && fs.unlink(req.file.path, () => {});

    if (b.website) {
      discard();
      return res.json({ ok: true });
    }

    const appRecord = {
      id: newId(),
      createdAt: new Date().toISOString(),
      status: 'new',
      fullName: clean(b.fullName, 120),
      email: clean(b.email, 200),
      phone: clean(b.phone, 40),
      role: clean(b.role, 120),
      licenseType: clean(b.licenseType, 60),
      licensingState: clean(b.licensingState, 60),
      notes: clean(b.notes, 2000),
      resume: req.file
        ? { file: req.file.filename, originalName: clean(req.file.originalname, 200), size: req.file.size }
        : null,
    };

    const missing =
      !appRecord.fullName || !isEmail(appRecord.email) || !appRecord.role ||
      !appRecord.licenseType || !appRecord.licensingState || !appRecord.resume;
    if (missing) {
      discard();
      return res.status(400).json({ error: 'Please complete all required fields and attach your résumé.' });
    }

    const items = readStore('applications');
    items.unshift(appRecord);
    writeStore('applications', items);
    res.json({ ok: true });
  });
});

/* ---------------- admin API ---------------- */

app.post('/api/admin/login', rateLimit(10, 15 * 60 * 1000), (req, res) => {
  const password = (req.body && req.body.password) || '';
  if (!safeEqual(password, ADMIN_PASSWORD)) {
    return res.status(401).json({ error: 'Incorrect password.' });
  }
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  res.json({ token });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  sessions.delete(req.get('authorization').slice(7));
  res.json({ ok: true });
});

const MESSAGE_STATUSES = ['new', 'read', 'replied', 'archived'];
const APPLICATION_STATUSES = ['new', 'reviewing', 'interview', 'hired', 'declined'];

function crudRoutes(name, statuses, onDelete) {
  app.get(`/api/admin/${name}`, requireAdmin, (req, res) => res.json(readStore(name)));

  app.patch(`/api/admin/${name}/:id`, requireAdmin, (req, res) => {
    const status = req.body && req.body.status;
    if (!statuses.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    const items = readStore(name);
    const item = items.find((i) => i.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Not found.' });
    item.status = status;
    item.updatedAt = new Date().toISOString();
    writeStore(name, items);
    res.json(item);
  });

  app.delete(`/api/admin/${name}/:id`, requireAdmin, (req, res) => {
    const items = readStore(name);
    const idx = items.findIndex((i) => i.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Not found.' });
    const [removed] = items.splice(idx, 1);
    writeStore(name, items);
    if (onDelete) onDelete(removed);
    res.json({ ok: true });
  });
}

crudRoutes('messages', MESSAGE_STATUSES);
crudRoutes('applications', APPLICATION_STATUSES, (removed) => {
  if (removed.resume) fs.unlink(path.join(UPLOAD_DIR, removed.resume.file), () => {});
});

app.get('/api/admin/applications/:id/resume', requireAdmin, (req, res) => {
  const item = readStore('applications').find((i) => i.id === req.params.id);
  if (!item || !item.resume) return res.status(404).json({ error: 'Résumé not found.' });
  const filePath = path.join(UPLOAD_DIR, path.basename(item.resume.file));
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Résumé file is missing.' });
  res.download(filePath, item.resume.originalName);
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((req, res) => res.status(404).sendFile(path.join(ROOT, 'public', '404.html')));

app.listen(PORT, () => {
  console.log(`The Hundred Healings site running at http://localhost:${PORT}`);
  console.log(`Admin dashboard:                  http://localhost:${PORT}/admin`);
});
