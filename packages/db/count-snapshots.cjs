require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
pool.query('select count(*)::int as n from server_status_snapshots')
  .then(r => { console.log(r.rows[0].n); return pool.end(); })
  .catch(e => { console.error(e.message); process.exit(1); });