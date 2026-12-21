import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i1-core");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const rd = p => fs.readFileSync(path.join(R, p), "utf8");
const wr = (p, s) => fs.writeFileSync(path.join(R, p), s, "utf8");
function bk(p){ const f=path.join(R,p); if(!fs.existsSync(f))return; const d=path.join(BK,p.replace(/[\\/:*?"<>|[\]]/g,"_")); fs.mkdirSync(path.dirname(d),{recursive:true}); fs.copyFileSync(f,d); }
const done=[], warn=[];
const CSS = `@tailwind base;
@tailwind components;
@tailwind utilities;
/* GAMEPORT tokens: deep black + orange. Do not add new hues. */
:root{
  color-scheme:dark;
  --ink:#0A0A0B; --coal:#121214; --panel:#17171A; --raised:#1F1F23; --sunken:#0F1113;
  --ember:#FF6A00; --ember-hi:#FF8A3D; --ember-deep:#B34A00; --amber:#FFB020;
  --paper:#F5F6F7; --soft:#C7CDD6; --steel:#9AA3AF; --dim:#6B7268;
  --line:rgba(255,255,255,.08); --line-strong:rgba(255,255,255,.14); --line-ember:rgba(255,106,0,.40);
  --danger:#FF4D4D;
  --radius:.75rem;
  --background:240 5% 4%; --foreground:210 9% 96%;
  --card:240 6% 10%; --card-foreground:210 9% 96%;
  --popover:240 6% 10%; --popover-foreground:210 9% 96%;
  --primary:25 100% 50%; --primary-foreground:240 5% 4%;
  --secondary:240 6% 14%; --secondary-foreground:210 9% 96%;
  --muted:240 6% 14%; --muted-foreground:214 12% 65%;
  --accent:240 6% 14%; --accent-foreground:210 9% 96%;
  --destructive:0 100% 65%; --destructive-foreground:240 5% 4%;
  --border:240 6% 16%; --input:240 6% 16%; --ring:25 100% 50%;
  --gp-safe-top:env(safe-area-inset-top,0px); --gp-safe-right:env(safe-area-inset-right,0px);
  --gp-safe-bottom:env(safe-area-inset-bottom,0px); --gp-safe-left:env(safe-area-inset-left,0px);
  --gp-rail:76px;
}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{background:var(--ink);color:var(--paper);overflow-x:hidden;min-height:100dvh;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
@supports not (height:100dvh){body{min-height:100vh}}
::selection{background:var(--ember);color:var(--ink)}
*{scrollbar-width:thin;scrollbar-color:var(--raised) var(--coal)}
*::-webkit-scrollbar{width:10px;height:10px}
*::-webkit-scrollbar-track{background:var(--coal)}
*::-webkit-scrollbar-thumb{background:var(--raised);border-radius:8px;border:2px solid var(--coal)}
*::-webkit-scrollbar-thumb:hover{background:var(--ember)}
*::-webkit-scrollbar-corner{background:var(--coal)}
:focus-visible{outline:2px solid var(--ember);outline-offset:2px;border-radius:4px}
img,video,canvas,svg,pre,code{max-width:100%}
pre{overflow-x:auto;-webkit-overflow-scrolling:touch}
a,button,input,select,textarea,summary,[role="button"]{touch-action:manipulation}
*{-webkit-tap-highlight-color:transparent}
.font-mono{font-variant-numeric:tabular-nums}
/* legacy surface bridge: keeps old light classes on-brand. removed in I2 */
.bg-white,.bg-\\[white\\]{background-color:var(--coal)!important}
.bg-white\\/50,.bg-\\[white\\]\\/50,.bg-\\[white\\]\\/60{background-color:rgba(18,18,20,.6)!important}
.bg-\\[white\\]\\/5,.bg-\\[white\\]\\/8{background-color:rgba(255,255,255,.05)!important}
.bg-\\[white\\]\\/10,.bg-\\[white\\]\\/20{background-color:rgba(255,255,255,.1)!important}
.hover\\:bg-white:hover,.hover\\:bg-\\[white\\]:hover{background-color:rgba(255,255,255,.08)!important}
.text-\\[\\#6B7268\\]{color:var(--steel)}
.text-\\[\\#2A312B\\]{color:var(--soft)}
.text-\\[\\#B45309\\]{color:var(--amber)}
.text-\\[\\#F59E0B\\]{color:var(--amber)}
.bg-\\[\\#F59E0B\\]{background-color:var(--amber)}
.border-\\[\\#F59E0B\\]{border-color:rgba(255,176,32,.4)}
.bg-\\[\\#FF6A00\\]{color:var(--ink)}
.hover\\:bg-\\[\\#FF6A00\\]:hover{background-color:var(--ember-hi)}
.hover\\:bg-\\[\\#059669\\]:hover,.hover\\:bg-\\[\\#d8ff5e\\]:hover{background-color:var(--ember-hi)}
.hover\\:text-\\[\\#0D1110\\]:hover{color:var(--ember)}
.focus\\:border-\\[\\#0D1110\\]:focus{border-color:var(--ember)}
.hover\\:border-\\[\\#0D1110\\]:hover{border-color:var(--line-ember)}
.border-red-300{border-color:rgba(255,77,77,.4)}
.text-red-700{color:var(--danger)}
.hover\\:bg-red-50:hover{background-color:rgba(255,77,77,.1)}
/* utilities */
.label{text-transform:uppercase;letter-spacing:.16em;font-size:11px;font-weight:700;color:var(--steel)}
.hairline{border-bottom:0;background:linear-gradient(90deg,rgba(255,106,0,.55),rgba(255,255,255,.07) 55%,transparent) bottom/100% 1px no-repeat;padding-bottom:12px}
.card-shadow{box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 16px 40px -20px rgba(0,0,0,.65)}
.lift{transition:transform .45s cubic-bezier(.22,1,.36,1),box-shadow .45s cubic-bezier(.22,1,.36,1),border-color .3s ease}
.lift:hover{transform:translateY(-6px);border-color:var(--line-ember);box-shadow:0 24px 48px -24px rgba(0,0,0,.7),0 0 0 1px rgba(255,106,0,.15),0 8px 32px -12px rgba(255,106,0,.25)}
.shine{position:relative;overflow:hidden}
.shine::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.09) 50%,transparent 60%);transform:translateX(-120%);transition:transform .8s ease;pointer-events:none}
.shine:hover::after{transform:translateX(120%)}
.reveal{opacity:0;transform:translateY(26px);transition:opacity .7s cubic-bezier(.2,.7,.2,1),transform .7s cubic-bezier(.2,.7,.2,1)}
.reveal.is-in{opacity:1;transform:none}
.marquee{overflow:hidden;white-space:nowrap}
.marquee-track{display:inline-block;animation:gp-marquee 28s linear infinite}
.marquee:hover .marquee-track{animation-play-state:paused}
@keyframes gp-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.live-dot{position:relative}
.live-dot::after{content:"";position:absolute;inset:-4px;border-radius:9999px;border:1px solid currentColor;opacity:.6;animation:gp-ping 1.6s cubic-bezier(0,0,.2,1) infinite}
@keyframes gp-ping{0%{transform:scale(.6);opacity:.7}80%,100%{transform:scale(1.6);opacity:0}}
/* immersion */
.gp-grain{position:relative;isolation:isolate}
.gp-grain::before{content:"";position:absolute;inset:0;z-index:-1;background-image:url("/textures/grain.svg");background-size:180px 180px;opacity:.05;mix-blend-mode:overlay;pointer-events:none}
.gp-aurora{position:relative;isolation:isolate;overflow:hidden}
.gp-aurora::before{content:"";position:absolute;inset:-30%;z-index:-1;background:radial-gradient(38% 44% at 18% 22%,rgba(255,106,0,.22),transparent 62%),radial-gradient(32% 38% at 82% 18%,rgba(255,176,32,.14),transparent 60%),radial-gradient(46% 50% at 62% 88%,rgba(179,74,0,.18),transparent 66%);filter:blur(30px);animation:gp-drift 26s ease-in-out infinite alternate;pointer-events:none}
@keyframes gp-drift{0%{transform:translate3d(-2%,-1%,0) scale(1)}50%{transform:translate3d(3%,2%,0) scale(1.08)}100%{transform:translate3d(-1%,3%,0) scale(1.03)}}
.gp-glow{box-shadow:0 0 0 1px rgba(255,106,0,.25),0 12px 48px -16px rgba(255,106,0,.45)}
.gp-tilt{transition:transform .35s cubic-bezier(.22,1,.36,1),box-shadow .35s ease;transform-style:preserve-3d}
.gp-tilt:hover{transform:perspective(900px) rotateX(2.5deg) rotateY(-3deg) translateY(-4px);box-shadow:-14px 22px 48px -22px rgba(0,0,0,.8),0 0 0 1px rgba(255,106,0,.2)}
.gp-shimmer{position:relative;overflow:hidden;background:var(--panel)}
.gp-shimmer::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.07),transparent);transform:translateX(-100%);animation:gp-shimmer 1.5s infinite}
@keyframes gp-shimmer{to{transform:translateX(100%)}}
.gp-num{font-variant-numeric:tabular-nums}
.gp-scroll-x{overflow-x:auto;-webkit-overflow-scrolling:touch}
.gp-hide-scrollbar{scrollbar-width:none;-ms-overflow-style:none}
.gp-hide-scrollbar::-webkit-scrollbar{display:none}
.gp-drawer{padding-top:calc(4.5rem + var(--gp-safe-top));padding-bottom:calc(1rem + var(--gp-safe-bottom))}
.gp-safe-top{padding-top:var(--gp-safe-top)}
.gp-safe-bottom{padding-bottom:var(--gp-safe-bottom)}
/* living hero: aurora behind content, grain film above art */
[data-home="1"] > section:first-child::before{content:"";position:absolute;inset:-25%;pointer-events:none;background:radial-gradient(38% 44% at 20% 25%,rgba(255,106,0,.20),transparent 62%),radial-gradient(34% 40% at 78% 20%,rgba(255,176,32,.12),transparent 60%);filter:blur(28px);animation:gp-drift 24s ease-in-out infinite alternate}
[data-home="1"] > section:first-child::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:url("/textures/grain.svg");background-size:180px 180px;opacity:.06;mix-blend-mode:overlay}
@media (min-width:1024px){body{padding-left:var(--gp-rail);transition:padding-left .24s cubic-bezier(.4,0,.2,1)}}
@media (max-width:1023.98px){body>main{padding-top:56px}body{padding-bottom:calc(.5rem + var(--gp-safe-bottom))}}
@media (max-width:767px){
  table{display:block;width:100%;overflow-x:auto;white-space:nowrap;-webkit-overflow-scrolling:touch}
  div:has(> table){overflow-x:auto;-webkit-overflow-scrolling:touch}
}
@media (pointer:coarse){
  button,[role="button"],input,select,textarea{min-height:44px}
  input,select,textarea{font-size:16px!important}
}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
  .lift:hover,.gp-tilt:hover{transform:none}
}
`;
const TW = `import type { Config } from "tailwindcss";
export default {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "2rem", screens: { "2xl": "1400px" } },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        brand: {
          ink: "#0A0A0B", coal: "#121214", panel: "#17171A", raised: "#1F1F23", sunken: "#0F1113",
          ember: "#FF6A00", emberHi: "#FF8A3D", emberDeep: "#B34A00", amber: "#FFB020",
          paper: "#F5F6F7", soft: "#C7CDD6", steel: "#9AA3AF", dim: "#6B7268", danger: "#FF4D4D",
        },
        survival: { slate: "#0A0A0B", emerald: "#FF6A00", amber: "#FFB020", pine: "#17171A", moss: "#1F1F23" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "ui-sans-serif", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 2px)", sm: "calc(var(--radius) - 4px)" },
      keyframes: {
        "pulse-glow": { "0%, 100%": { opacity: "1" }, "50%": { opacity: "0.6" } },
        "slide-up": { from: { transform: "translateY(20px)", opacity: "0" }, to: { transform: "translateY(0)", opacity: "1" } },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "count-in": { from: { transform: "translateY(6px)", opacity: "0" }, to: { transform: "translateY(0)", opacity: "1" } },
      },
      animation: {
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
        "slide-up": "slide-up 0.6s ease-out",
        "fade-in": "fade-in 0.4s ease-out",
        "count-in": "count-in 0.35s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
`;
bk("app/globals.css"); wr("app/globals.css", CSS); done.push("globals.css rewritten: radius+shadcn tokens, mobile hacks removed, immersion added");
bk("tailwind.config.ts"); wr("tailwind.config.ts", TW); done.push("tailwind.config.ts rewritten: font vars aligned, brand palette");
const LP = "app/layout.tsx";
bk(LP);
let L = nobom(rd(LP));
const reps = [
  ['import { Inter, Oswald, JetBrains_Mono } from "next/font/google";', 'import { Manrope, Unbounded, JetBrains_Mono } from "next/font/google";'],
  ['const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-sans", display: "swap" });', 'const inter = Manrope({ subsets: ["latin", "cyrillic"], variable: "--font-sans", display: "swap", fallback: ["ui-sans-serif", "system-ui", "sans-serif"] });'],
  ['const oswald = Oswald({ subsets: ["latin", "cyrillic"], weight: ["500", "600", "700"], variable: "--font-display", display: "swap" });', 'const oswald = Unbounded({ subsets: ["latin", "cyrillic"], weight: ["500", "700", "900"], variable: "--font-display", display: "swap", fallback: ["ui-sans-serif", "sans-serif"] });'],
  ['<html lang="ru" suppressHydrationWarning>', '<html lang="ru" className="dark" suppressHydrationWarning>'],
];
for (const [a, b] of reps) { if (L.includes(a)) { L = L.split(a).join(b); } else { warn.push("layout.tsx pattern not found: " + a.slice(0, 50)); } }
wr(LP, L); done.push("layout.tsx: Manrope/Unbounded via next/font, html.dark");
console.log("\n=== APPLIED ===");
done.forEach(x => console.log("  OK  " + x));
if (warn.length) { console.log("\n=== WARNINGS ==="); warn.forEach(x => console.log("  !!  " + x)); }
console.log("\nbackups: .gameport-backups/i1-core\n");