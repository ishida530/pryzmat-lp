import { NextRequest } from "next/server";
import { OUTCOMES, OUTCOME_LABEL, isOutcome, type Outcome } from "@/lib/leads/outcome";
import { leadState, markContacted, setOutcome } from "@/lib/leads/store";
import { verifyLeadToken } from "@/lib/leads/token";

// Link „Kontakt nawiązany” z maila z kartą zgłoszenia: zapisuje leads.contacted_at
// (pomiar czasu reakcji, SPEC §1.9), a potem wynik sprawy (leads.outcome). Podpisany token zamiast logowania.
// GET tylko pokazuje przyciski, zapis robi POST — skanery linków w poczcie (Outlook, Gmail)
// otwierają linki same i inaczej zaznaczałyby kontakt, zanim ktokolwiek zadzwonił.
export const dynamic = "force-dynamic";

function page(title: string, body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="font-family:Inter,Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;background:#F3F4F6">
<div style="background:#fff;padding:32px 24px;border-radius:12px;text-align:center;width:100%;max-width:380px;box-sizing:border-box"><h1 style="color:#1B3A6B;font-size:20px">${title}</h1>${body}</div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

const text = (t: string) => `<p style="color:#4B5563">${t}</p>`;

// Formularz bez `action` wysyła POST na ten sam adres, razem z tokenem.
function button(label: string, fields: Record<string, string> = {}, bg = "#1B3A6B", fg = "#fff") {
  const inputs = Object.entries(fields)
    .map(([name, value]) => `<input type="hidden" name="${name}" value="${value}">`)
    .join("");
  return `<form method="post" style="margin:0 0 10px">${inputs}<button type="submit" style="width:100%;background:${bg};color:${fg};border:1px solid #1B3A6B;padding:12px 20px;border-radius:8px;font-weight:700;font-size:16px;cursor:pointer">${label}</button></form>`;
}

const invalidLink = () =>
  page("Nieprawidłowy link", text("Link jest nieprawidłowy albo niepełny. Otwórz go ponownie z maila z kartą zgłoszenia."), 403);
const missing = () => page("Nie znaleziono", text("Zgłoszenie nie istnieje albo zostało usunięte."), 404);
const failed = (err: unknown) => {
  console.error("[lead kontakt]", err);
  return page("Błąd", text("Nie udało się połączyć z bazą. Spróbuj ponownie za chwilę."), 500);
};

function contactPage() {
  return page(
    "Kontakt z klientem",
    `${text("Potwierdź pierwszy kontakt z klientem (rozmowa albo wysłany SMS). Zapisujemy czas reakcji.")}
     ${button("✓ Kontakt nawiązany", {}, "#15803D")}`
  );
}

function outcomePage(title: string, current: Outcome | null) {
  const intro = current
    ? `Zapisany wynik: <strong>${OUTCOME_LABEL[current]}</strong>. Możesz go zmienić.`
    : "Kontakt jest odnotowany. Czym skończyła się sprawa? Możesz wrócić tu później z tego samego linku.";
  return page(
    title,
    text(intro) +
      (current === "umowa"
        ? text("To zgłoszenie nie usunie się samo po 12 miesiącach. Zmiana lub cofnięcie wyniku przywraca automatyczne usuwanie, a jeśli 12 miesięcy już minęło, dane znikną przy najbliższym nocnym sprzątaniu.")
        : "") +
      OUTCOMES.map((o) =>
        o === current
          ? button(`✓ ${OUTCOME_LABEL[o]}`, { wynik: o })
          : button(OUTCOME_LABEL[o], { wynik: o }, "#fff", "#1B3A6B")
      ).join("") +
      (current ? button("Cofnij wynik", { wynik: "cofnij" }, "#F3F4F6", "#1B3A6B") : "")
  );
}

// 'umowa' wyłącza automatyczne usuwanie danych (purgeExpired), więc jedno przypadkowe kliknięcie nie wystarcza.
function confirmContractPage() {
  return page(
    "Podpisana umowa?",
    text("Potwierdź tylko, gdy klient podpisał z biurem umowę. Dane z tego zgłoszenia nie usuną się wtedy automatycznie po 12 miesiącach. W razie pomyłki wynik można cofnąć.") +
      button("Tak, umowa podpisana", { wynik: "umowa", potwierdzam: "1" }, "#15803D") +
      `<p><a href="" style="color:#1B3A6B">Nie, wróć</a></p>`
  );
}

function valid(id: string, token: string) {
  return /^[0-9a-f-]{36}$/.test(id) && verifyLeadToken(id, token);
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  if (!valid(params.id, request.nextUrl.searchParams.get("t") ?? "")) return invalidLink();
  try {
    const lead = await leadState(params.id);
    if (!lead) return missing();
    return lead.contacted ? outcomePage("Wynik zgłoszenia", lead.outcome) : contactPage();
  } catch (err) {
    return failed(err);
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!valid(params.id, request.nextUrl.searchParams.get("t") ?? "")) return invalidLink();
  const form = await request.formData().catch(() => null);
  const choice = form?.get("wynik") ?? null;
  try {
    if (choice === null) {
      const result = await markContacted(params.id);
      if (result === "missing") return missing();
      const lead = await leadState(params.id);
      return outcomePage(result === "already" ? "Kontakt był już zapisany" : "✓ Kontakt zapisany", lead?.outcome ?? null);
    }
    if (choice !== "cofnij" && !isOutcome(choice)) {
      return page("Nieznany wynik", text("Otwórz link z maila ponownie i wybierz jeden z przycisków."), 400);
    }
    const lead = await leadState(params.id);
    if (!lead) return missing();
    if (!lead.contacted) return contactPage(); // najpierw kontakt, potem wynik
    if (choice === "umowa" && lead.outcome !== "umowa" && form?.get("potwierdzam") !== "1") return confirmContractPage();
    const outcome = choice === "cofnij" ? null : choice;
    if (!(await setOutcome(params.id, outcome))) return missing();
    return outcomePage(outcome ? "✓ Wynik zapisany" : "Wynik cofnięty", outcome);
  } catch (err) {
    return failed(err);
  }
}
