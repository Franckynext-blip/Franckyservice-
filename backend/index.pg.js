require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const { Pool } = require('pg');

const app = express();
const PORT = Number(process.env.PORT || 4001);

if (
  !process.env.ADMIN_USERNAME ||
  !process.env.ADMIN_PASSWORD_HASH ||
  !process.env.JWT_SECRET ||
  process.env.JWT_SECRET.length < 32 ||
  !process.env.DATABASE_URL
) {
  throw new Error('Configuration administrateur ou PostgreSQL incomplète.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
  connectionTimeoutMillis: 30000,
  idleTimeoutMillis: 10000,
  keepAlive: true
});

pool.on('error', (error) => {
  console.error('Connexion PostgreSQL interrompue :', error.code || error.message);
});

app.use(helmet());

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173'
  ]
}));

app.use(express.json({ limit: '20kb' }));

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

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');

    res.json({
      ok: true,
      service: 'FranckyServices API'
    });
  } catch (error) {
    console.error('Erreur PostgreSQL health:', error.message);
    res.status(503).json({
      ok: false,
      error: 'Base de données indisponible.'
    });
  }
});

// Catalogue public : uniquement les prestataires approuvés
app.get('/api/providers', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, "fullName", phone, email, profession,
             city, area, description, price
      FROM providers
      WHERE status = 'approved'
      ORDER BY id DESC
    `);

    res.json({
      ok: true,
      providers: result.rows
    });
  } catch (error) {
    console.error('Erreur catalogue prestataires:', error.message);
    res.status(500).json({
      error: 'Impossible de charger les prestataires.'
    });
  }
});

// Inscription publique des prestataires
app.post('/api/providers', async (req, res) => {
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
    const result = await pool.query(`
      INSERT INTO providers
      ("fullName", phone, email, profession, city, area, description, price)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id
    `, [
      fullName.trim(),
      phone.trim(),
      typeof email === 'string' ? email.trim() || null : null,
      profession.trim(),
      city.trim(),
      typeof area === 'string' ? area.trim() || null : null,
      description.trim(),
      typeof price === 'string' ? price.trim() || null : null
    ]);

    res.status(201).json({
      ok: true,
      message: 'Inscription reçue avec succès.',
      providerId: Number(result.rows[0].id)
    });
  } catch (error) {
    console.error('Erreur inscription:', error.message);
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
    console.error('Erreur connexion admin:', error.message);
    res.status(500).json({
      error: 'Erreur pendant la connexion.'
    });
  }
});

// Liste privée des prestataires
app.get('/api/admin/providers', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, "fullName", phone, email, profession,
             city, area, description, price, status, "createdAt"
      FROM providers
      ORDER BY id DESC
    `);

    res.json({
      ok: true,
      providers: result.rows
    });
  } catch (error) {
    console.error('Erreur liste prestataires:', error.message);
    res.status(500).json({
      error: 'Impossible de charger les inscriptions.'
    });
  }
});

// Approbation ou refus d'une inscription
app.patch(
  '/api/admin/providers/:id/status',
  requireAdmin,
  async (req, res) => {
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
      const result = await pool.query(`
        UPDATE providers
        SET status = $1
        WHERE id = $2
        RETURNING id
      `, [status, id]);

      if (result.rowCount === 0) {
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
      console.error('Erreur modification statut:', error.message);
      res.status(500).json({
        error: 'Impossible de modifier le statut.'
      });
    }
  }
);

async function start() {
  try {
    await pool.query('SELECT 1');

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`FranckyServices PostgreSQL démarré sur le port ${PORT}`);
    });
  } catch (error) {
    console.error('Impossible de démarrer PostgreSQL:', error.message);
    process.exitCode = 1;
    await pool.end();
  }
}

start();
