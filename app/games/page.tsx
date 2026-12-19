import GamesClient from "@/components/games/GamesClient";
import { loadGamesCatalog } from "@/lib/games-catalog";
export const metadata = { title: "Игры - GAMEPORT", description: "Каталог игр с живыми серверами: Rust, DayZ, CS2, S.T.A.L.K.E.R. 2 и другие." };
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function GamesPage() {
  const { rows, error } = await loadGamesCatalog();
  return <GamesClient rows={rows} loadError={!!error && rows.length === 0} />;
}
