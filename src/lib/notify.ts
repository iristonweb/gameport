const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? "";
const TG_CHAT = process.env.TELEGRAM_CHAT_ID ?? "";
const DC_HOOK = process.env.DISCORD_WEBHOOK_URL ?? "";

export type NotifyChannelResult = "sent" | "failed" | "not_configured";
export type NotifyResult = {
  telegram: NotifyChannelResult;
  discord: NotifyChannelResult;
};

function cleanText(input: string, max: number): string {
  const s = String(input ?? "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  return s.slice(0, max - 1) + "\u2026";
}

async function sendTelegram(text: string): Promise<NotifyChannelResult> {
  if (!TG_TOKEN || !TG_CHAT) return "not_configured";

  try {
    const res = await fetch("https://api.telegram.org/bot" + TG_TOKEN + "/sendMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: TG_CHAT,
        text,
        disable_web_page_preview: true,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[notify:telegram]", res.status, body.slice(0, 240));
      return "failed";
    }

    return "sent";
  } catch (e) {
    console.error("[notify:telegram]", e);
    return "failed";
  }
}

async function sendDiscord(text: string): Promise<NotifyChannelResult> {
  if (!DC_HOOK) return "not_configured";

  try {
    const res = await fetch(DC_HOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[notify:discord]", res.status, body.slice(0, 240));
      return "failed";
    }

    return "sent";
  } catch (e) {
    console.error("[notify:discord]", e);
    return "failed";
  }
}

export async function notify(input: string): Promise<NotifyResult> {
  const text = cleanText(input, 1800);
  if (!text) return { telegram: "not_configured", discord: "not_configured" };

  const [telegram, discord] = await Promise.all([sendTelegram(text), sendDiscord(text)]);
  return { telegram, discord };
}