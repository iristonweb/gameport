require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
pool.query("select count(*)::int as n, count(*) filter (where status='online')::int as online from servers")
  .then(r => { console.log(JSON.stringify(r.rows[0])); return pool.end(); })
  .catch(e => { console.error(e.message); process.exit(1); });