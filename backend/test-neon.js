require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function test() {
  try {
    const result = await pool.query(
      'SELECT current_database() AS database'
    );
    console.log('Connexion Neon réussie !');
    console.log('Base :', result.rows[0].database);
  } catch (error) {
    console.error('Erreur Neon :', error.message);
  } finally {
    await pool.end();
  }
}

test();
