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
      company: requiredLine(body.company, MAX.short),
      need: requiredLine(body.need, MAX.link),
      role: optionalLine(body.role, MAX.short),
      website: optionalLine(body.website, MAX.link),
      headquarters: optionalLine(body.headquarters, MAX.short),
      businessType: optionalLine(body.businessType, MAX.short),
      goLive: optionalLine(body.goLive, MAX.short),
      message: optionalText(body.message, MAX.message),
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

  const { name, email, company, need, message, role, website, headquarters, businessType, goLive } = fields;

  const toEmail = process.env.CONTACT_TO_EMAIL;
  if (!toEmail) {
    console.error("CONTACT_TO_EMAIL is not configured; dropping contact form submission.");
    return NextResponse.json({ error: "Contact form is not configured." }, { status: 500 });
  }

  const ccEmails = (process.env.CONTACT_CC_EMAIL ?? "")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);

  const text = [
    "New contact form submission from elementpay.net",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Job title: ${role || "—"}`,
    `Company: ${company}`,
    `Website: ${website || "—"}`,
    `Headquarters: ${headquarters || "—"}`,
    `Business type: ${businessType || "—"}`,
    `Needs: ${need || "—"}`,
    `Go live: ${goLive || "—"}`,
    `Message: ${message || "—"}`,
  ].join("\n");

  try {
    await sendNotificationEmail({
      to: toEmail,
      cc: ccEmails,
      subject: `Contact form: ${company} (${name})`,
      text,
      replyTo: { email, name },
    });
  } catch (err) {
    if (err instanceof EmailNotConfiguredError) {
      console.error(err.message);
      return NextResponse.json({ error: "Contact form is not configured." }, { status: 500 });
    }
    console.error("Failed to send contact form email:", err);
    return NextResponse.json({ error: "Failed to send your message. Please try again." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
