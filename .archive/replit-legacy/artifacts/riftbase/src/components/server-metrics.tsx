import type {
  ServerMetric,
  ServerMetricSnapshot,
} from "@workspace/api-client-react";

export function metricForServer(
  metrics: ServerMetric[] | undefined,
  slug: string,
): ServerMetric | undefined {
  return metrics?.find((metric) => metric.serverSlug === slug);
}

export function metricStateLabel(metric: ServerMetric | undefined): string {
  if (!metric) return "Нет данных";
  if (metric.state === "online") return "Онлайн";
  if (metric.reason === "not_approved") return "Не проверен";
  if (metric.reason === "unsupported_protocol") return "Нет данных";
  if (metric.reason === "not_checked_yet") return "Ожидается проверка";
  return "Нет данных";
}

export function formatCheckedAt(value: string | null | undefined): string {
  if (!value) return "Проверок пока нет";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Проверок пока нет";
  return `Проверено ${new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)}`;
}

export function ServerMetricHistoryChart({
  history,
  isLoading,
}: {
  history: ServerMetricSnapshot[] | undefined;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div className="grid h-[175px] place-items-center bg-[#f5f8f5] text-[11px] text-[#778781]">
        Загружаем историю проверок…
      </div>
    );
  }

  const points = (history ?? []).filter(
    (point) => point.available && point.onlinePlayers !== null,
  );
  if (points.length === 0) {
    return (
      <div className="grid h-[175px] place-items-center bg-[#f5f8f5] text-center">
        <div>
          <div className="mono text-[11px] text-[#62746c]">НЕТ ДАННЫХ</div>
          <div className="mt-1 text-[10px] text-[#87948e]">
            График появится после успешных проверок
          </div>
        </div>
      </div>
    );
  }

  const samples = history ?? [];
  const maxPlayers = Math.max(0, ...points.map((point) => point.onlinePlayers ?? 0));
  const scaleMaximum = Math.max(1, maxPlayers);
  const plotPoints: string[][] = [];
  let activeSegment: string[] = [];
  let previousSampleAt: number | undefined;

  samples.forEach((sample, index) => {
    if (!sample.available || sample.onlinePlayers === null) {
      if (activeSegment.length > 0) plotPoints.push(activeSegment);
      activeSegment = [];
      previousSampleAt = undefined;
      return;
    }

    const sampleAt = new Date(sample.sampledAt).getTime();
    if (
      previousSampleAt !== undefined &&
      sampleAt - previousSampleAt > 15 * 60 * 1000
    ) {
      if (activeSegment.length > 0) plotPoints.push(activeSegment);
      activeSegment = [];
    }
    const x =
      samples.length <= 1 ? 50 : (index / (samples.length - 1)) * 100;
    const y = 92 - (sample.onlinePlayers / scaleMaximum) * 78;
    activeSegment.push(`${x},${y}`);
    previousSampleAt = sampleAt;
  });
  if (activeSegment.length > 0) plotPoints.push(activeSegment);

  const firstAt = samples[0]?.sampledAt;
  const lastAt = samples.at(-1)?.sampledAt;
  const formatAxisDate = (value: string | undefined) =>
    value
      ? new Intl.DateTimeFormat("ru-RU", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date(value))
      : "—";

  return (
    <>
      <div className="relative h-[175px] w-full overflow-hidden bg-[#f5f8f5]">
        <div className="absolute inset-0 flex flex-col justify-between py-3">
          {[0, 1, 2, 3].map((line) => (
            <div
              key={line}
              className="w-full border-t border-dashed border-[#dce5df]"
            />
          ))}
        </div>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          aria-label="История проверенного онлайна"
          role="img"
        >
          {plotPoints.map((segment, index) =>
            segment.length > 1 ? (
              <polyline
                key={index}
                points={segment.join(" ")}
                fill="none"
                stroke="#348572"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            ) : (
              <circle
                key={index}
                cx={Number(segment[0]?.split(",")[0] ?? 50)}
                cy={Number(segment[0]?.split(",")[1] ?? 50)}
                r="1.5"
                fill="#348572"
                vectorEffect="non-scaling-stroke"
              />
            ),
          )}
        </svg>
        <span className="absolute left-2 top-2 mono text-[9px] text-[#71827b]">
          {maxPlayers} игроков
        </span>
        <span className="absolute bottom-2 right-2 mono text-[9px] text-[#438574]">
          {points.length} успешных проверок
        </span>
      </div>
      <div className="mt-2 flex justify-between gap-3 mono text-[8px] text-[#8a9992]">
        <span>{formatAxisDate(firstAt)}</span>
        <span>{formatAxisDate(lastAt)}</span>
      </div>
    </>
  );
}
