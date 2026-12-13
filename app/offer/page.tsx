export const metadata = { title: "Оферта - GAMEPORT" };
export default function OfferPage() {
  return (
    <div className="mx-auto max-w-[800px] px-6 py-12 prose prose-invert">
      <h1 className="font-display text-4xl font-black text-white">Публичная оферта</h1>
      <p className="text-[#9AA3AF]">Редакция от 13.12.2026. Оператор: самозанятый плательщик НПД (GAMEPORT).</p>
      <h2 className="text-white">1. Предмет</h2><p className="text-[#C7CDD6]">Оператор предоставляет доступ к цифровым услугам портала GAMEPORT: подписка Premium, бустеры продвижения серверов, автодонат на игровых серверах. Услуги оказываются дистанционно через сайт.</p>
      <h2 className="text-white">2. Оплата и чеки</h2><p className="text-[#C7CDD6]">Оплата через платёжного агрегатора Robokassa. Чек формируется в соответствии с ФЗ-422 о налоге на профессиональный доход и направляется покупателю.</p>
      <h2 className="text-white">3. Возврат</h2><p className="text-[#C7CDD6]">Цифровые услуги возврату не подлежат после оказания, за исключением случаев неоказания услуги по вине Оператора. Споры решаются перепиской в тикетах.</p>
      <h2 className="text-white">4. Ответственность</h2><p className="text-[#C7CDD6]">Оператор не отвечает за работу игровых серверов третьих лиц. Автодонат выдаётся командами RCON на стороне сервера владельца.</p>
      <h2 className="text-white">5. Персональные данные</h2><p className="text-[#C7CDD6]">Обработка по 152-ФЗ описана в <a href="/privacy" className="text-[#FF6A00]">политике конфиденциальности</a>. Продолжая оплату, вы соглашаетесь с офертой.</p>
    </div>
  );
}