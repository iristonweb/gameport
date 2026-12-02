const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><rect x="2" y="2" width="60" height="60" rx="14" fill="#0D1110" stroke="#2A3632" stroke-width="2"/><g stroke="#10B981" stroke-width="2" stroke-linecap="round"><line x1="32" y1="10" x2="32" y2="22"/><line x1="32" y1="42" x2="32" y2="54"/><line x1="10" y1="32" x2="22" y2="32"/><line x1="42" y1="32" x2="54" y2="32"/></g><circle cx="32" cy="32" r="13" fill="none" stroke="#10B981" stroke-width="2" opacity="0.85"/><rect x="25" y="25" width="14" height="14" transform="rotate(45 32 32)" fill="#F59E0B"/><circle cx="32" cy="32" r="3" fill="#0D1110"/></svg>`
export function GET() {
  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=86400',
    },
  })
}