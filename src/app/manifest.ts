import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'GAMEPORT',
    short_name: 'GAMEPORT',
    description: 'Premium survival game portal, server monitoring and autodonate.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0D1110',
    theme_color: '#0D1110',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  }
}