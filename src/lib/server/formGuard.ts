import { checkBotId } from "botid/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Control characters and Unicode line breaks, which have no place in a one-line field.
const CONTROL_RE = /[\p{Cc}\p{Zl}\p{Zp}]/u;
// Reserved by RFC 2606/6761, so nobody can receive mail there.
const RESERVED_DOMAIN_RE = /(^|\.)(example\.(com|net|org)|example|test|invalid|localhost)$/i;

const MIN_FILL_MS = 3000;

export const MAX = { name: 120, email: 254, short: 200, link: 500, message: 5000 } as const;

export class FormRejectedError extends Error {}

const INVALID = "Missing or invalid required fields.";

export function requiredLine(value: unknown, max: number): string {
  const line = optionalLine(value, max);
  if (!line) throw new FormRejectedError(INVALID);
  return line;
}

export function optionalLine(value: unknown, max: number): string {
  const text = optionalText(value, max);
  if (CONTROL_RE.test(text)) throw new FormRejectedError(INVALID);
  return text;
}

export function optionalText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (text.length > max) throw new FormRejectedError("One of your answers is too long. Please shorten it and try again.");
  return text;
}

export function requiredEmail(value: unknown): string {
  const email = requiredLine(value, MAX.email);
  if (!EMAIL_RE.test(email)) throw new FormRejectedError(INVALID);
  if (RESERVED_DOMAIN_RE.test(email.slice(email.lastIndexOf("@") + 1))) {
    throw new FormRejectedError("Please use an email address we can reply to.");
  }
  return email;
}

/** Cheap checks against simple bots: a hidden field people can't see, and time spent on the form. */
export function checkHumanSignals(payload: Record<string, unknown>): void {
  const { callbackUrl, elapsedMs } = payload;
  const filledHoneypot = callbackUrl !== undefined && callbackUrl !== "";
  const tooFast = typeof elapsedMs !== "number" || !(elapsedMs >= MIN_FILL_MS);
  // Rejected visibly, so a person caught by mistake (e.g. by autofill) isn't told their message was sent.
  if (filledHoneypot || tooFast) {
    throw new FormRejectedError("We couldn't verify your submission. Please refresh the page and try again.");
  }
}

/**
 * BotID only works on Vercel. If its check errors there, let the submission
 * through: a spam email costs less than a lost lead.
 */
export async function isBotRequest(): Promise<boolean> {
  if (process.env.BOTID_ENABLED !== "1") return false;
  try {
    return (await checkBotId()).isBot;
  } catch (err) {
    console.error("BotID check failed; allowing submission:", err);
    return false;
  }
}
