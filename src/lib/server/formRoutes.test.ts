import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { checkBotId } from "botid/server";
import { sendNotificationEmail } from "./email";
import { POST as contact } from "@/app/api/contact/route";
import { POST as careers } from "@/app/api/careers/route";

vi.mock("botid/server", () => ({ checkBotId: vi.fn() }));
vi.mock("./email", async (original) => ({ ...(await original<object>()), sendNotificationEmail: vi.fn() }));

const human = { elapsedMs: 20_000, callbackUrl: "" };
const routes = {
  contact: { post: contact, valid: { ...human, name: "Jane Doe", email: "jane@acme.com", company: "Acme Ltd", need: "Payouts", message: "Line one\nLine two" } },
  careers: { post: careers, valid: { ...human, name: "Jane Doe", email: "jane@acme.com", team: "Engineering", link: "https://acme.com", note: "Hi\nthere" } },
};

const send = (post: typeof contact, body: unknown) =>
  post(new NextRequest("http://localhost/api", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => {
  vi.stubEnv("CONTACT_TO_EMAIL", "inbox@elementpay.net");
  vi.stubEnv("BOTID_ENABLED", "1");
  vi.mocked(sendNotificationEmail).mockReset();
  vi.mocked(checkBotId).mockReset().mockResolvedValue({ isHuman: true, isBot: false, isVerifiedBot: false, bypassed: false });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe.each(Object.entries(routes))("POST /api/%s", (_name, { post, valid }) => {
  it("sends a genuine submission", async () => {
    expect((await send(post, valid)).status).toBe(200);
    expect(sendNotificationEmail).toHaveBeenCalledOnce();
  });

  it.each([
    ["a reserved domain", { email: "qa.test@example.com" }],
    ["a subdomain of a reserved domain", { email: "a@mail.example.org" }],
    ["a reserved TLD", { email: "a@foo.TEST" }],
    ["a line break in the name", { name: "QA\r\nBcc: evil@evil.com" }],
    ["an overlong name", { name: "x".repeat(121) }],
    ["a filled honeypot", { callbackUrl: "http://spam.io" }],
    ["an instant submission", { elapsedMs: 500 }],
    ["a missing fill time", { elapsedMs: undefined }],
  ])("rejects %s", async (_case, change) => {
    expect((await send(post, { ...valid, ...change })).status).toBe(400);
    expect(sendNotificationEmail).not.toHaveBeenCalled();
  });

  it("accepts lookalike domains that are not reserved", async () => {
    expect((await send(post, { ...valid, email: "a@myexample.com" })).status).toBe(200);
  });

  it("blocks requests BotID flags", async () => {
    vi.mocked(checkBotId).mockResolvedValue({ isHuman: false, isBot: true, isVerifiedBot: false, bypassed: false });
    expect((await send(post, valid)).status).toBe(403);
    expect(sendNotificationEmail).not.toHaveBeenCalled();
  });

  it("lets submissions through when BotID errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(checkBotId).mockRejectedValue(new Error("down"));
    expect((await send(post, valid)).status).toBe(200);
  });

  it("skips BotID off Vercel", async () => {
    vi.stubEnv("BOTID_ENABLED", "");
    expect((await send(post, valid)).status).toBe(200);
    expect(checkBotId).not.toHaveBeenCalled();
  });
});

describe("POST /api/contact", () => {
  it("rejects a submission with no need", async () => {
    expect((await send(contact, { ...routes.contact.valid, need: "" })).status).toBe(400);
  });
});
