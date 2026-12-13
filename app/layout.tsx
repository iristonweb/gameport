import PublicAuthNotice from "@/components/auth/PublicAuthNotice"; // GAMEPORT-AUTH-NOTICE-v1
import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/PwaRegister";
import PwaInstallPrompt from "@/components/PwaInstallPrompt";
import { Inter, Oswald, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-sans", display: "swap" });
const oswald = Oswald({ subsets: ["latin", "cyrillic"], weight: ["500", "600", "700"], variable: "--font-display", display: "swap" });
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
    <html lang="ru" suppressHydrationWarning>
      <body className={`${inter.variable} ${oswald.variable} ${mono.variable} font-sans antialiased`}>
        <SiteHeader user={user} />
        <PublicAuthNotice />{/* GAMEPORT-AUTH-NOTICE-v1 */}
          <main>{children}</main>
        <PwaRegister />
        <PwaInstallPrompt />
        <SiteFooter />
      </body>
    </html>
  );
}