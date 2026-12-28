import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { COMPANY } from "@/lib/constants";
import { recordContactEvent } from "@/lib/contact-events";
import { sendMessage } from "@/lib/telegram";

// Alarm, gdy mail ze zgłoszeniem nie wyszedł. Działa tylko z TELEGRAM_BOT_TOKEN i TELEGRAM_CHAT_ID
// w Vercelu; bez nich zostaje console.error w logach. Nigdy nie rzuca.
async function alertMailFailure(body: Record<string, string>, error: unknown) {
  console.error("[KONTAKT] Mail ze zgłoszeniem NIE wyszedł:", error, "\n", buildText(body));
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) return;
  try {
    await sendMessage(
      process.env.TELEGRAM_CHAT_ID,
      `⚠️ <b>Formularz: mail nie wyszedł</b>\n${escapeHtml(buildText(body))}\n\nBłąd: ${escapeHtml(String(error)).slice(0, 300)}`
    );
  } catch (err) {
    console.error("[KONTAKT] Alarm Telegram też nie wyszedł:", err);
  }
}

// Creates a lead in ASARI CRM. Never throws; gives up after 5 s. Zwraca true, gdy lead powstał.
async function createAsariLead(body: Record<string, string>): Promise<boolean> {
  const userId = process.env.ASARI_USER_ID;
  const token  = process.env.ASARI_TOKEN;
  if (!userId || !token) return false;

  try {
    // firstName / lastName: split on first space if possible
    const nameParts = (body.imie ?? "").trim().split(/\s+/);
    const firstName = nameParts[0] ?? body.imie;
    const lastName  = nameParts.slice(1).join(" ") || undefined;

    const params = new URLSearchParams();
    params.set("customerType",            "Lead");
    params.set("firstName",               firstName);
    if (lastName) params.set("lastName",  lastName);
    params.set("customerFrom",            "Internet");
    params.set("phones[0].phoneNumber",   body.telefon ?? "");
    if (body.email) params.set("emails[0].email", body.email);

    const res = await fetch("https://api.asari.pro/site/customer/create", {
      method:  "POST",
      headers: {
        "SiteAuth":     `${userId}:${token}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      console.warn("[ASARI lead] HTTP", res.status, await res.text());
    } else {
      const json = await res.json();
      if (json.success) {
        console.log("[ASARI lead] created customer id:", json.data);
        return true;
      }
      console.warn("[ASARI lead] API error:", json.error);
    }
  } catch (err) {
    console.warn("[ASARI lead] request failed:", err);
  }
  return false;
}

// Treść formularza pochodzi od obcych osób — bez tego HTML z wiadomości trafiłby do skrzynki biura.
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const fieldLabels: Record<string, string> = {
  imie: "Imię",
  telefon: "Telefon",
  email: "E-mail",
  szukasz: "Czego szuka",
  cel: "Cel",
  rodzajNieruchomosci: "Rodzaj nieruchomości",
  wiadomosc: "Wiadomość",
  source: "Źródło formularza",
};

function buildHtml(body: Record<string, string>, subject: string): string {
  const rows = Object.entries(body)
    .filter(([, v]) => v && v !== "undefined")
    .map(
      ([k, v]) =>
        `<tr>
          <td style="padding:6px 16px 6px 0;font-weight:600;color:#1B3A6B;white-space:nowrap;vertical-align:top">
            ${escapeHtml(fieldLabels[k] ?? k)}
          </td>
          <td style="padding:6px 0;color:#374151;white-space:pre-line">${escapeHtml(v)}</td>
        </tr>`
    )
    .join("");

  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto">
      <div style="background:#1B3A6B;padding:24px 32px;border-radius:10px 10px 0 0;display:flex;align-items:center;gap:12px">
        <div style="width:6px;height:40px;background:#C0392B;border-radius:3px"></div>
        <div>
          <p style="color:#fff;font-size:18px;font-weight:800;margin:0;line-height:1.2">
            PRYZMAT — nowe zgłoszenie
          </p>
          <p style="color:#93c5fd;font-size:13px;margin:4px 0 0">${escapeHtml(subject)}</p>
        </div>
      </div>
      <div style="border:1px solid #e5e7eb;border-top:none;padding:28px 32px;border-radius:0 0 10px 10px;background:#fff">
        <table style="border-collapse:collapse;width:100%">
          ${rows}
        </table>
        <hr style="border:none;border-top:1px solid #f3f4f6;margin:20px 0" />
        <p style="margin:0;font-size:11px;color:#9ca3af">
          Wiadomość z formularza kontaktowego na
          <a href="${COMPANY.website}" style="color:#2E6EC5">${COMPANY.website}</a>
          · ${new Date().toLocaleString("pl-PL", { timeZone: "Europe/Warsaw" })}
        </p>
      </div>
    </div>
  `;
}

function buildText(body: Record<string, string>): string {
  return Object.entries(body)
    .filter(([, v]) => v && v !== "undefined")
    .map(([k, v]) => `${fieldLabels[k] ?? k}: ${v}`)
    .join("\n");
}

export async function POST(request: NextRequest) {
  try {
    // Tylko znane pola i tylko teksty — reszta żądania jest ignorowana.
    const raw = await request.json();

    // Honeypot: pole "website" jest niewidoczne dla ludzi, wypełniają je tylko boty.
    // Udajemy sukces, żeby bot nie próbował dalej.
    if (typeof raw?.website === "string" && raw.website.trim() !== "") {
      return NextResponse.json({ success: true });
    }
    const body: Record<string, string> = {};
    for (const key of Object.keys(fieldLabels)) {
      if (typeof raw?.[key] === "string") body[key] = raw[key].trim().slice(0, 5000);
    }

    if (!body.imie || !body.telefon) {
      return NextResponse.json(
        { error: "Brakuje wymaganych pól." },
        { status: 400 }
      );
    }

    const isHeroLead = body.source === "hero_lead";
    const subject = isHeroLead
      ? `Nowe zlecenie (Hero) — ${body.imie}, tel. ${body.telefon}`
      : `Nowe zapytanie — ${body.imie}, tel. ${body.telefon}`;

    const smtpReady =
      process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;

    // Lead w ASARI równolegle z mailem — awaria poczty nie gubi zgłoszenia.
    // Czekamy na oba: na Vercelu funkcja może zostać zatrzymana zaraz po odpowiedzi.
    const asariLead = createAsariLead(body);
    let mailSent = false;

    if (smtpReady) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: `"Formularz PRYZMAT" <${process.env.SMTP_FROM ?? process.env.SMTP_USER}>`,
        to: process.env.SMTP_TO || COMPANY.email,
        replyTo: body.email || undefined,
        subject,
        html: buildHtml(body, subject),
        text: buildText(body),
      }).then(
        () => { mailSent = true; },
        (error) => alertMailFailure(body, error)
      );
    } else {
      // Fallback: log to console when SMTP is not configured (dev / staging)
      console.warn(
        "[KONTAKT] SMTP nie skonfigurowany — zgłoszenie tylko w logach."
      );
      console.log(
        `[KONTAKT] ${new Date().toISOString()}\n`,
        buildText(body)
      );
    }

    const asariSaved = await asariLead;
    await recordContactEvent("formularz", new URL(request.headers.get("referer") ?? COMPANY.website).pathname, body.source);

    // Sukces, jeśli zgłoszenie dotarło gdziekolwiek (mail albo ASARI). Inaczej klient musi wiedzieć,
    // że ma zadzwonić — nie pokazujemy fałszywego "wysłano".
    if (smtpReady && !mailSent && !asariSaved) {
      return NextResponse.json(
        { error: `Nie udało się wysłać zgłoszenia. Zadzwoń: ${COMPANY.phoneDisplay}.` },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[KONTAKT] Błąd przetwarzania zgłoszenia:", error);
    return NextResponse.json(
      { error: "Wystąpił błąd serwera. Spróbuj ponownie." },
      { status: 500 }
    );
  }
}
