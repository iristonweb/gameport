import ServersClient from "@/components/servers/ServersClient";
import { loadCatalog, type CatalogRow } from "@/lib/catalog";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = {
  title: "Серверы - GAMEPORT",
  description: "Живой каталог игровых серверов: онлайн, пинг, голоса и рейтинг.",
};
export default async function ServersPage() {
  let rows: CatalogRow[] = [];
  let error: string | null = null;
  try {
    const res = await loadCatalog(500);
    rows = res.rows;
    error = res.error;
  } catch (e: any) {
    error = String(e?.message ?? e);
  }
  return (
    <div data-servers-page="1">
      <ServersClient rows={rows} loadError={!!error && rows.length === 0} />
    </div>
  );
}
