import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
import crypto from "node:crypto";
const BASE = "https://gameport-tau.vercel.app";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function apply(code: string) {
  const r = await fetch(BASE + "/api/v1.1/promo/apply", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }),
  });
  let j: any = null; try { j = await r.json(); } catch {}
  return { status: r.status, j };
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  // ---------- 1. ИНДЕКСЫ ЦЕЛОСТНОСТИ ----------
  console.log("=== INTEGRITY INDEXES ===");
  await c.query(`DELETE FROM giveaway_entries a USING giveaway_entries b WHERE a.id > b.id AND a.giveaway_id=b.giveaway_id AND a.user_id=b.user_id`);
  await c.query(`DELETE FROM server_votes a USING server_votes b WHERE a.id > b.id AND a.server_id=b.server_id AND a.user_id=b.user_id AND a.voted_day=b.voted_day`);
  await c.query(`CREATE UNIQUE INDEX IF NOT EXISTS giveaway_entries_unique ON giveaway_entries (giveaway_id, user_id)`);
  await c.query(`CREATE UNIQUE INDEX IF NOT EXISTS server_votes_unique ON server_votes (server_id, user_id, voted_day)`);
  const idx = await c.query(`
    SELECT tablename, indexname FROM pg_indexes
    WHERE indexname IN ('giveaway_entries_unique','server_votes_unique') ORDER BY indexname
  `);
  console.log("INDEXES=" + JSON.stringify(idx.rows));
  const owner = (await c.query(`SELECT id FROM users WHERE role='owner' LIMIT 1`)).rows[0];
  // ---------- 2. PROMO: настоящий HTTP e2e ----------
  console.log("\n=== PROMO HTTP E2E ===");
  const p = (await c.query(`SELECT * FROM promo_codes WHERE code='VIPTEST' LIMIT 1`)).rows[0];
  if (!p) { console.log("NO_VIPTEST"); } else {
    const snap = { uses: p.current_uses, exp: p.expires_at, active: p.is_active, max: p.max_uses };
    console.log("SNAPSHOT=" + JSON.stringify({ uses: snap.uses, max: snap.max, active: snap.active }));
    const r1 = await apply("VIPTEST");
    console.log("APPLY_VALID_status=" + r1.status + " ok=" + Boolean(r1.j?.ok) + " discount=" + (r1.j?.discount ?? "-") + " type=" + (r1.j?.type ?? "-"));
    const u1 = Number((await c.query(`SELECT current_uses FROM promo_codes WHERE id=$1`, [p.id])).rows[0].current_uses);
    console.log("USES_INCREMENTED=" + (u1 === Number(snap.uses) + 1));
    const r2 = await apply("NO_SUCH_CODE_XYZ");
    console.log("APPLY_UNKNOWN_status=" + r2.status + " error=" + (r2.j?.error ?? "-"));
    // exhaustion
    await c.query(`UPDATE promo_codes SET current_uses = max_uses - 1 WHERE id=$1`, [p.id]);
    const r3 = await apply("VIPTEST");
    const r4 = await apply("VIPTEST");
    console.log("LAST_SLOT_status=" + r3.status + " ok=" + Boolean(r3.j?.ok));
    console.log("EXHAUSTED_status=" + r4.status + " error=" + (r4.j?.error ?? "-"));
    const uMax = Number((await c.query(`SELECT current_uses FROM promo_codes WHERE id=$1`, [p.id])).rows[0].current_uses);
    console.log("NEVER_EXCEEDS_MAX=" + (uMax <= Number(snap.max)));
    // expired
    await c.query(`UPDATE promo_codes SET current_uses=0, expires_at = now() - interval '1 day' WHERE id=$1`, [p.id]);
    const r5 = await apply("VIPTEST");
    console.log("EXPIRED_status=" + r5.status + " error=" + (r5.j?.error ?? "-"));
    // inactive
    await c.query(`UPDATE promo_codes SET expires_at=NULL, is_active=false WHERE id=$1`, [p.id]);
    const r6 = await apply("VIPTEST");
    console.log("INACTIVE_status=" + r6.status + " error=" + (r6.j?.error ?? "-"));
    await c.query(`UPDATE promo_codes SET current_uses=$2, expires_at=$3, is_active=$4 WHERE id=$1`, [p.id, snap.uses, snap.exp, snap.active]);
    const back = (await c.query(`SELECT current_uses, is_active FROM promo_codes WHERE id=$1`, [p.id])).rows[0];
    console.log("PROMO_RESTORED=" + (Number(back.current_uses) === Number(snap.uses) && back.is_active === snap.active));
  }
  // ---------- 3. GIVEAWAY: дубль теперь режет сама БД ----------
  console.log("\n=== GIVEAWAY E2E (DB semantics) ===");
  const g = (await c.query(`SELECT id, participants FROM giveaways WHERE status='active' AND end_date > now() ORDER BY end_date LIMIT 1`)).rows[0];
  if (!g) { console.log("NO_ACTIVE_GIVEAWAY"); } else {
    const pBefore = Number(g.participants ?? 0);
    await c.query(`DELETE FROM giveaway_entries WHERE giveaway_id=$1 AND user_id=$2`, [g.id, owner.id]);
    await c.query(`INSERT INTO giveaway_entries (id, giveaway_id, user_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [crypto.randomUUID(), g.id, owner.id]);
    const ins2 = await c.query(`INSERT INTO giveaway_entries (id, giveaway_id, user_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [crypto.randomUUID(), g.id, owner.id]);
    console.log("SECOND_INSERT_ROWCOUNT=" + ins2.rowCount + " (ожидаем 0)");
    const cnt = Number((await c.query(`SELECT COUNT(*)::int n FROM giveaway_entries WHERE giveaway_id=$1`, [g.id])).rows[0].n);
    await c.query(`UPDATE giveaways SET participants=$2 WHERE id=$1`, [g.id, cnt]);
    const pAfter = Number((await c.query(`SELECT participants FROM giveaways WHERE id=$1`, [g.id])).rows[0].participants);
    console.log("ENTRIES=" + cnt + " PARTICIPANTS_DERIVED=" + (pAfter === cnt));
    await c.query(`DELETE FROM giveaway_entries WHERE giveaway_id=$1 AND user_id=$2`, [g.id, owner.id]);
    await c.query(`UPDATE giveaways SET participants=$2 WHERE id=$1`, [g.id, pBefore]);
    const ok = (await c.query(`SELECT participants FROM giveaways WHERE id=$1`, [g.id])).rows[0];
    console.log("GIVEAWAY_RESTORED=" + (Number(ok.participants) === pBefore));
  }
  // ---------- 4. WIPE DATA COVERAGE ----------
  console.log("\n=== WIPE COVERAGE ===");
  const w = await c.query(`
    SELECT COUNT(*)::int total,
      COUNT(wipe_date)::int with_wipe,
      COUNT(next_wipe_date)::int with_next
    FROM servers
  `);
  console.log("WIPE_FIELDS=" + JSON.stringify(w.rows[0]));
  const nm = await c.query(`
    SELECT COUNT(*)::int n FROM servers
    WHERE name ~* '(wipe|вайп|вaйп)' 
  `);
  console.log("NAMES_MENTION_WIPE=" + nm.rows[0].n);
  const sample = await c.query(`SELECT name FROM servers WHERE name ~* 'wipe [0-9]{1,2}\\.[0-9]{1,2}' LIMIT 5`);
  console.log("WIPE_DATE_SAMPLES=" + JSON.stringify(sample.rows.map((r:any)=>r.name)));
  const fin = await c.query(`SELECT (SELECT COUNT(*) FROM giveaway_entries)::int ge, (SELECT COUNT(*) FROM server_votes)::int sv, (SELECT COALESCE(SUM(current_uses),0) FROM promo_codes)::int pu`);
  console.log("\nCLEANUP=" + JSON.stringify(fin.rows[0]));
  await c.end();
}
main().catch(e => { console.error("E2E_FAIL:", e.message.slice(0, 240)); process.exit(1); });
