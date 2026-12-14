import ServersClient, { type ServerRow } from "@/components/servers/ServersClient";
import { loadCatalog } from "@/lib/catalog";
export const metadata = { title: "Мониторинг серверов - GAMEPORT", description: "Live-онлайн, пинг и история серверов DayZ, Rust, CS2 и других." };
export const dynamic = "force-dynamic";
export default async function ServersPage() {
  const { rows, error } = await loadCatalog(1000);
  return <ServersClient rows={rows as ServerRow[]} loadError={!!error && rows.length === 0} />;
}