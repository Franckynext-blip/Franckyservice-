require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const PORT = 4001;

if (
  !process.env.ADMIN_USERNAME ||
  !process.env.ADMIN_PASSWORD_HASH ||
  !process.env.JWT_SECRET ||
  process.env.JWT_SECRET.length < 32
) {
  throw new Error('Configuration administrateur incomplète.');
}

app.use(helmet());

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173'
  ]
}));

app.use(express.json({ limit: '20kb' }));

const db = new DatabaseSync(
  path.join(__dirname, 'data', 'franckyservices.db')
);

db.exec(`
  CREATE TABLE IF NOT EXISTS providers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fullName TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    profession TEXT NOT NULL,
    city TEXT NOT NULL,
    area TEXT,
    description TEXT NOT NULL,
    price TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Trop de tentatives. Réessayez dans 15 minutes.'
  }
});

function requireAdmin(req, res, next) {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ')
    ? authorization.slice(7)
    : '';

  if (!token) {
    return res.status(401).json({
      error: 'Authentification administrateur requise.'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (
      decoded.role !== 'admin' ||
      decoded.sub !== process.env.ADMIN_USERNAME
    ) {
      return res.status(403).json({
        error: 'Accès administrateur refusé.'
      });
    }

    next();
  } catch {
    return res.status(401).json({
      error: 'Session invalide ou expirée.'
    });
  }
}

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'FranckyServices API'
  });
});

// Inscription publique des prestataires
app.post('/api/providers', (req, res) => {
  const {
    fullName, phone, email, profession,
    city, area, description, price
  } = req.body || {};

  if (
    typeof fullName !== 'string' || !fullName.trim() ||
    typeof phone !== 'string' || !phone.trim() ||
    typeof profession !== 'string' || !profession.trim() ||
    typeof city !== 'string' || !city.trim() ||
    typeof description !== 'string' || !description.trim()
  ) {
    return res.status(400).json({
      error: 'Veuillez remplir tous les champs obligatoires.'
    });
  }

  try {
    const result = db.prepare(`
      INSERT INTO providers
      (fullName, phone, email, profession, city, area, description, price)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      fullName.trim(),
      phone.trim(),
      typeof email === 'string' ? email.trim() || null : null,
      profession.trim(),
      city.trim(),
      typeof area === 'string' ? area.trim() || null : null,
      description.trim(),
      typeof price === 'string' ? price.trim() || null : null
    );

    res.status(201).json({
      ok: true,
      message: 'Inscription reçue avec succès.',
      providerId: Number(result.lastInsertRowid)
    });
  } catch (error) {
    console.error('Erreur inscription:', error);
    res.status(500).json({
      error: 'Impossible d’enregistrer cette inscription.'
    });
  }
});

// Connexion administrateur
app.post('/api/admin/login', adminLoginLimiter, async (req, res) => {
  const { username, password } = req.body || {};

  if (
    typeof username !== 'string' ||
    typeof password !== 'string'
  ) {
    return res.status(400).json({
      error: 'Identifiant et mot de passe requis.'
    });
  }

  try {
    const validUsername =
      username === process.env.ADMIN_USERNAME;

    const validPassword = await bcrypt.compare(
      password,
      process.env.ADMIN_PASSWORD_HASH
    );

    if (!validUsername || !validPassword) {
      return res.status(401).json({
        error: 'Identifiant ou mot de passe incorrect.'
      });
    }

    const token = jwt.sign(
      {
        role: 'admin',
        sub: process.env.ADMIN_USERNAME
      },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      ok: true,
      token,
      expiresIn: '8h'
    });
  } catch (error) {
    console.error('Erreur connexion admin:', error);
    res.status(500).json({
      error: 'Erreur pendant la connexion.'
    });
  }
});

// Liste privée des prestataires
app.get('/api/admin/providers', requireAdmin, (req, res) => {
  try {
    const providers = db.prepare(`
      SELECT id, fullName, phone, email, profession,
             city, area, description, price, status, createdAt
      FROM providers
      ORDER BY id DESC
    `).all();

    res.json({
      ok: true,
      providers
    });
  } catch (error) {
    console.error('Erreur liste prestataires:', error);
    res.status(500).json({
      error: 'Impossible de charger les inscriptions.'
    });
  }
});

// Approbation ou refus d'une inscription
app.patch(
  '/api/admin/providers/:id/status',
  requireAdmin,
  (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body || {};

    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({
        error: 'Identifiant invalide.'
      });
    }

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        error: 'Statut non autorisé.'
      });
    }

    try {
      const result = db.prepare(`
        UPDATE providers
        SET status = ?
        WHERE id = ?
      `).run(status, id);

      if (Number(result.changes) === 0) {
        return res.status(404).json({
          error: 'Inscription introuvable.'
        });
      }

      res.json({
        ok: true,
        providerId: id,
        status
      });
    } catch (error) {
      console.error('Erreur modification statut:', error);
      res.status(500).json({
        error: 'Impossible de modifier le statut.'
      });
    }
  }
);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`FranckyServices API démarrée sur le port ${PORT}`);
});
