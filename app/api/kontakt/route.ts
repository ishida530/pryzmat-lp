import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { COMPANY } from "@/lib/constants";
import { z } from "zod";
import { getListing } from "@/lib/db";
import { recordContactEvent } from "@/lib/contact-events";
import { sendMessage } from "@/lib/telegram";
import { buildAsariDraft, createAsariLead } from "@/lib/leads/asari";
import { escapeHtml } from "@/lib/leads/escape";
import { scoreLead, type LeadOffer } from "@/lib/leads/rules";
import { smsDraft } from "@/lib/leads/sms";
import { hashIp, signLeadId } from "@/lib/leads/token";
import { insertLead, recentLeadsFromIp, updateLeadDelivery } from "@/lib/leads/store";
import { smtpFrom, smtpTransport } from "@/lib/leads/mailer";
import { FIELD_LABELS, cardHtml, cardSubject, cardText } from "@/lib/leads/emails";
import { normalizeChannel } from "@/lib/traffic-source";
import { contactConfirmation } from "@/lib/leads/client-emails";

// Formularze kontaktowe → karta zgłoszenia (docs/SPEC-paszport-dzialki-i-agent-zgloszen.md §1).
// Kolejność ważności: zgłoszenie nie może zginąć (mail z kartą + ASARI + tabela leads),
// pośrednik od razu widzi pilność, klient dostaje stałe potwierdzenie (bez AI).

const MIN_FILL_MS = 2000; // szybciej: bot albo autouzupełnianie — nie odrzucamy, oznaczamy do sprawdzenia // szybciej wypełnia tylko bot
const MAX_PER_IP_PER_HOUR = 5;

// Alarm, gdy mail z kartą nie wyszedł. Telegram tylko z TELEGRAM_BOT_TOKEN i TELEGRAM_CHAT_ID w Vercelu.
async function alertMailFailure(text: string, error: unknown) {
  console.error("[KONTAKT] Mail ze zgłoszeniem NIE wyszedł:", error, "\n", text);
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) return;
  try {
    await sendMessage(
      process.env.TELEGRAM_CHAT_ID,
      `⚠️ <b>Formularz: mail nie wyszedł</b>\n${escapeHtml(text).slice(0, 3000)}\n\nBłąd: ${escapeHtml(String(error)).slice(0, 300)}`
    );
  } catch (err) {
    console.error("[KONTAKT] Alarm Telegram też nie wyszedł:", err);
  }
}

async function findOffer(ofertaId: string | undefined): Promise<LeadOffer | null> {
  if (!ofertaId || !/^\d+$/.test(ofertaId)) return null;
  const offer = await getListing(Number(ofertaId)).catch(() => null);
  return offer
    ? { title: offer.title, price: offer.price, location: offer.location, status: offer.status, slug: offer.slug }
    : null;
}

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json();
    const fakeSuccess = () => NextResponse.json({ success: true });

    // Honeypot (pole niewidoczne dla ludzi) i pułapka czasowa — boty dostają udany wynik i nic się nie dzieje.
    if (typeof raw?.website === "string" && raw.website.trim() !== "") return fakeSuccess();
    // Za szybko wypełniony: zapisujemy i wysyłamy jako SPAM do sprawdzenia, żeby nie zgubić człowieka.
    const tooFast = typeof raw?.elapsedMs === "number" && raw.elapsedMs < MIN_FILL_MS;

    // Tylko znane pola i tylko teksty — reszta żądania jest ignorowana.
    const payload: Record<string, string> = {};
    for (const key of Object.keys(FIELD_LABELS)) {
      if (typeof raw?.[key] === "string" && raw[key].trim()) payload[key] = raw[key].trim().slice(0, 5000);
    }
    if (!payload.imie || !payload.telefon) {
      return NextResponse.json({ error: "Brakuje wymaganych pól." }, { status: 400 });
    }

    // Źródło wejścia tylko z zamkniętej listy; śmieci i brak = „nieustalone”, zgłoszenie idzie dalej.
    payload.kanal = normalizeChannel(raw.kanal);

    // Jeden poprawny adres. Nodemailer rozbija listę „a@x.pl, b@y.pl” na wielu odbiorców, więc bez tego
    // formularz pozwalałby rozsyłać potwierdzenia obcym. Zły adres zostaje w karcie, ale nic na niego nie idzie.
    const clientEmail = z.string().email().max(254).safeParse(payload.email).data;

    const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    const ipHash = ip ? hashIp(ip) : "";
    if ((await recentLeadsFromIp(ipHash)) >= MAX_PER_IP_PER_HOUR) {
      return NextResponse.json(
        { error: `Za dużo zgłoszeń. Zadzwoń do nas: ${COMPANY.phoneDisplay}.` },
        { status: 429 }
      );
    }

    const pagePath = (() => {
      try {
        return new URL(request.headers.get("referer") ?? COMPANY.website).pathname;
      } catch {
        return "";
      }
    })();

    const offer = await findOffer(payload.ofertaId);
    const card = scoreLead(payload, offer);
    if (tooFast) {
      card.priority = "spam";
      card.reasons.unshift("formularz wypełniony w mniej niż 2 s (bot albo autouzupełnianie) — sprawdź");
    }
    const sms = smsDraft(card);
    const id = randomUUID();
    const contactedUrl = `${COMPANY.website}/api/lead/${id}/kontakt?t=${signLeadId(id)}`;

    await insertLead({
      id,
      source: payload.source ?? "",
      pagePath,
      listingId: payload.ofertaId ?? null,
      name: payload.imie,
      phone: payload.telefon,
      email: payload.email ?? "",
      payload,
      card,
      ipHash,
    });

    const contact = { name: payload.imie, phone: payload.telefon, email: clientEmail };
    const transport = smtpTransport();
    const text = cardText(card, payload, sms, contactedUrl);
    let mailSent = false;

    const [asariId] = await Promise.all([
      card.priority === "spam"
        ? Promise.resolve(null)
        : createAsariLead(contact, buildAsariDraft(card, payload, contact)),
      transport
        ? // `async`: błąd szablonu też trafia do alertMailFailure, a nie do ogólnego błędu 500.
          (async () =>
            transport.sendMail({
              from: smtpFrom("Formularz Marzdom"),
              to: process.env.SMTP_TO || COMPANY.email,
              replyTo: clientEmail,
              subject: cardSubject(card, payload.imie, payload.telefon),
              html: cardHtml(card, payload, sms, contactedUrl),
              text,
            }))()
            .then(
              () => { mailSent = true; },
              (error) => alertMailFailure(text, error)
            )
        : Promise.resolve(console.warn("[KONTAKT] SMTP nie skonfigurowany — zgłoszenie tylko w logach i bazie.\n", text)),
      // Stałe potwierdzenie dla klienta (bez AI), tylko gdy podał e-mail.
      // `async`: ewentualny błąd szablonu trafia do catch i nie blokuje zgłoszenia.
      transport && clientEmail && card.priority !== "spam"
        ? (async () =>
            transport.sendMail({
              from: smtpFrom(`${COMPANY.name} (${COMPANY.shortName})`),
              to: clientEmail,
              replyTo: COMPANY.email,
              ...contactConfirmation(payload, offer),
            }))().catch((error) => console.warn("[KONTAKT] Potwierdzenie do klienta nie wyszło:", error))
        : Promise.resolve(),
    ]);

    await Promise.all([
      updateLeadDelivery(id, asariId, mailSent),
      recordContactEvent("formularz", pagePath, payload.source),
    ]);

    // Sukces, jeśli zgłoszenie dotarło do ludzi (mail albo ASARI). Inaczej klient musi wiedzieć,
    // że ma zadzwonić — nie pokazujemy fałszywego "wysłano".
    if (transport && !mailSent && !asariId) {
      return NextResponse.json(
        { error: `Nie udało się wysłać zgłoszenia. Zadzwoń: ${COMPANY.phoneDisplay}.` },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[KONTAKT] Błąd przetwarzania zgłoszenia:", error);
    return NextResponse.json(
      { error: `Wystąpił błąd. Zadzwoń do nas: ${COMPANY.phoneDisplay}.` },
      { status: 500 }
    );
  }
}
