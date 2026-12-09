require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
pool.query("select address, port from servers where status='online' order by current_players desc limit 1")
  .then(r => { console.log(r.rows[0] ? r.rows[0].address + ':' + r.rows[0].port : ''); return pool.end(); })
  .catch(e => { console.error(e.message); process.exit(1); });