type Props = { src?: string | null; name?: string | null; size?: number; ring?: "none" | "pro" | "vip" | "admin" };
const RING: Record<string, string> = {
  none: "ring-1 ring-white/10",
  pro: "ring-2 ring-[#10B981]/60",
  vip: "ring-2 ring-[#F59E0B]/70",
  admin: "ring-2 ring-[#FF6A00]/80",
};
function initials(name?: string | null) {
  const t = (name || "?").trim();
  const parts = t.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
export default function Avatar({ src, name, size = 44, ring = "none" }: Props) {
  const s = { width: size, height: size };
  if (src) {
    return (
      <img src={src} alt={name || "avatar"} style={s}
        className={"shrink-0 rounded-full object-cover " + (RING[ring] || RING.none)} loading="lazy" />
    );
  }
  return (
    <div style={{ ...s, fontSize: Math.round(size * 0.4) }}
      className={"grid shrink-0 place-items-center rounded-full bg-[#16241C] font-display font-black text-[#C9F24D] " + (RING[ring] || RING.none)}>
      {initials(name)}
    </div>
  );
}