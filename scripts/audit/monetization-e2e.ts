import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const startedAt = new Date();
  const owner = (await c.query(`SELECT id, balance, credits FROM users WHERE role='owner' LIMIT 1`)).rows[0];
  if (!owner) { console.log("NO_OWNER"); await c.end(); return; }
  const promoMod: any = await import("../../src/lib/promo");
  console.log("PROMO_LIB_KEYS=" + Object.keys(promoMod).join(","));
  // === snapshot promo ===
  const pSnap = (await c.query(`
    SELECT id, code, discount, type, current_uses, max_uses, is_active, expires_at FROM promo_codes
    WHERE is_active = true AND (expires_at IS NULL OR expires_at > now())
    ORDER BY created_at DESC LIMIT 3
  `)).rows;
  console.log("PROMO_CANDIDATES=" + JSON.stringify(pSnap.map((p:any)=>({code:p.code,uses:`${p.current_uses}/${p.max_uses ?? "inf"}`,discount:p.discount,type:p.type}))));
  // === snapshot giveaways ===
  const gSnap = (await c.query(`
    SELECT id, title, status, participants, start_date, end_date
    FROM giveaways WHERE status='active' AND start_date <= now() AND end_date > now()
    ORDER BY end_date LIMIT 3
  `)).rows;
  console.log("GIVEAWAY_CANDIDATES=" + JSON.stringify(gSnap.map((g:any)=>({title:String(g.title).slice(0,30),parts:g.participants}))));
  let applyFn: any = null;
  let enterFn: any = null;
  try {
    applyFn = promoMod.applyPromo ?? promoMod.applyPromoCode ?? promoMod.usePromo;
    console.log("PROMO_APPLY_FUNC=" + (applyFn ? "found" : "none"));
  } catch (e: any) { console.log("PROMO_IMPORT_FAIL=" + e.message.slice(0,100)); }
  try {
    const gwMod: any = await import("../../src/lib/giveaways");
    enterFn = gwMod.enterGiveaway ?? gwMod.joinGiveaway ?? gwMod.addEntry;
    console.log("GIVEAWAY_ENTER_FUNC=" + (enterFn ? "found" : "none_in_" + Object.keys(gwMod).join(",")));
  } catch (e: any) { console.log("GIVEAWAY_IMPORT_FAIL=" + e.message.slice(0,100)); }
  // === PROMO e2e (если есть функция) ===
  let promoResult: any = null;
  if (applyFn && pSnap[0]) {
    const before = await c.query(`SELECT current_uses FROM promo_codes WHERE id=$1`, [pSnap[0].id]);
    try {
      promoResult = await applyFn(owner.id, pSnap[0].code);
      console.log("PROMO_APPLY_OK=" + Boolean(promoResult?.ok) + " DISCOUNT=" + (promoResult?.discount ?? "none") + " TYPE=" + (promoResult?.type ?? "none"));
    } catch (e: any) {
      console.log("PROMO_APPLY_ERR=" + e.message.slice(0,120));
    }
    const after = await c.query(`SELECT current_uses FROM promo_codes WHERE id=$1`, [pSnap[0].id]);
    const b = Number(before.rows[0].current_uses);
    const a = Number(after.rows[0].current_uses);
    console.log("PROMO_USES_BEFORE=" + b + " AFTER=" + a + " INCREMENTED=" + (a === b + 1));
    // restore
    await c.query(`UPDATE promo_codes SET current_uses = $2 WHERE id = $1`, [pSnap[0].id, b]);
    const restored = (await c.query(`SELECT current_uses FROM promo_codes WHERE id=$1`, [pSnap[0].id])).rows[0];
    console.log("PROMO_RESTORED=" + (Number(restored.current_uses) === b));
  }
  // === GIVEAWAY e2e (если есть функция) ===
  let gwResult: any = null;
  if (enterFn && gSnap[0]) {
    const before = Number((await c.query(`SELECT participants FROM giveaways WHERE id=$1`, [gSnap[0].id])).rows[0].participants);
    const entriesBefore = Number((await c.query(`SELECT COUNT(*)::int n FROM giveaway_entries WHERE giveaway_id=$1 AND user_id=$2`, [gSnap[0].id, owner.id])).rows[0].n);
    try {
      gwResult = await enterFn(owner.id, gSnap[0].id);
      console.log("GIVEAWAY_ENTER_OK=" + Boolean(gwResult?.ok) + " ERR=" + (gwResult?.error ?? "none"));
    } catch (e: any) {
      console.log("GIVEAWAY_ENTER_ERR=" + e.message.slice(0,120));
    }
    const entriesAfter = Number((await c.query(`SELECT COUNT(*)::int n FROM giveaway_entries WHERE giveaway_id=$1 AND user_id=$2`, [gSnap[0].id, owner.id])).rows[0].n);
    const after = Number((await c.query(`SELECT participants FROM giveaways WHERE id=$1`, [gSnap[0].id])).rows[0].participants);
    console.log("GIVEAWAY_ENTRIES_BEFORE=" + entriesBefore + " AFTER=" + entriesAfter + " PARTICIPANTS_BEFORE=" + before + " AFTER=" + after);
    // double entry should be rejected
    let doubleResult: any = null;
    try { doubleResult = await enterFn(owner.id, gSnap[0].id); } catch (e: any) { doubleResult = { error: e.message }; }
    const entriesFinal = Number((await c.query(`SELECT COUNT(*)::int n FROM giveaway_entries WHERE giveaway_id=$1 AND user_id=$2`, [gSnap[0].id, owner.id])).rows[0].n);
    console.log("GIVEAWAY_DOUBLE_REJECTED=" + (entriesFinal === entriesAfter) + " ERR=" + (doubleResult?.error ?? "none"));
    // restore
    await c.query(`DELETE FROM giveaway_entries WHERE giveaway_id=$1 AND user_id=$2 AND created_at >= $3`, [gSnap[0].id, owner.id, startedAt]);
    await c.query(`UPDATE giveaways SET participants=$2 WHERE id=$1`, [gSnap[0].id, before]);
    const restoredP = Number((await c.query(`SELECT participants FROM giveaways WHERE id=$1`, [gSnap[0].id])).rows[0].participants);
    const restoredE = Number((await c.query(`SELECT COUNT(*)::int n FROM giveaway_entries WHERE giveaway_id=$1 AND user_id=$2`, [gSnap[0].id, owner.id])).rows[0].n);
    console.log("GIVEAWAY_RESTORED=" + (restoredP === before && restoredE === entriesBefore));
  }
  const final = (await c.query(`SELECT (SELECT COUNT(*) FROM giveaway_entries)::int ge, (SELECT SUM(current_uses)::int FROM promo_codes)::int pu`)).rows[0];
  console.log("CLEANUP=" + JSON.stringify(final));
  await c.end();
}
main().catch(e => { console.error("E2E_FAIL:", e.message.slice(0, 220)); process.exit(1); });
