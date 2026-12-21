import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i5-fix");
fs.mkdirSync(BK, { recursive: true });
const P = p => path.join(R, p);
const out = [], warn = [];
function bk(p){ const d = path.join(BK, p.replace(/[\\/:*?"<>|[\]]/g, "_")); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(P(p), d); }
function edit(file, pairs) {
  if (!fs.existsSync(P(file))) { warn.push("missing " + file); return; }
  bk(file);
  let s = fs.readFileSync(P(file), "utf8");
  if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
  let n = 0;
  for (const [a, b] of pairs) {
    const hits = s.split(a).length - 1;
    if (hits !== 1) { warn.push(file + " :: expected 1 hit, got " + hits + " :: " + a.slice(0, 70)); continue; }
    s = s.split(a).join(b); n += hits;
  }
  fs.writeFileSync(P(file), s, "utf8");
  out.push(file + "  (" + n + ")");
}
edit("tests/unit/rating.test.ts", [
  ['from "../src/lib/rating"', 'from "../../src/lib/rating"'],
]);
edit("app/servers/[id]/shop/page.tsx", [
  ["const rub = num(p.price_rub) / 100;", "const rub = num(p.price_rub);"],
]);
edit("app/api/v1.1/shop/checkout/route.ts", [
  ["    cart.push({ productId: p.id, quantity: i.quantity, price, name: p.name });",
   "    // shop_products.price_rub is RUBLES; payment provider expects kopecks.\n    cart.push({ productId: p.id, quantity: i.quantity, price: Math.round(price * 100), name: p.name });"],
]);
edit("app/dashboard/shop/page.tsx", [
  ["priceRub: Math.round(Number(form.price) * 100)", "priceRub: Math.round(Number(form.price))"],
  ["(Number(p.priceRub ?? 0) / 100).toFixed(0)", "Number(p.priceRub ?? 0).toFixed(0)"],
]);
console.log("\n=== APPLIED ===");
out.forEach(x => console.log("  OK  " + x));
if (warn.length) { console.log("\n=== WARNINGS ==="); warn.forEach(x => console.log("  !!  " + x)); }
console.log("\nPRICE UNITS: shop_products.price_rub = RUB | payments.amount = kopecks | conversion only in checkout\n");