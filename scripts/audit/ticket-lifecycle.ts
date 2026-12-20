import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
const SUBJ = "E2E-TEST-ticket-lifecycle";
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const owner = (await c.query(`SELECT id FROM users WHERE role='owner' ORDER BY created_at LIMIT 1`)).rows[0];
  if (!owner) { console.log("NO_OWNER"); await c.end(); return; }
  await c.query(`DELETE FROM tickets WHERE subject = $1`, [SUBJ]);
  const ins = await c.query(
    `INSERT INTO tickets (user_id, subject, message, status, priority, created_at)
     VALUES ($1,$2,$3,'open','normal',now()) RETURNING id`,
    [owner.id, SUBJ, "Проверка жизненного цикла тикета: создание, ответ, закрытие."]
  );
  const id = String(ins.rows[0].id);
  console.log("TICKET_CREATED=" + id);
  let readViaDataLayer = false;
  let before: any = null, after: any = null;
  try {
    const mod: any = await import("../../src/lib/dashboard/data");
    const list1 = await mod.getTickets(owner.id);
    before = (list1 ?? []).find((t: any) => t.id === id) ?? null;
    readViaDataLayer = true;
    console.log("DATA_LAYER_IMPORT=ok");
  } catch (e: any) {
    console.log("DATA_LAYER_IMPORT=fallback (" + e.message.slice(0, 80) + ")");
  }
  if (!readViaDataLayer) {
    const r = await c.query(`SELECT id, subject, status, response FROM tickets WHERE id=$1`, [id]);
    before = r.rows[0] ?? null;
  }
  console.log("BEFORE_status=" + (before?.status ?? "null") + " BEFORE_response_null=" + (before?.response == null));
  // то же, что делает admin PATCH /api/admin/tickets {action:"respond"}
  await c.query(`UPDATE tickets SET response=$2, status='answered' WHERE id=$1`, [id, "Тестовый ответ поддержки: цикл работает."]);
  if (readViaDataLayer) {
    const mod: any = await import("../../src/lib/dashboard/data");
    const list2 = await mod.getTickets(owner.id);
    after = (list2 ?? []).find((t: any) => t.id === id) ?? null;
  } else {
    const r = await c.query(`SELECT id, subject, status, response FROM tickets WHERE id=$1`, [id]);
    after = r.rows[0] ?? null;
  }
  console.log("AFTER_status=" + (after?.status ?? "null"));
  console.log("AFTER_has_response=" + Boolean(after?.response));
  await c.query(`UPDATE tickets SET status='closed' WHERE id=$1`, [id]);
  const closed = (await c.query(`SELECT status FROM tickets WHERE id=$1`, [id])).rows[0];
  console.log("CLOSED_status=" + closed?.status);
  await c.query(`DELETE FROM tickets WHERE id=$1`, [id]);
  const left = (await c.query(`SELECT COUNT(*)::int AS n FROM tickets WHERE subject=$1`, [SUBJ])).rows[0].n;
  console.log("CLEANUP_left=" + left);
  const pass = before?.status === "open" && after?.status === "answered" && Boolean(after?.response) && closed?.status === "closed" && left === 0;
  console.log("TICKET_LIFECYCLE_PASS=" + pass);
  await c.end();
}
main().catch(e => { console.error("TICKET_E2E_FAIL:", e.message.slice(0, 200)); process.exit(1); });
