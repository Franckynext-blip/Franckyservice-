require('dotenv').config();

const { DatabaseSync } = require('node:sqlite');
const { Pool } = require('pg');

const sqlite = new DatabaseSync('data/franckyservices.db');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  const client = await pool.connect();

  try {
    const providers = sqlite.prepare(`
      SELECT id, fullName, phone, email, profession,
             city, area, description, price, status, createdAt
      FROM providers
      ORDER BY id ASC
    `).all();

    await client.query('BEGIN');

    const existing = await client.query(
      'SELECT COUNT(*)::INTEGER AS total FROM providers'
    );

    if (existing.rows[0].total !== 0) {
      throw new Error('La table Neon n’est pas vide. Transfert annulé.');
    }

    for (const p of providers) {
      await client.query(`
        INSERT INTO providers
        (id, "fullName", phone, email, profession,
         city, area, description, price, status, "createdAt")
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      `, [
        p.id, p.fullName, p.phone, p.email,
        p.profession, p.city, p.area, p.description,
        p.price, p.status, p.createdAt
      ]);
    }

    if (providers.length > 0) {
      await client.query(`
        SELECT setval(
          pg_get_serial_sequence('providers', 'id'),
          (SELECT MAX(id) FROM providers)
        )
      `);
    }

    await client.query('COMMIT');

    const check = await client.query(
      'SELECT COUNT(*)::INTEGER AS total FROM providers'
    );

    console.log('Transfert terminé avec succès !');
    console.log('Prestataires transférés :', providers.length);
    console.log('Prestataires présents dans Neon :', check.rows[0].total);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Transfert annulé :', error.message);
  } finally {
    client.release();
    sqlite.close();
    await pool.end();
  }
}

main();
