import { db } from '../client';
import { games, projects, servers, products, giveaways, promoCodes, blogPosts } from '../schema';
export async function seed() {
  console.log('🌱 GAMEPORT seed started...');
  // Clean
  await db.delete(servers);
  await db.delete(products);
  await db.delete(projects);
  await db.delete(games);
  await db.delete(giveaways);
  await db.delete(promoCodes);
  await db.delete(blogPosts);
  // 7 Games
  const insertedGames = await db.insert(games).values([
    { slug: 'dayz', name: 'DayZ', genre: 'survival', steamAppId: 221100, isFeatured: true, tags: ['zombie','pvp','pve'], description: 'Выживание в зомби-апокалипсисе' },
    { slug: 'rust', name: 'Rust', genre: 'survival', steamAppId: 252490, isFeatured: true, tags: ['pvp','building','raiding'], description: 'Хардкорное выживание с рейдами' },
    { slug: 'cs2', name: 'Counter-Strike 2', genre: 'fps', steamAppId: 730, isFeatured: true, tags: ['competitive','5v5'], description: 'Тактический шутер' },
    { slug: 'stalker2', name: 'S.T.A.L.K.E.R. 2', genre: 'survival', steamAppId: 1643320, isFeatured: false, tags: ['anomalies','atmosphere'], description: 'Зона отчуждения' },
    { slug: '7dtd', name: '7 Days to Die', genre: 'survival', steamAppId: 251570, isFeatured: false, tags: ['building','horde'], description: 'Строительство и защита от орд' },
    { slug: 'project-zomboid', name: 'Project Zomboid', genre: 'survival', steamAppId: 108600, isFeatured: false, tags: ['isometric','realistic'], description: 'Изометрическое выживание' },
    { slug: 'ark', name: 'ARK: Survival Evolved', genre: 'survival', steamAppId: 346110, isFeatured: false, tags: ['dinosaurs','taming'], description: 'Приручение динозавров' },
  ]).returning();
  console.log(`✅ ${insertedGames.length} games`);
  // 5 Projects
  const insertedProjects = await db.insert(projects).values([
    { slug: 'territory', name: 'Территория', description: 'Сеть PvE серверов DayZ', isVerified: true, website: 'https://territory-pve.ru', discord: 'https://discord.gg/territory' },
    { slug: 'rassvet', name: 'Рассвет', description: 'Кластер Rust/DayZ', isVerified: true, website: 'https://rassvet.gg' },
    { slug: 'blackout', name: 'BLACKOUT', description: 'DayZ Vanilla++', isVerified: true, website: 'https://blackout-dayz.ru' },
    { slug: 'mindgames', name: 'Mind Games', description: 'STALKER DM', isVerified: false },
    { slug: 'forever', name: 'DayZForever', description: 'PvE платформа', isVerified: true, website: 'https://dayzforever.ru' },
  ]).returning();
  console.log(`✅ ${insertedProjects.length} projects`);
  const g = (slug: string) => insertedGames.find(x => x.slug === slug)!.id;
  const p = (slug: string) => insertedProjects.find(x => x.slug === slug)!.id;
  // 25 Servers
  const serversData = [
    { name: 'ТЕРРИТОРИЯ PvE | Чернорусь', address: '185.71.66.95', port: 2302, gameId: g('dayz'), projectId: p('territory'), currentPlayers: 45, maxPlayers: 60, map: 'Chernarus', gameMode: 'PvE', isVip: true, votes: 1250, tags: ['pve','trader'] },
    { name: 'РАССВЕТ PVE #1 | X10', address: '185.71.66.100', port: 2302, gameId: g('dayz'), projectId: p('rassvet'), currentPlayers: 58, maxPlayers: 60, map: 'Chernarus', gameMode: 'PvE', isVip: true, votes: 2100, tags: ['pve','x10'] },
    { name: 'BLACKOUT | Vanilla++', address: '45.12.212.50', port: 2302, gameId: g('dayz'), projectId: p('blackout'), currentPlayers: 52, maxPlayers: 60, map: 'Livonia', gameMode: 'PvP', isVip: true, votes: 890, tags: ['pvp','trader'] },
    { name: '[RU] Простой для Новичков', address: '185.22.154.10', port: 28015, gameId: g('rust'), currentPlayers: 120, maxPlayers: 200, map: 'Procedural Map', gameMode: 'Vanilla', isVip: false, votes: 450, tags: ['beginner'] },
    { name: 'Mind Games STALKER DM', address: '185.71.66.120', port: 2302, gameId: g('stalker2'), projectId: p('mindgames'), currentPlayers: 32, maxPlayers: 64, map: 'Pripyat', gameMode: 'DM', isVip: false, votes: 230, tags: ['dm'] },
    { name: 'DayZForever PVE #1', address: '45.12.212.80', port: 2302, gameId: g('dayz'), projectId: p('forever'), currentPlayers: 48, maxPlayers: 60, map: 'Chernarus', gameMode: 'PvE', isVip: true, votes: 1560, tags: ['pve','no-wipe'] },
    { name: 'CS2 [RU] Competitive', address: '185.22.154.20', port: 27015, gameId: g('cs2'), currentPlayers: 12, maxPlayers: 12, map: 'de_dust2', gameMode: 'Competitive', isVip: false, votes: 780, tags: ['competitive'] },
    { name: '7DTD [RU] Survival', address: '45.12.212.100', port: 26900, gameId: g('7dtd'), currentPlayers: 24, maxPlayers: 32, map: 'Navezgane', gameMode: 'Survival', isVip: false, votes: 340, tags: ['horde'] },
    { name: 'Project Zomboid MP', address: '185.71.66.150', port: 16261, gameId: g('project-zomboid'), currentPlayers: 18, maxPlayers: 32, map: 'Muldraugh', gameMode: 'Survival', isVip: false, votes: 210, tags: ['isometric'] },
    { name: 'ARK: Survival Evolved', address: '45.12.212.120', port: 7777, gameId: g('ark'), currentPlayers: 45, maxPlayers: 70, map: 'TheIsland', gameMode: 'PvE', isVip: true, votes: 670, tags: ['taming'] },
    { name: 'Территория #2 | Livonia', address: '185.71.66.96', port: 2302, gameId: g('dayz'), projectId: p('territory'), currentPlayers: 38, maxPlayers: 60, map: 'Livonia', gameMode: 'PvE', isVip: false, votes: 560, tags: ['pve'] },
    { name: 'РАССВЕТ PVE #2', address: '185.71.66.101', port: 2302, gameId: g('dayz'), projectId: p('rassvet'), currentPlayers: 55, maxPlayers: 60, map: 'Deer Isle', gameMode: 'PvE', isVip: true, votes: 1890, tags: ['pve','custom'] },
    { name: 'BLACKOUT #2 Hardcore', address: '45.12.212.51', port: 2302, gameId: g('dayz'), projectId: p('blackout'), currentPlayers: 42, maxPlayers: 60, map: 'Chernarus', gameMode: 'PvP', isVip: false, votes: 430, tags: ['hardcore'] },
    { name: 'Rust [RU] Monthly', address: '185.22.154.11', port: 28015, gameId: g('rust'), currentPlayers: 180, maxPlayers: 250, map: 'Procedural 4500', gameMode: 'Modded', isVip: true, votes: 2340, tags: ['monthly','x2'] },
    { name: 'STALKER Anomaly [RU]', address: '185.71.66.121', port: 5445, gameId: g('stalker2'), currentPlayers: 28, maxPlayers: 64, map: 'Zaton', gameMode: 'PvE', isVip: false, votes: 180, tags: ['anomaly'] },
    { name: 'DayZForever #2 Hardcore', address: '45.12.212.81', port: 2302, gameId: g('dayz'), projectId: p('forever'), currentPlayers: 52, maxPlayers: 60, map: 'Namalsk', gameMode: 'PvP', isVip: true, votes: 1120, tags: ['hardcore'] },
    { name: 'CS2 [RU] Retakes', address: '185.22.154.21', port: 27015, gameId: g('cs2'), currentPlayers: 10, maxPlayers: 10, map: 'de_mirage', gameMode: 'Retakes', isVip: false, votes: 520, tags: ['fast'] },
    { name: '7DTD [RU] Horde', address: '45.12.212.101', port: 26900, gameId: g('7dtd'), currentPlayers: 28, maxPlayers: 32, map: 'Procedural', gameMode: 'Horde', isVip: true, votes: 290, tags: ['horde'] },
    { name: 'PZ [RU] Apocalypse', address: '185.71.66.151', port: 16261, gameId: g('project-zomboid'), currentPlayers: 22, maxPlayers: 32, map: 'West Point', gameMode: 'Apocalypse', isVip: false, votes: 180, tags: ['apocalypse'] },
    { name: 'ARK: Scorched Earth', address: '45.12.212.121', port: 7777, gameId: g('ark'), currentPlayers: 38, maxPlayers: 70, map: 'ScorchedEarth', gameMode: 'PvE', isVip: false, votes: 410, tags: ['pve'] },
    { name: 'Территория #3 Namalsk', address: '185.71.66.97', port: 2302, gameId: g('dayz'), projectId: p('territory'), currentPlayers: 32, maxPlayers: 60, map: 'Namalsk', gameMode: 'PvP', isVip: true, votes: 780, tags: ['pvp'] },
    { name: 'РАССВЕТ Vanilla', address: '185.71.66.102', port: 2302, gameId: g('dayz'), projectId: p('rassvet'), currentPlayers: 48, maxPlayers: 60, map: 'Chernarus', gameMode: 'Vanilla', isVip: false, votes: 950, tags: ['vanilla'] },
    { name: 'BLACKOUT #3 Trader+', address: '45.12.212.52', port: 2302, gameId: g('dayz'), projectId: p('blackout'), currentPlayers: 46, maxPlayers: 60, map: 'Livonia', gameMode: 'PvE', isVip: true, votes: 670, tags: ['trader'] },
    { name: 'Rust [RU] Beginner', address: '185.22.154.12', port: 28015, gameId: g('rust'), currentPlayers: 95, maxPlayers: 150, map: 'Procedural 3500', gameMode: 'Beginner', isVip: false, votes: 310, tags: ['beginner'] },
    { name: 'CS2 [RU] Deathmatch', address: '185.22.154.22', port: 27015, gameId: g('cs2'), currentPlayers: 16, maxPlayers: 20, map: 'de_inferno', gameMode: 'DM', isVip: false, votes: 440, tags: ['dm'] },
  ];
  await db.insert(servers).values(serversData);
  console.log(`✅ ${serversData.length} servers`);
  // Products
  await db.insert(products).values([
    { name: 'VIP на 30 дней', description: 'Доступ к VIP-зонам, приоритет входа', price: 49900, category: 'vip', rconCommand: 'give vip {steamId}' },
    { name: 'Starter Kit', description: 'Набор для новичка: еда, вода, оружие', price: 19900, category: 'kits', rconCommand: 'give starterkit {steamId}' },
    { name: 'Premium Weapon Pack', description: '3 топовых оружия с обвесами', price: 79900, category: 'weapons' },
    { name: 'Transport Helicopter', description: 'Личный вертолёт на 7 дней', price: 149900, category: 'vehicles' },
    { name: 'Private Base (4x4)', description: 'Приватная зона под базу', price: 29900, category: 'base' },
  ]);
  console.log('✅ 5 products');
  // Giveaways
  const now = new Date();
  const end = new Date(now.getTime() + 7 * 86400000);
  await db.insert(giveaways).values([
    { title: 'VIP на год', prize: 'VIP подписка 12 месяцев', startDate: now, endDate: end, participants: 1247 },
    { title: 'Rust Battle Pass', prize: 'Battle Pass на сезон', startDate: now, endDate: end, participants: 892 },
    { title: '5000₽ на баланс', prize: 'Пополнение баланса GAMEPORT', startDate: now, endDate: end, participants: 2103 },
  ]);
  console.log('✅ 3 giveaways');
  // Promo codes
  await db.insert(promoCodes).values([
    { code: 'GAMEPORT10', discount: 10, type: 'percentage', maxUses: 1000, currentUses: 234 },
    { code: 'WELCOME500', discount: 500, type: 'fixed', maxUses: 500, currentUses: 128 },
    { code: 'VIP30FREE', discount: 100, type: 'percentage', maxUses: 100, currentUses: 42 },
    { code: 'SURVIVAL25', discount: 25, type: 'percentage', maxUses: 2000, currentUses: 891 },
    { code: 'NY2027', discount: 2027, type: 'fixed', maxUses: 100, currentUses: 12 },
  ]);
  console.log('✅ 5 promo codes');
  // Blog posts
  await db.insert(blogPosts).values([
    { slug: 'top-10-dayz-servers-2026', title: 'Топ-10 серверов DayZ в 2026', excerpt: 'Обзор лучших PvE и PvP серверов', content: '# Топ-10 серверов DayZ\n\nПодробный обзор...', category: 'guides', published: true, publishedAt: now },
    { slug: 'rust-monthly-guide', title: 'Гайд по Monthly серверам Rust', excerpt: 'Как стартовать на месячнике', content: '# Rust Monthly\n\n...', category: 'guides', published: true, publishedAt: now },
    { slug: 'new-stalker2-servers', title: 'Новые серверы S.T.A.L.K.E.R. 2', excerpt: 'Что появилось после релиза', content: '# STALKER 2\n\n...', category: 'news', published: true, publishedAt: now },
  ]);
  console.log('✅ 3 blog posts');
  console.log('🎉 Seed completed!');
  process.exit(0);
}
seed().catch((e) => { console.error(e); process.exit(1); });
