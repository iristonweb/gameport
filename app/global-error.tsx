"use client";
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ru">
      <body className="bg-[#0A0A0B] text-white">
        <div className="mx-auto flex min-h-screen max-w-[900px] flex-col items-center justify-center px-6 py-20 text-center">
          <p className="label mb-4 text-[#FF6A00]">Критический сбой</p>
          <h1 className="font-display text-6xl font-black text-white">Портал не отрисовался</h1>
          <p className="mt-4 max-w-xl text-[#9AA3AF]">
            Это production Server Component error. Digest ниже помогает найти точное место в логах Vercel.
          </p>
          {error.digest && (
            <p className="label mt-6 text-[#9A9186]">digest: {error.digest}</p>
          )}
          <button
            onClick={reset}
            className="mt-8 rounded-md bg-[#FF6A00] px-6 py-3 text-sm font-black text-black transition hover:bg-[#FF8A3D]"
          >
            Перезапустить
          </button>
        </div>
      </body>
    </html>
  );
}