require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const steam = process.argv[2] || '76561199160535017';
const p = new Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
p.query("UPDATE users SET role='admin', premium_tier='max', is_pro=true, premium_expires_at=NULL, bonus_votes=19, boosters=999, auto_vote=true WHERE steam_id=$1 RETURNING id,steam_id,role,premium_tier,premium_expires_at,bonus_votes,boosters", [steam])
  .then(r => { console.log('LIFETIME MAX:', JSON.stringify(r.rows)); return p.end(); })
  .catch(e => { console.error('ERR', e.message); process.exit(1); });