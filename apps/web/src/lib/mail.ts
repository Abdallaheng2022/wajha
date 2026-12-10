import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/lib/env";

export type Mail = { to: string; subject: string; text: string; html: string };

let transport: Transporter | null | undefined;
function getTransport() {
  if (transport === undefined) transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;
  return transport;
}

/**
 * Sends one message through SMTP (any provider; no Google). Returns false instead of throwing:
 * callers always have a manual fallback. Never logs the body, which may hold a one-time link.
 */
export async function sendMail(m: Mail): Promise<boolean> {
  const t = getTransport();
  if (!t) return false;
  try {
    await t.sendMail({ from: env.MAIL_FROM, ...m });
    return true;
  } catch (e) {
    console.error("mail: send failed", (e as Error).message);
    return false;
  }
}
