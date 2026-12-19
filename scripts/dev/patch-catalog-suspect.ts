import { readFileSync, writeFileSync } from "node:fs";
const file = "app/api/v1.1/server/catalog/route.ts";
let src = readFileSync(file, "utf8");
// Удаляем любые ранее добавленные suspect-присваивания.
const suspectRe = /\s*suspect:\s*p\.players_suspect\s*===\s*true\s*\|\|\s*p\.players_suspect\s*===\s*"true"\s*,?/g;
src = src.replace(suspectRe, "");
// Страховка отpossible ",," после удаления.
src = src.replace(/,(\s*),/g, ",$1");
const lines = src.split(/\r?\n/);
const add = ' suspect: p.is_vip === true || p.is_vip === "true" ? (p.players_suspect === true || p.players_suspect === "true") : false,';
let inserted = false;
// Preferred anchor: is_vip alias.
for (let i = 0; i < lines.length; i++) {
  const t = lines[i].trim();
  if (t === 'is_vip: p.is_vip === true || p.is_vip === "true",') {
    lines[i] = lines[i] + add;
    inserted = true;
    break;
  }
}
// Fallback anchor: vip alias.
if (!inserted) {
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t === 'vip: p.is_vip === true || p.is_vip === "true",') {
      lines[i] = lines[i] + add;
      inserted = true;
      break;
    }
  }
}
// Last fallback: any line containing is_vip/vip mapping with p.is_vip.
if (!inserted) {
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if ((t.startsWith("is_vip:") || t.startsWith("vip:")) && t.includes("p.is_vip")) {
      lines[i] = lines[i] + add;
      inserted = true;
      break;
    }
  }
}
if (!inserted) {
  throw new Error("CATALOG_SUSPECT_ANCHOR_NOT_FOUND");
}
src = lines.join("\n");
// Финальная страховка: если вдруг в одной строке осталось два suspect - схлопываем.
src = src.replace(/(suspect:[^\n]*?)\s+suspect:[^\n]*/g, "$1");
writeFileSync(file, src, "utf8");
console.log("PATCHED_CATALOG_SUSPECT_SINGLE=true");