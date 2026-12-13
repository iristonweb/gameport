require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const steam = process.argv[2] || '76561199160535017';
const p = new Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
(async () => {
  const r = await p.query("UPDATE users SET role='admin' WHERE steam_id=$1 RETURNING id,steam_id,role", [steam]);
  if (r.rows.length > 0) { console.log('ADMIN GRANTED:', JSON.stringify(r.rows)); }
  else {
    console.log('NO USER with steam_id=' + steam + '. Existing users:');
    const list = await p.query('SELECT id,steam_id,name,role FROM users ORDER BY created_at DESC LIMIT 10');
    console.log(JSON.stringify(list.rows, null, 1));
    console.log('Re-run: node scripts/grant-admin.cjs <correct-steamId>');
  }
  await p.end();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });