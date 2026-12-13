export const metadata = { title: "Конфиденциальность - GAMEPORT" };
export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-[800px] px-6 py-12 prose prose-invert">
      <h1 className="font-display text-4xl font-black text-white">Политика конфиденциальности (152-ФЗ)</h1>
      <p className="text-[#9AA3AF]">Оператор обрабатывает персональные данные в соответствии с ФЗ-152 «О персональных данных».</p>
      <h2 className="text-white">Какие данные</h2><p className="text-[#C7CDD6]">SteamID и публичное имя/аватар (через Steam OpenID), email при добровольном указании, IP-адрес в хэшированном виде для анти-фрода голосов, история платежей и покупок.</p>
      <h2 className="text-white">Цели</h2><p className="text-[#C7CDD6]">Аутентификация, работа кабинета, выдача покупок, анти-накрутка голосов, поддержка. Данные не передаются третьим лицам, кроме платёжного агрегатора для проведения оплаты.</p>
      <h2 className="text-white">Хранение и защита</h2><p className="text-[#C7CDD6]">Данные хранятся в защищённой БД (Neon/Postgres) с шифрованием соединений. Пароли Steam не хранятся. Сессия 7 дней.</p>
      <h2 className="text-white">Права субъекта</h2><p className="text-[#C7CDD6]">Вы вправе запросить удаление данных через тикет; оператор удаляет учётную запись и связанные данные в течение 30 дней, кроме данных, обязательных к хранению по закону (платежи).</p>
      <h2 className="text-white">Согласие</h2><p className="text-[#C7CDD6]">Используя портал и входя через Steam, вы даёте согласие на обработку перечисленных данных.</p>
    </div>
  );
}