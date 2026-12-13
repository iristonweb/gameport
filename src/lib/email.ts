import nodemailer from "nodemailer";
const HOST = process.env.SMTP_HOST ?? "";
const PORT = Number(process.env.SMTP_PORT ?? 465);
const USER = process.env.SMTP_USER ?? "";
const PASS = process.env.SMTP_PASS ?? "";
const FROM = process.env.SMTP_FROM ?? USER;
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  if (!HOST || !USER || !PASS || !to) return false;
  try {
    const t = nodemailer.createTransport({ host: HOST, port: PORT, secure: PORT === 465, auth: { user: USER, pass: PASS } });
    await t.sendMail({ from: FROM, to, subject, html });
    return true;
  } catch { return false; }
}