export const dynamic = 'force-dynamic'
type Check = {
  label: string
  ok: boolean
  note: string
}
function statusLabel(ok: boolean): string {
  return ok ? 'READY' : 'WAITING'
}
function statusClass(ok: boolean): string {
  return ok
    ? 'border border-[#10B981]/35 bg-[#10B981]/12 text-[#10B981]'
    : 'border border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#F59E0B]'
}
export default function GameportDeploymentPage() {
  const databaseReady = Boolean(process.env.DATABASE_URL && process.env.DIRECT_URL)
  const authReady = Boolean(process.env.AUTH_SECRET)
  const redisReady = Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  )
  const workerReady = Boolean(process.env.WORKER_SHARED_SECRET)
  const webhookReady = Boolean(process.env.WEBHOOK_HMAC_SECRET)
  const rconReady = Boolean(process.env.RCON_ENCRYPTION_KEY)
  const checks: Check[] = [
    {
      label: 'Web runtime',
      ok: true,
      note: 'Next.js App Router is active on Vercel.',
    },
    {
      label: 'Supabase / PostgreSQL',
      ok: databaseReady,
      note: 'DATABASE_URL and DIRECT_URL are required for monitoring, shop and billing.',
    },
    {
      label: 'Auth.js core',
      ok: authReady,
      note: 'AUTH_SECRET enables Steam, Discord, VK and session signing.',
    },
    {
      label: 'Rate limiter',
      ok: redisReady,
      note: 'Upstash Redis protects votes, API v1.1 and shop operations.',
    },
    {
      label: 'GameDev worker',
      ok: workerReady,
      note: 'Separate worker will run gamedig A2S polling and RCON fulfillment.',
    },
    {
      label: 'Webhook security',
      ok: webhookReady,
      note: 'HMAC-SHA256 signatures protect payment and fulfillment callbacks.',
    },
    {
      label: 'RCON encryption',
      ok: rconReady,
      note: 'RCON credentials are stored encrypted and never exposed to clients.',
    },
  ]
  const readyCount = checks.filter((check) => check.ok).length
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-10 px-6 py-16">
      <header className="border-b border-[#2A3632] pb-8">
        <div className="flex flex-wrap items-center gap-4">
          <div className="size-11 rounded-sm border border-[#2A3632] bg-[#1B2320]" />
          <div>
            <h1 className="gp-display text-3xl font-semibold text-[#F8FAFC] sm:text-4xl">
              GAMEPORT
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Survival portal core · Vercel deployment · Supabase ready
            </p>
          </div>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-md border border-[#2A3632] bg-[#1B2320] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#64748B]">
              Infrastructure
            </p>
            <p className="gp-mono mt-3 text-2xl text-[#10B981]">
              {readyCount}/{checks.length}
            </p>
            <p className="mt-2 text-xs text-[#94A3B8]">
              Active subsystems
            </p>
          </div>
          <div className="rounded-md border border-[#2A3632] bg-[#1B2320] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#64748B]">
              Target
            </p>
            <p className="gp-mono mt-3 text-2xl text-[#F59E0B]">
              Vercel
            </p>
            <p className="mt-2 text-xs text-[#94A3B8]">
              apps/web is the public portal boundary
            </p>
          </div>
          <div className="rounded-md border border-[#2A3632] bg-[#1B2320] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#64748B]">
              Data layer
            </p>
            <p className="gp-mono mt-3 text-2xl text-[#38BDF8]">
              Drizzle
            </p>
            <p className="mt-2 text-xs text-[#94A3B8]">
              packages/db is prepared for PostgreSQL migrations
            </p>
          </div>
        </div>
      </header>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {checks.map((check) => (
          <article
            key={check.label}
            className="rounded-md border border-[#2A3632] bg-[#1B2320] p-5 transition-colors hover:border-[#3A4A44]"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                {check.label}
              </h2>
              <span
                className={`gp-mono rounded-sm px-2 py-1 text-[10px] font-semibold ${statusClass(
                  check.ok,
                )}`}
              >
                {statusLabel(check.ok)}
              </span>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[#94A3B8]">
              {check.note}
            </p>
          </article>
        ))}
      </section>
      <section className="rounded-md border border-[#2A3632] bg-[#141A18] p-6">
        <h2 className="gp-display text-lg text-[#F8FAFC]">
          Operational endpoint
        </h2>
        <p className="mt-3 text-sm text-[#94A3B8]">
          The health API returns non-sensitive runtime status for deployment verification.
        </p>
        <a
          href="/api/health"
          className="gp-mono mt-5 inline-flex items-center justify-center rounded-sm border border-[#10B981]/40 bg-[#10B981]/12 px-4 py-2 text-xs font-semibold text-[#10B981] transition-colors hover:bg-[#059669]/20 hover:text-[#F8FAFC]"
        >
          OPEN /api/health
        </a>
      </section>
      <footer className="mt-auto border-t border-[#2A3632] pt-6 text-xs text-[#64748B]">
        <p>
          GAMEPORT core · no Replit artifacts · no template routes · no dead links
        </p>
      </footer>
    </main>
  )
}