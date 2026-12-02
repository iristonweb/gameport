import { neon } from "@neondatabase/serverless";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

async function main() {
  const sql = neon(process.env.DATABASE_URL!);

  await sql.unsafe(`
    UPDATE wipes
    SET description = CASE
      WHEN type = 'full' THEN 'Полный вайп: карта, прогресс, базы, предметы'
      ELSE 'Вайп карты: прогресс и предметы сохраняются'
    END
  `);

  const rows: any[] = await sql.unsafe(
    "SELECT count(*)::int AS count FROM wipes"
  );

  console.log(`✅ Wipes copy fixed: ${rows[0]?.count ?? 0}`);
}

main().catch((e) => {
  console.error("❌ Fix wipes failed:", e);
  process.exit(1);
});
