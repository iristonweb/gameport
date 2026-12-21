import fs from "node:fs";
const f = "app/servers/[id]/page.tsx";
let s = fs.readFileSync(f, "utf8");
const bad = "\n  catch {}\n";
const good = "\n  } catch {}\n";
const n = s.split(bad).length - 1;
if (n !== 1) { console.log("ABORT: expected exactly 1 occurrence, found " + n); process.exit(1); }
s = s.split(bad).join(good);
fs.writeFileSync(f, s, "utf8");
console.log("FIXED: missing try-block brace in " + f);
const lines = s.split(/\r?\n/);
console.log("--- context 38..54 ---");
for (let i = 37; i < 54 && i < lines.length; i++) console.log((i + 1) + ": " + lines[i]);