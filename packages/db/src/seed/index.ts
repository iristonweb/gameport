import { db } from '../client';
import { games } from '../schema';
export async function seed() {
  console.log('seed: ensuring 7 games exist (idempotent, preserves covers & servers)...');
  await db.insert(games).values([
    { slug: 'rust', name: 'Rust', genre: 'survival', steamAppId: 252490, isFeatured: true, tags: ['pvp','building','raiding'], description: 'Хардкорное выживание с рейдами', coverImage: 'https://cdn.cloudflare.steamstatic.com/steam/apps/252490/header.jpg' },
    { slug: 'dayz', name: 'DayZ', genre: 'survival', steamAppId: 221100, isFeatured: true, tags: ['zombie','pvp','pve'], description: 'Выживание в зомби-апокалипсисе', coverImage: 'https://cdn.cloudflare.steamstatic.com/steam/apps/221100/header.jpg' },
    { slug: 'cs2', name: 'Counter-Strike 2', genre: 'fps', steamAppId: 730, isFeatured: true, tags: ['competitive','5v5'], description: 'Тактический шутер', coverImage: 'https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg' },
    { slug: '7dtd', name: '7 Days to Die', genre: 'survival', steamAppId: 251570, isFeatured: true, tags: ['building','horde'], description: 'Строительство и защита от орд', coverImage: 'https://cdn.cloudflare.steamstatic.com/steam/apps/251570/header.jpg' },
    { slug: 'ark', name: 'ARK: Survival Evolved', genre: 'survival', steamAppId: 346110, isFeatured: false, tags: ['dinosaurs','taming'], description: 'Приручение динозавров', coverImage: 'https://cdn.cloudflare.steamstatic.com/steam/apps/346110/header.jpg' },
    { slug: 'project-zomboid', name: 'Project Zomboid', genre: 'survival', steamAppId: 108600, isFeatured: false, tags: ['isometric','realistic'], description: 'Изометрическое выживание', coverImage: 'https://cdn.cloudflare.steamstatic.com/steam/apps/108600/header.jpg' },
    { slug: 'stalker2', name: 'S.T.A.L.K.E.R. 2', genre: 'survival', steamAppId: 1643320, isFeatured: false, tags: ['anomalies','atmosphere'], description: 'Зона отчуждения', coverImage: 'https://cdn.cloudflare.steamstatic.com/steam/apps/1643320/header.jpg' },
  ]).onConflictDoNothing({ target: games.slug });
  console.log('seed done');
  process.exit(0);
}
seed().catch((e) => { console.error(e); process.exit(1); });