import fs from "node:fs";
const p = ".gitignore";
let s = fs.readFileSync(p, "utf8");
if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
const lines = s.split(/\r?\n/);
let changed = 0;
const out = lines.map(line => {
  const t = line.trim();
  if (t === "lib/" || t === "lib") { changed++; return "/lib/"; }
  if (t === "components/" || t === "components") { changed++; return "/components/"; }
  return line;
});
fs.writeFileSync(p, out.join("\n"), "utf8");
console.log("gitignore_rules_rescoped_to_root=" + changed);