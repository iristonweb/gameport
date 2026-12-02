import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });
const jetbrains = JetBrains_Mono({ subsets: ["latin", "cyrillic"], variable: "--font-jetbrains-mono" });
export const metadata: Metadata = {
  title: "GAMEPORT | Премиум игровой портал",
  description: "Мониторинг, автодонат, розыгрыши и утилиты для твоих любимых игр.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} ${jetbrains.variable} bg-background text-text antialiased min-h-screen flex flex-col`}>
        <Header />
        <main className="flex-1 container py-8">{children}</main>
        <footer className="border-t border-border bg-surface py-6 mt-auto">
          <div className="container text-center text-sm text-muted-foreground">
            © {new Date().getFullYear()} GAMEPORT. Все права защищены. 
            <div className="mt-2 flex justify-center gap-4">
              <a href="/terms" className="hover:text-primary">Условия</a>
              <a href="/privacy" className="hover:text-primary">Конфиденциальность</a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
