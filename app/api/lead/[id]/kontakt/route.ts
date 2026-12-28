import { NextRequest } from "next/server";
import { markContacted } from "@/lib/leads/store";
import { verifyLeadToken } from "@/lib/leads/token";

// Link „Kontakt nawiązany” z maila z kartą zgłoszenia: zapisuje leads.contacted_at
// (pomiar czasu reakcji, SPEC §1.9). Podpisany token zamiast logowania.
// GET tylko pokazuje przycisk, zapis robi POST — skanery linków w poczcie (Outlook, Gmail)
// otwierają linki same i inaczej zaznaczałyby kontakt, zanim ktokolwiek zadzwonił.
export const dynamic = "force-dynamic";

function page(title: string, body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="font-family:Inter,Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;background:#F3F4F6">
<div style="background:#fff;padding:32px 40px;border-radius:12px;text-align:center;max-width:380px"><h1 style="color:#1B3A6B;font-size:20px">${title}</h1>${body}</div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

const text = (t: string) => `<p style="color:#4B5563">${t}</p>`;

function valid(id: string, token: string) {
  return /^[0-9a-f-]{36}$/.test(id) && verifyLeadToken(id, token);
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const token = request.nextUrl.searchParams.get("t") ?? "";
  if (!valid(params.id, token)) return page("Nieprawidłowy link", text("Link jest nieprawidłowy albo niepełny. Otwórz go ponownie z maila z kartą zgłoszenia."), 403);
  return page(
    "Kontakt z klientem",
    `${text("Potwierdź pierwszy kontakt z klientem (rozmowa albo wysłany SMS). Zapisujemy czas reakcji.")}
     <form method="post"><button type="submit" style="background:#15803D;color:#fff;border:0;padding:12px 20px;border-radius:8px;font-weight:700;font-size:16px;cursor:pointer">✓ Kontakt nawiązany</button></form>`
  );
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const token = request.nextUrl.searchParams.get("t") ?? "";
  if (!valid(params.id, token)) return page("Nieprawidłowy link", text("Link jest nieprawidłowy albo niepełny. Otwórz go ponownie z maila z kartą zgłoszenia."), 403);
  try {
    const result = await markContacted(params.id);
    if (result === "missing") return page("Nie znaleziono", text("Zgłoszenie nie istnieje albo zostało usunięte."), 404);
    return result === "already"
      ? page("Już zapisane", text("Kontakt z tym klientem był już odnotowany wcześniej."))
      : page("✓ Zapisano", text("Dziękujemy. Kontakt z klientem został odnotowany."));
  } catch (err) {
    console.error("[lead kontakt]", err);
    return page("Błąd", text("Nie udało się zapisać. Spróbuj ponownie za chwilę."), 500);
  }
}
