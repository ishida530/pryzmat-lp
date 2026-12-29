import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { COMPANY } from "@/lib/constants";
import { parcelFormSchema } from "@/lib/schemas";
import { recordContactEvent } from "@/lib/contact-events";
import { sendMessage } from "@/lib/telegram";
import { buildAsariDraft, createAsariLead } from "@/lib/leads/asari";
import { escapeHtml } from "@/lib/leads/escape";
import { PARCEL_PLAN_LABEL, scoreParcelLead } from "@/lib/leads/rules";
import { smsDraft } from "@/lib/leads/sms";
import { hashIp, signLeadId } from "@/lib/leads/token";
import { insertLead, recentLeadsFromIp, updateLeadDelivery } from "@/lib/leads/store";
import { smtpFrom, smtpTransport } from "@/lib/leads/mailer";
import { cardHtml, cardSubject, cardText } from "@/lib/leads/emails";
import { normalizeChannel } from "@/lib/traffic-source";
import { parcelConfirmation } from "@/lib/leads/client-emails";
import { lookupParcel } from "@/lib/geo/uldk";
import { lookupMpzp } from "@/lib/geo/mpzp";
import { buildMiniResult, paszportSection } from "@/lib/geo/paszport";

// Paszport działki (docs/SPEC-paszport-dzialki-i-agent-zgloszen.md §2.7).
// Zgłoszenie jest ważniejsze niż mini-wynik: awaria ULDK/WMS nigdy nie blokuje leada.

export const dynamic = "force-dynamic";

const MIN_FILL_MS = 2000; // szybciej: bot albo autouzupełnianie — nie odrzucamy, oznaczamy do sprawdzenia
const MAX_PER_IP_PER_HOUR = 5;
// Łączny limit czasu na rejestry — klient czeka na ekranie, a zgłoszenie jest ważniejsze niż mini-wynik.
const REGISTRY_BUDGET_MS = 9000;

function withBudget<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), Math.max(0, ms)))]);
}

async function alertMailFailure(text: string, error: unknown) {
  console.error("[PASZPORT] Mail ze zgłoszeniem NIE wyszedł:", error, "\n", text);
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) return;
  try {
    await sendMessage(
      process.env.TELEGRAM_CHAT_ID,
      `⚠️ <b>Paszport działki: mail nie wyszedł</b>\n${escapeHtml(text).slice(0, 3000)}`
    );
  } catch (err) {
    console.error("[PASZPORT] Alarm Telegram też nie wyszedł:", err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json();
    const fakeSuccess = () => NextResponse.json({ success: true, result: null });

    if (typeof raw?.website === "string" && raw.website.trim() !== "") return fakeSuccess();
    // Za szybko wypełniony: zapisujemy i wysyłamy jako SPAM do sprawdzenia, żeby nie zgubić człowieka.
    const tooFast = typeof raw?.elapsedMs === "number" && raw.elapsedMs < MIN_FILL_MS;

    const parsed = parcelFormSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Uzupełnij wymagane pola." }, { status: 400 });
    }
    const data = parsed.data;

    const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    const ipHash = ip ? hashIp(ip) : "";
    if ((await recentLeadsFromIp(ipHash)) >= MAX_PER_IP_PER_HOUR) {
      return NextResponse.json(
        { error: `Za dużo zgłoszeń. Zadzwoń do nas: ${COMPANY.phoneDisplay}.` },
        { status: 429 }
      );
    }

    // Rejestry publiczne: ULDK (działka), potem plan miejscowy w środku działki.
    const started = Date.now();
    const parcel = await withBudget(lookupParcel(data.gmina, data.lokalizacja), REGISTRY_BUDGET_MS, {
      status: "error" as const,
      parcel: null,
    });
    const left = REGISTRY_BUDGET_MS - (Date.now() - started);
    const mpzp =
      parcel.parcel?.centroid && left > 1500
        ? await withBudget(lookupMpzp(parcel.parcel.centroid.x, parcel.parcel.centroid.y), left, {
            status: "error" as const,
            plan: null,
          })
        : null;
    const result = buildMiniResult(data.gmina, parcel, mpzp);

    const payload: Record<string, string> = {
      imie: data.imie ?? "",
      telefon: data.telefon,
      email: data.email ?? "",
      gmina: data.gmina,
      lokalizacja: data.lokalizacja,
      plan: PARCEL_PLAN_LABEL[data.plan],
      uwagi: data.uwagi ?? "",
      zgodaMarketing: data.zgodaMarketing ? "tak" : "",
      dzialkaId: result.parcel?.id ?? "",
      source: "paszport",
      kanal: normalizeChannel(raw.kanal),
    };
    for (const k of Object.keys(payload)) if (!payload[k]) delete payload[k];

    const parcelLabel = result.parcel ? `${result.parcel.region} ${result.parcel.number}` : data.lokalizacja;
    const card = scoreParcelLead(data.plan, data.uwagi ?? "", parcelLabel);
    if (tooFast) {
      card.priority = "spam";
      card.reasons.unshift("formularz wypełniony w mniej niż 2 s (bot albo autouzupełnianie) — sprawdź");
    }
    const sms = smsDraft(card);
    const id = randomUUID();
    const contactedUrl = `${COMPANY.website}/api/lead/${id}/kontakt?t=${signLeadId(id)}`;
    const extra = paszportSection(result, data.plan, Boolean(data.zgodaMarketing));

    await insertLead({
      id,
      source: "paszport",
      pagePath: "/dzialki/sprawdz",
      listingId: null,
      name: data.imie ?? "",
      phone: data.telefon,
      email: data.email ?? "",
      payload,
      card,
      ipHash,
    });

    const contact = { name: data.imie || "Paszport działki", phone: data.telefon, email: data.email || undefined };
    const transport = smtpTransport();
    const text = cardText(card, payload, sms, contactedUrl, extra);
    let mailSent = false;

    const [asariId] = await Promise.all([
      card.priority === "spam"
        ? Promise.resolve(null)
        : createAsariLead(contact, buildAsariDraft(card, payload, contact)),
      transport
        ? // `async`: błąd szablonu też trafia do alertMailFailure, a nie do ogólnego błędu 500.
          (async () =>
            transport.sendMail({
              from: smtpFrom("Paszport działki Marzdom"),
              to: process.env.SMTP_TO || COMPANY.email,
              replyTo: data.email || undefined,
              subject: `${cardSubject(card, data.imie || "bez imienia", data.telefon)} – ${parcelLabel.slice(0, 40)}`,
              html: cardHtml(card, payload, sms, contactedUrl, extra),
              text,
            }))()
            .then(
              () => { mailSent = true; },
              (error) => alertMailFailure(text, error)
            )
        : Promise.resolve(console.warn("[PASZPORT] SMTP nie skonfigurowany.\n", text)),
      // `async`: ewentualny błąd szablonu trafia do catch i nie blokuje zgłoszenia.
      transport && data.email && card.priority !== "spam"
        ? (async () =>
            transport.sendMail({
              from: smtpFrom(`${COMPANY.name} (${COMPANY.shortName})`),
              to: data.email,
              replyTo: COMPANY.email,
              ...parcelConfirmation({ name: data.imie, phone: data.telefon, plan: data.plan, result }),
            }))().catch((error) => console.warn("[PASZPORT] Potwierdzenie do klienta nie wyszło:", error))
        : Promise.resolve(),
    ]);

    await Promise.all([
      updateLeadDelivery(id, asariId, mailSent),
      recordContactEvent("formularz", "/dzialki/sprawdz", "paszport"),
    ]);

    if (transport && !mailSent && !asariId) {
      return NextResponse.json(
        { error: `Nie udało się wysłać zgłoszenia. Zadzwoń: ${COMPANY.phoneDisplay}.` },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error("[PASZPORT] Błąd przetwarzania zgłoszenia:", error);
    return NextResponse.json(
      { error: `Wystąpił błąd. Zadzwoń do nas: ${COMPANY.phoneDisplay}.` },
      { status: 500 }
    );
  }
}
