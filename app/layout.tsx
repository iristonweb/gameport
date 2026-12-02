import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-sans",
  display: "swap",
});
const jetbrains = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-mono",
  display: "swap",
});
export const metadata: Metadata = {
  title: "GAMEPORT - Премиум мониторинг игровых серверов",
  description: "Survival-мониторинг №1: DayZ, Rust, CS2, STALKER 2",
  keywords: ["мониторинг серверов", "dayz", "rust", "cs2", "stalker 2"],
  openGraph: {
    title: "GAMEPORT - Премиум мониторинг игровых серверов",
    siteName: "GAMEPORT",
    locale: "ru_RU",
    type: "website",
  },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" className="dark" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${jetbrains.variable} font-sans min-h-screen bg-[#0D1110] text-foreground antialiased`}
      >
        <div className="relative flex min-h-screen flex-col">
          <main className="flex-1">{children}</main>
        </div>
      </body>
    </html>
  );
}
