import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin", "cyrillic"],
  variable: "--font-space-grotesk",
  display: "swap",
});
const jetbrains = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-jetbrains",
  display: "swap",
});
export const metadata: Metadata = {
  title: "GAMEPORT - Премиум мониторинг игровых серверов",
  description: "Survival-мониторинг №1: DayZ, Rust, CS2, STALKER 2. 1000+ серверов, live online, автодонат.",
  keywords: ["мониторинг серверов", "dayz", "rust", "cs2", "stalker 2", "pve", "pvp"],
  authors: [{ name: "GAMEPORT" }],
  openGraph: {
    title: "GAMEPORT - Премиум мониторинг игровых серверов",
    description: "Survival-мониторинг №1: DayZ, Rust, CS2, STALKER 2",
    siteName: "GAMEPORT",
    locale: "ru_RU",
    type: "website",
  },
};
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" className="dark" suppressHydrationWarning>
      <body
        className={`${spaceGrotesk.variable} ${jetbrains.variable} font-sans min-h-screen bg-survival-slate text-foreground antialiased`}
      >
        <div className="relative flex min-h-screen flex-col">
          <main className="flex-1">{children}</main>
        </div>
      </body>
    </html>
  );
}
