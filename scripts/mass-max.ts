import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import { sql, inArray } from "drizzle-orm";
import { db } from "../packages/db/src/client";
import { games, servers, serverStatusSnapshots } from "../packages/db/src/schema";
const G: [string, string, number, "survival" | "fps" | "mmo" | "sandbox" | "strategy" | "rpg", boolean][] = [
 ["rust","Rust",252490,"survival",true],["dayz","DayZ",221100,"survival",true],["cs2","Counter-Strike 2",730,"fps",true],["7dtd","7 Days to Die",251570,"survival",true],["ark","ARK",346110,"survival",true],["project-zomboid","Project Zomboid",108600,"survival",true],["gmod","Garrys Mod",4000,"survival",true],["unturned","Unturned",304930,"survival",true],
 ["valheim","Valheim",892970,"survival",false],["conan","Conan Exiles",440900,"survival",false],["scum","SCUM",513710,"survival",false],["vrising","V Rising",1604030,"survival",false],["enshrouded","Enshrouded",1203620,"survival",false],["palworld","Palworld",1623730,"survival",false],["theforest","The Forest",242760,"survival",false],["sons","Sons of the Forest",1326470,"survival",false],
 ["grounded","Grounded",962130,"survival",false],["raft","Raft",648800,"survival",false],["subnautica","Subnautica",264710,"survival",false],["barotrauma","Barotrauma",602960,"survival",false],["spaceengineers","Space Engineers",244850,"survival",false],["kf2","Killing Floor 2",232090,"fps",false],["insurgency","Insurgency",222880,"fps",false],["rs2","Rising Storm 2",418460,"fps",false],
 ["ro2","Red Orchestra 2",35450,"fps",false],["postscriptum","Post Scriptum",736220,"fps",false],["blackmesa","Black Mesa",362890,"fps",false],["zps","Zombie Panic",22200,"fps",false],["nmrih","No More Room in Hell",224260,"fps",false],["svencoop","Sven Co-op",225840,"fps",false],["ns2","Natural Selection 2",4920,"fps",false],["dst","Dont Starve Together",322330,"survival",false],
 ["starbound","Starbound",211820,"survival",false],["ror2","Risk of Rain 2",632360,"fps",false],["drg","Deep Rock Galactic",548430,"fps",false],["mordhau","Mordhau",629760,"fps",false],["chivalry2","Chivalry 2",1824220,"fps",false],["hll","Hell Let Loose",686810,"fps",false],["arma3","Arma 3",107410,"fps",false],["tf2","Team Fortress 2",440,"fps",false],
 ["l4d2","Left 4 Dead 2",550,"fps",false],["css","Counter-Strike Source",240,"fps",false],["cs16","Counter-Strike 1.6",10,"fps",false],["squad","Squad",393380,"fps",false],["pubg","PUBG",578080,"fps",false],["apex","Apex Legends",1172470,"fps",false],["warframe","Warframe",230410,"fps",false],["warthunder","War Thunder",236390,"fps",false],
 ["crossout","Crossout",386180,"fps",false],["enlisted","Enlisted",1167630,"fps",false],["terraria","Terraria",105600,"survival",false],["factorio","Factorio",427520,"survival",false],["satisfactory","Satisfactory",526870,"survival",false]
];
async function main() {
  for (const [slug,name,appId,genre,feat] of G) { const cover="https://cdn.cloudflare.steamstatic.com/steam/apps/"+appId+"/header.jpg"; await db.insert(games).values({slug,name,genre,steamAppId:appId,isFeatured:feat,coverImage:cover,tags:[],description:name}).onConflictDoUpdate({target:games.slug,set:{steamAppId:appId,isFeatured:feat,coverImage:cover}}); }
  const key=process.env.AUTH_STEAM_API_KEY; if(!key){ console.log("NO_KEY"); process.exit(1); }
  const rows=await db.select().from(games); let total=0;
  for (const g of rows) { const appId=g.steamAppId; if(!appId) continue;
    const u=new URL("https://api.steampowered.com/IGameServersService/GetServerList/v1/"); u.searchParams.set("key",key); u.searchParams.set("filter","\\appid\\"+appId); u.searchParams.set("limit","5000");
    let list:any[]=[]; try{ const res=await fetch(u,{signal:AbortSignal.timeout(25000)}); if(res.ok){ const j=await res.json(); list=j?.response?.servers??[]; } }catch{}
    if(!list.length) continue;
    const seen=new Map<string,any>(); for(const s of list){ if(s&&s.addr&&s.gameport!=null) seen.set(s.addr.slice(0,s.addr.lastIndexOf(":"))+":"+s.gameport,s); }
    const vals=[...seen.values()].map((s)=>{ const i=s.addr.lastIndexOf(":"); return { gameId:g.id, name:String(s.name||"server").slice(0,120), address:s.addr.slice(0,i), port:Number(s.gameport), currentPlayers:Number(s.players||0), maxPlayers:Number(s.max_players||0), map:s.map??null, gameMode:String(s.gametype||"").split(",")[0]||null, tags:String(s.gametype||"").split(",").slice(0,6), status:"online" as const, updatedAt:new Date() }; });
    for(let i=0;i<vals.length;i+=1000){ await db.insert(servers).values(vals.slice(i,i+1000)).onConflictDoUpdate({target:[servers.address,servers.port],set:{currentPlayers:sql`excluded.current_players`,maxPlayers:sql`excluded.max_players`,map:sql`excluded.map`,status:"online",updatedAt:new Date()}}); }
    const hosts=vals.map(v=>v.address); const ids=await db.select({id:servers.id,address:servers.address}).from(servers).where(inArray(servers.address,hosts)); const by=new Map(ids.map(x=>[x.address,x.id]));
    const snaps=vals.map(v=>({serverId:by.get(v.address) as string,players:v.currentPlayers,status:"online" as const})).filter(x=>x.serverId);
    for(let i=0;i<snaps.length;i+=1000){ await db.insert(serverStatusSnapshots).values(snaps.slice(i,i+1000)); }
    total+=vals.length; console.log("GAME "+g.slug+" servers="+vals.length);
  }
  console.log("TOTAL_SERVERS_UPSERTED="+total); process.exit(0);
}
main();
