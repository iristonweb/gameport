import fs from "node:fs"; import path from "node:path";
function loadEnv(){for(const r of [process.cwd(),path.resolve("..")])for(const f of [".env.local",".env"]){const p=path.join(r,f);if(!fs.existsSync(p))continue;for(const l of fs.readFileSync(p,"utf8").split(/\r?\n/)){const t=l.trim();if(!t||t[0]==="#")continue;const e=t.indexOf("=");if(e<=0)continue;const k=t.slice(0,e).trim();let v=t.slice(e+1).trim();if((v[0]==='"'&&v.slice(-1)==='"')||(v[0]==="'"&&v.slice(-1)==="'"))v=v.slice(1,-1);if(!(k in process.env))process.env[k]=v;}}}
loadEnv();
const {eq}=await import("drizzle-orm");
const {db}=await import("../packages/db/src/client.ts");
const s=await import("../packages/db/src/schema/index.ts");
const [row]=await db.select({userId:s.localAccounts.userId,email:s.localAccounts.email,username:s.localAccounts.username}).from(s.localAccounts).where(eq(s.localAccounts.username,"iristonweb")).limit(1);
const [u]=row?await db.select({id:s.users.id,steamId:s.users.steamId,role:s.users.role,email:s.users.email}).from(s.users).where(eq(s.users.id,row.userId)).limit(1):[null];
const host=(process.env.DATABASE_URL||"").replace(/^.*?:\/\//,"").replace(/^.*?@/,"").split("?")[0];
console.log(JSON.stringify({dbHost:host,local:row??null,linkedUser:u??null},null,2));