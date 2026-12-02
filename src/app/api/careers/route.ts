import { NextRequest, NextResponse } from "next/server";
import { EmailNotConfiguredError, sendNotificationEmail } from "@/lib/server/email";
import { FormRejectedError, MAX, checkHumanSignals, isBotRequest, optionalLine, optionalText, requiredEmail, requiredLine } from "@/lib/server/formGuard";

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (typeof payload !== "object" || payload === null) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  let fields;
  try {
    checkHumanSignals(body);
    fields = {
      name: requiredLine(body.name, MAX.name),
      email: requiredEmail(body.email),
      team: optionalLine(body.team, MAX.short),
      link: optionalLine(body.link, MAX.link),
      note: optionalText(body.note, MAX.message),
    };
  } catch (err) {
    if (err instanceof FormRejectedError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }

  if (await isBotRequest()) {
    return NextResponse.json({ error: "We couldn't verify your submission. Please email info@elementpay.net instead." }, { status: 403 });
  }

  const { name, email, team, link, note } = fields;

  const toEmail = process.env.CAREERS_TO_EMAIL || process.env.CONTACT_TO_EMAIL;
  if (!toEmail) {
    console.error("CAREERS_TO_EMAIL/CONTACT_TO_EMAIL is not configured; dropping careers application.");
    return NextResponse.json({ error: "Careers form is not configured." }, { status: 500 });
  }

  const text = [
    "New careers application from elementpay.net",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Team: ${team || "—"}`,
    `Link: ${link || "—"}`,
    `Note: ${note || "—"}`,
  ].join("\n");

  try {
    await sendNotificationEmail({
      to: toEmail,
      subject: `Careers application: ${name}${team ? ` (${team})` : ""}`,
      text,
      replyTo: { email, name },
    });
  } catch (err) {
    if (err instanceof EmailNotConfiguredError) {
      console.error(err.message);
      return NextResponse.json({ error: "Careers form is not configured." }, { status: 500 });
    }
    console.error("Failed to send careers application email:", err);
    return NextResponse.json({ error: "Failed to send your application. Please try again." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
