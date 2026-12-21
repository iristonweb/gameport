import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i3-close");
fs.mkdirSync(BK, { recursive: true });
const P = p => path.join(R, p);
function used(needle){
  const hits = [];
  const walk = d => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== "node_modules") walk(f); }
      else if (/\.(ts|tsx|mjs|cjs)$/.test(e.name) && fs.readFileSync(f, "utf8").includes(needle)) {
        hits.push(path.relative(R, f).replace(/\\/g, "/"));
      }
    }
  };
  ["app","src","lib","components","packages","workers","tests","e2e"].forEach(r => walk(P(r)));
  return hits;
}
const target = "src/lib/auth.ts";
const refs = used('from "@/lib/auth"').filter(f => f !== target);
if (refs.length) {
  console.log("ABORT: still imported by " + refs.join(", "));
  process.exit(1);
}
if (!fs.existsSync(P(target))) { console.log("already removed: " + target); }
else {
  fs.copyFileSync(P(target), path.join(BK, "src_lib_auth.ts.bak"));
  fs.unlinkSync(P(target));
  console.log("DELETED " + target + " (unconditional admin mock provider)");
}