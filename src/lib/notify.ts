const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? "";
const TG_CHAT = process.env.TELEGRAM_CHAT_ID ?? "";
const DC_HOOK = process.env.DISCORD_WEBHOOK_URL ?? "";
export async function notify(text: string): Promise<void> {
  const tasks: Promise<unknown>[] = [];
  if (TG_TOKEN && TG_CHAT) {
    tasks.push(fetch("https://api.telegram.org/bot" + TG_TOKEN + "/sendMessage", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TG_CHAT, text, parse_mode: "HTML" }),
    }).catch(() => null));
  }
  if (DC_HOOK) {
    tasks.push(fetch(DC_HOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: text }) }).catch(() => null));
  }
  await Promise.all(tasks);
}