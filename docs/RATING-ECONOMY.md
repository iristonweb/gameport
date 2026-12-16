# GAMEPORT - Рейтинги, голоса и монетизация (design v1)

## 1. Формула рейтинга (прозрачная)
rating = 100 * (0.45*playersScore + 0.30*votesScore + 0.25*uptimeScore) + boostBonus
- playersScore = min(1, currentPlayers / cap(game)) - онлайн и заполненность
- votesScore = min(1, votes7d / cap(game)) - голоса за 7 дней с декаем
- uptimeScore = доля online-снапшотов за 7д (serverStatusSnapshots)
- boostBonus = +15 активный буст, +10 VIP, суммарно не выше +20
Позиция в каталоге = sort rating DESC внутри игры; глобальный топ = нормализованный rating.

## 2. Голоса
- 1 голос/юзер/день (uniq userId+ipHash+votedDay), rate-limit
- PRO: bonusVotes 4/9/19 и autoVotesPerServer 3/5/10
- Голосующий получает кредиты (стимул игроку)
- Голоса входят в votesScore -> влияют на позицию -> владелец получает игроков

## 3. Монетизация владельца (за что платит)
- Boost (fiat, Robokassa): +15 rating на срок, бейдж, приоритет в showcase
- VIP/Featured (fiat): пин в топе игры, рамка, лого-слот
- PRO (fiat): auto-vote слоты, bonusVotes, аналитика, скидка 10% на бусты
- Credits shop: игрок покупает кредиты за fiat (комиссия GAMEPORT), владелец продаёт предметы за кредиты (RCON-выдача)
- Future: медийные баннеры в каталоге

## 4. Прозрачность в UI
- Карточка: число рейтинга + место в игре
- Страница сервера: разбивка рейтинга прогресс-барами (players/votes/uptime/boost)
- Графики голосов и аптайма 7d/30d; формула публична (docs/widgets, тултип)

## 5. Анти-фрод
- uniq(userId, ipHash, votedDay); rate-limit; autovote только PRO с бюджетом; voteHistory source manual|autovote|premium
