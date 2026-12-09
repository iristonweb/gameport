require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
(async () => {
  const c = await pool.query("select count(*)::int n, count(*) filter (where status='online')::int online, count(*) filter (where ping_ms is not null)::int with_ping from servers");
  const s = await pool.query("select count(*)::int n from server_status_snapshots");
  const t = await pool.query("select name, current_players, max_players, ping_ms from servers where status='online' order by current_players desc limit 3");
  console.log('SERVERS:', JSON.stringify(c.rows[0]));
  console.log('SNAPSHOTS:', s.rows[0].n);
  console.log('TOP ONLINE:', JSON.stringify(t.rows));
  await pool.end();
})().catch(e => { console.error(e.message); process.exit(1); });