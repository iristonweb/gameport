require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const ips = ['185.71.66.95','185.71.66.96','185.71.66.97','185.71.66.100','185.71.66.101','185.71.66.102','185.71.66.120','185.71.66.121','185.71.66.150','185.71.66.151','45.12.212.50','45.12.212.51','45.12.212.52','45.12.212.80','45.12.212.81','45.12.212.100','45.12.212.101','45.12.212.120','45.12.212.121','185.22.154.10','185.22.154.11','185.22.154.12','185.22.154.20','185.22.154.21','185.22.154.22'];
const pool = new Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
pool.query('delete from servers where address = any($1)', [ips])
  .then(r => { console.log('removed fake seed servers:', r.rowCount); return pool.end(); })
  .catch(e => { console.error(e.message); process.exit(1); });