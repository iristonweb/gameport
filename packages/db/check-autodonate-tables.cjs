require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
pool.query(`SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('payments','payment_items','server_api_keys','server_claims') ORDER BY table_name`)
  .then(r => { console.log(JSON.stringify(r.rows.map(r => r.table_name))); return pool.end(); })
  .catch(e => { console.error('ERR:' + e.message); process.exit(1); });