import type { Metadata, Viewport } from 'next'
import { dmMono, manrope, oswald } from '@/lib/fonts'
import './globals.css'
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://gameport-brown.vercel.app'),
  title: { default: 'GAMEPORT', template: '%s · GAMEPORT' },
  description: 'Premium survival game portal: мониторинг серверов, автодонат, вайпы, розыгрыши и API v1.1.',
  manifest: '/manifest.webmanifest',
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }] },
  openGraph: {
    title: 'GAMEPORT',
    description: 'Premium survival game portal.',
    type: 'website',
    siteName: 'GAMEPORT',
  },
  twitter: { card: 'summary_large_image', title: 'GAMEPORT' },
}
export const viewport: Viewport = {
  themeColor: '#0D1110',
  width: 'device-width',
  initialScale: 1,
}
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" className={`${oswald.variable} ${manrope.variable} ${dmMono.variable}`}>
      <body className="grain relative min-h-screen overflow-x-hidden bg-[#0D1110] text-[#F8FAFC] antialiased">
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  )
}