import { initBotId } from "botid/client/core";

// BotID's challenge script is only served on Vercel; elsewhere it would make these requests fail.
if (process.env.BOTID_ENABLED === "1") {
  initBotId({
    protect: [
      { path: "/api/contact", method: "POST" },
      { path: "/api/careers", method: "POST" },
    ],
  });
}
