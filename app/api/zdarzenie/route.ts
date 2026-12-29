import { NextRequest } from "next/server";
import { CONTACT_EVENT_TYPES, recordContactEvent, type ContactEventType } from "@/lib/contact-events";
import { normalizeChannel } from "@/lib/traffic-source";

// Kliknięcia w telefon / WhatsApp wysyłane przez components/analytics/ContactTracker.tsx (sendBeacon).
// Formularze zapisuje /api/kontakt po stronie serwera.
export async function POST(request: NextRequest) {
  try {
    const body = JSON.parse(await request.text());
    const type = body?.type as ContactEventType;
    // Formularz liczy serwer — z przeglądarki przyjmujemy tylko kliknięcia.
    if (CONTACT_EVENT_TYPES.includes(type) && type !== "formularz") {
      await recordContactEvent(type, body.path, normalizeChannel(body.kanal));
    }
  } catch {
    // Zły JSON — ignorujemy.
  }
  return new Response(null, { status: 204 });
}
