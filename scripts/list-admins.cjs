require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
p.query("SELECT id, steam_id, name, role FROM users WHERE role = 'admin'")
  .then(r => { console.log('ADMINS:', JSON.stringify(r.rows)); return p.end(); })
  .catch(e => { console.error('ERR', e.message); process.exit(1); });