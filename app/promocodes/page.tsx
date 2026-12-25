import PromoPanel from "@/components/promo/PromoPanel";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Промокоды - GAMEPORT",
  description: "Проверь промокод GAMEPORT для Premium, бустеров и услуг портала. Скидка применяется при оплате.",
};
export default function PromocodesPage() {
  return <PromoPanel />;
}