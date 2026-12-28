import { createHmac, timingSafeEqual } from "crypto";

// Podpis linku „Skontaktowałem się” z maila z kartą — bez logowania, ale nie do podrobienia.
function secret(): string {
  const s = process.env.LEAD_LINK_SECRET || process.env.CRON_SECRET;
  if (!s) throw new Error("Brak LEAD_LINK_SECRET / CRON_SECRET");
  return s;
}

export function signLeadId(id: string): string {
  return createHmac("sha256", secret()).update(`lead:${id}`).digest("base64url").slice(0, 32);
}

export function verifyLeadToken(id: string, token: string): boolean {
  try {
    const expected = Buffer.from(signLeadId(id));
    const given = Buffer.from(token);
    return expected.length === given.length && timingSafeEqual(expected, given);
  } catch {
    return false;
  }
}

// Skrót IP do limitu zgłoszeń — w bazie nie ma surowego adresu.
export function hashIp(ip: string): string {
  return createHmac("sha256", secret()).update(`ip:${ip}`).digest("base64url").slice(0, 24);
}
