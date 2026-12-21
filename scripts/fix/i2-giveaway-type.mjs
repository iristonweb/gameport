import fs from "node:fs";
const f = "app/giveaways/[id]/page.tsx";
if (!fs.existsSync(f)) { console.log("ABORT: file missing " + f); process.exit(1); }
const src = `import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "../../../packages/db/src/client";
import { giveaways, giveawayEntries } from "../../../packages/db/src/schema";
import { getSessionUser } from "@/lib/auth/session";
import GiveawayCard from "@/components/giveaways/GiveawayCard";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type GiveawayRow = typeof giveaways.$inferSelect;
export default async function GiveawayDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  let g: GiveawayRow | null = null;
  try {
    const rows = await db.select().from(giveaways).where(eq(giveaways.id, id)).limit(1);
    g = rows[0] ?? null;
  } catch {
    notFound();
  }
  if (!g) notFound();
  const user = await getSessionUser();
  let joined = false;
  if (user) {
    try {
      const [e] = await db
        .select({ id: giveawayEntries.id })
        .from(giveawayEntries)
        .where(and(eq(giveawayEntries.giveawayId, id), eq(giveawayEntries.userId, user.id)))
        .limit(1);
      joined = !!e;
    } catch {}
  }
  return (
    <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-6">
      <Link
        href="/giveaways"
        aria-label="Back to giveaways"
        className="label mb-6 inline-flex min-h-[44px] items-center gap-2 font-mono text-[#9AA3AF] transition hover:text-[#FF6A00]"
      >
        <ArrowLeft className="h-4 w-4" /> /giveaways
      </Link>
      <h1 className="font-display mb-6 text-4xl font-black text-white md:text-5xl">{g.title}</h1>
      <div className="gp-tilt max-w-md">
        <GiveawayCard
          g={{
            id: String(g.id),
            title: String(g.title),
            prize: String(g.prize),
            endDate: new Date(g.endDate).toISOString(),
            participants: Number(g.participants ?? 0),
            status: String(g.status ?? "active"),
            joined,
          }}
          loggedIn={!!user}
        />
      </div>
    </div>
  );
}
`;
fs.writeFileSync(f, src, "utf8");
console.log("REWROTE " + f);
console.log("type source: typeof giveaways.$inferSelect (no narrowing cast)");