// the address shown to people, e.g. "storely.com"
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://storely.com")
  .replace(/^https?:\/\//, "")
  .replace(/\/$/, "");

// the Storely bot's number (digits only). Empty until the bot is set up.
export const BOT_NUMBER = (
  process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER || ""
).replace(/\D/g, "");
