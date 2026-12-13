"use client";
import { useEffect } from "react";
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GAMEPORT route error]", error);
  }, [error]);
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-[900px] flex-col items-center justify-center px-6 py-20 text-center">
      <p className="label mb-4 text-[#FF6A00]">Сбой модуля</p>
      <h1 className="font-display text-5xl font-black text-white">Что-то сломалось</h1>
      <p className="mt-4 max-w-xl text-[#9AA3AF]">
        Мы уже видим digest ошибки в логах. Попробуй обновить раздел - часто это временный сбой рендера.
      </p>
      {error.digest && (
        <p className="label mt-6 text-[#6B7268]">digest: {error.digest}</p>
      )}
      <button
        onClick={reset}
        className="mt-8 rounded-md bg-[#FF6A00] px-6 py-3 text-sm font-black text-black transition hover:bg-[#FF8A3D]"
      >
        Повторить
      </button>
    </div>
  );
}