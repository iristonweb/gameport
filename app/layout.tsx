import PublicAuthNotice from "@/components/auth/PublicAuthNotice"; // GAMEPORT-AUTH-NOTICE-v1
import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/PwaRegister";
import PwaInstallPrompt from "@/components/PwaInstallPrompt";
import { Manrope, Unbounded, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { ImmersiveLayer } from "@/components/layout/ImmersiveLayer";
const inter = Manrope({ subsets: ["latin", "cyrillic"], variable: "--font-sans", display: "swap", fallback: ["ui-sans-serif", "system-ui", "sans-serif"] });
const oswald = Unbounded({ subsets: ["latin", "cyrillic"], weight: ["500", "700", "900"], variable: "--font-display", display: "swap", fallback: ["ui-sans-serif", "sans-serif"] });
const mono = JetBrains_Mono({ subsets: ["latin", "cyrillic"], variable: "--font-mono", display: "swap" });
export const metadata: Metadata = {
  title: "GAMEPORT - Найди свою точку сбора",
  description: "Мониторинг игровых серверов: DayZ, Rust, CS2, STALKER 2. Проверенные сообщества, live-онлайн, автодонат.",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0A0A0B",
};
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCheckedSessionUser();
  return (
    <html lang="ru" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} ${oswald.variable} ${mono.variable} font-sans antialiased`}>
        <SiteHeader user={user} />
        <PublicAuthNotice />{/* GAMEPORT-AUTH-NOTICE-v1 */}
          <main><ImmersiveLayer />
      {children}</main>
        <PwaRegister />
        <PwaInstallPrompt />
        <SiteFooter />
      </body>
    </html>
  );
}