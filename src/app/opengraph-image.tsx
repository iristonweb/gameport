import { ImageResponse } from 'next/og'
export const runtime = 'edge'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 64,
          background: 'linear-gradient(135deg, #0D1110 0%, #141A18 60%, #1B2320 100%)',
          color: '#F8FAFC',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              border: '2px solid #10B981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#0D1110',
            }}
          >
            <div style={{ width: 22, height: 22, background: '#F59E0B', transform: 'rotate(45deg)' }} />
          </div>
          <div style={{ fontSize: 28, letterSpacing: 6, color: '#10B981', fontWeight: 700 }}>
            GAMEPORT
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>
            Survival game portal
          </div>
          <div style={{ fontSize: 34, color: '#94A3B8', fontWeight: 500 }}>
            Мониторинг серверов · Автодонат · API v1.1
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ height: 4, width: 120, background: '#10B981', borderRadius: 2 }} />
          <div style={{ height: 4, width: 40, background: '#F59E0B', borderRadius: 2 }} />
          <div style={{ fontSize: 22, color: '#64748B', marginLeft: 12 }}>
            DayZ · Rust · CS2 · Minecraft · SCUM · Arma 3 · Valheim
          </div>
        </div>
      </div>
    ),
    { ...size }
  )
}