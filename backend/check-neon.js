require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  try {
    const result = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);

    console.log('Tables présentes dans Neon :');
    if (result.rows.length === 0) {
      console.log('Aucune table');
    } else {
      result.rows.forEach(row => console.log('-', row.table_name));
    }
  } catch (error) {
    console.error('Erreur :', error.message);
  } finally {
    await pool.end();
  }
}

main();
