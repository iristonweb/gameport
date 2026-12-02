import type { Metadata } from 'next'
import { dmMono, manrope, oswald } from '@/lib/fonts'
import './globals.css'
export const metadata: Metadata = {
  title: 'GAMEPORT',
  description: 'Premium survival game portal, server monitoring, autodonate and API infrastructure.',
}
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="ru"
      className={`${oswald.variable} ${manrope.variable} ${dmMono.variable}`}
    >
      <body className="grain relative min-h-screen overflow-x-hidden bg-[#0D1110] text-[#F8FAFC] antialiased">
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  )
}