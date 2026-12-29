import { sql } from "@/lib/neon";
import { COMPANY } from "@/lib/constants";
import { escapeHtml } from "./escape";
import { INTENT_LABEL, PRIORITY_LABEL, type Intent, type Priority } from "./rules";
import { signLeadId } from "./token";
import { generalPlansReminder, type GeneralPlansReminder } from "@/lib/geo/plany-ogolne";

// Codzienny mail kontrolny dla biura (cron /api/cron/zgloszenia):
// - GORĄCE i CIEPŁE zgłoszenia z ostatnich 7 dni bez kliknięcia „Kontakt nawiązany”,
// - w poniedziałki podsumowanie minionego tygodnia (pilność, czas reakcji, kliknięcia tel/WhatsApp)
//   oraz przypomnienie o przeglądzie tabeli planów ogólnych (Paszport działki), gdy jest starsza niż 90 dni.

export interface PendingLead {
  id: string;
  created_at: string;
  priority: Priority;
  name: string;
  phone: string;
  intent: Intent | null;
  intent_label: string | null;
  property_type: string | null;
}

export interface WeeklyStats {
  byPriority: Record<Priority, number>;
  contacted: number; // zgłoszenia (bez spamu) z kliknięciem „Kontakt nawiązany”
  medianReactionMin: number | null;
  clicks: { tel: number; whatsapp: number; formularz: number };
  plansReminder: GeneralPlansReminder | null; // null = tabela planów ogólnych aktualna
}

export async function pendingHotLeads(): Promise<PendingLead[]> {
  return (await sql`
    select id, created_at, priority, name, phone,
           card->>'intent' as intent, card->>'intentLabel' as intent_label, card->>'propertyType' as property_type
    from leads
    where priority in ('goracy', 'cieply')
      and contacted_at is null
      and created_at > now() - interval '7 days'
    order by case priority when 'goracy' then 0 else 1 end, created_at
  `) as PendingLead[];
}

export async function weeklyStats(): Promise<WeeklyStats> {
  const [priorities, reaction, clicks] = await Promise.all([
    sql`
      select priority, count(*)::int as n from leads
      where created_at > now() - interval '7 days'
      group by priority
    `,
    sql`
      select count(*)::int as contacted,
             percentile_cont(0.5) within group (order by extract(epoch from contacted_at - created_at) / 60) as median_min
      from leads
      where created_at > now() - interval '7 days'
        and priority <> 'spam'
        and contacted_at is not null
    `,
    sql`
      select type, count(*)::int as n from contact_events
      where created_at > now() - interval '7 days'
      group by type
    `,
  ]);

  const byPriority: Record<Priority, number> = { goracy: 0, cieply: 0, zimny: 0, spam: 0 };
  for (const row of priorities as { priority: Priority; n: number }[]) {
    if (row.priority in byPriority) byPriority[row.priority] = row.n;
  }
  const r = (reaction[0] ?? {}) as { contacted?: number; median_min?: number | string | null };
  const median = r.median_min === null || r.median_min === undefined ? null : Math.round(Number(r.median_min));
  const clickCounts = { tel: 0, whatsapp: 0, formularz: 0 };
  for (const row of clicks as { type: string; n: number }[]) {
    if (row.type in clickCounts) clickCounts[row.type as keyof typeof clickCounts] = row.n;
  }
  return {
    byPriority,
    contacted: r.contacted ?? 0,
    medianReactionMin: median,
    clicks: clickCounts,
    plansReminder: generalPlansReminder(),
  };
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("pl-PL", {
    timeZone: "Europe/Warsaw",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

function duration(min: number): string {
  if (min < 60) return `${min} min`;
  if (min < 48 * 60) return `${Math.floor(min / 60)} h ${min % 60} min`;
  return `${Math.round(min / 60 / 24)} dni`;
}

// Link „Kontakt nawiązany” do zgłoszenia. Bez sekretu raport i tak wychodzi, tylko bez linku.
function contactedUrl(id: string): string | null {
  try {
    return `${COMPANY.website}/api/lead/${id}/kontakt?t=${signLeadId(id)}`;
  } catch {
    return null;
  }
}

const what = (l: PendingLead) =>
  [l.intent_label ?? (l.intent ? INTENT_LABEL[l.intent] : null), l.property_type].filter(Boolean).join(" – ");

// Paszport działki podaje status planu ogólnego z ręcznej tabeli (lib/geo/plany-ogolne.ts).
// Bez przeglądu co kilka miesięcy klient dostałby stare dane — stąd przypomnienie w raporcie.
const plansIntro = (p: GeneralPlansReminder) =>
  p.daysSince >= 0
    ? `Tabela planów ogólnych w Paszporcie działki była sprawdzana ${p.checkedAt} (${p.daysSince} dni temu).`
    : `Data sprawdzenia tabeli planów ogólnych („${p.checkedAt}”) ma zły format.`;
const PLANS_HOWTO =
  "Otwórz linki i porównaj status z tabelą w lib/geo/plany-ogolne.ts; zmiany (i nową datę) wpisuje programista — instrukcja: docs/PLANY-OGOLNE-aktualizacja.md.";
const planStatusLabel = (s: string) => (s === "do_sprawdzenia" ? "do sprawdzenia – możliwa zmiana" : "obowiązuje");

function plansReminderText(p: GeneralPlansReminder): string[] {
  return [
    "PRZYPOMNIENIE: SPRAWDŹ PLANY OGÓLNE GMIN",
    "",
    plansIntro(p),
    PLANS_HOWTO,
    "",
    ...p.links.map((l) => `- ${l.gmina} (${planStatusLabel(l.status)}): ${l.url}`),
  ];
}

function plansReminderHtml(p: GeneralPlansReminder): string {
  return `<h2 style="font-size:18px;color:#B45309;margin:28px 0 8px">Przypomnienie: sprawdź plany ogólne gmin</h2>
    <p style="margin:0 0 8px;color:#4B5563">${escapeHtml(plansIntro(p))} ${escapeHtml(PLANS_HOWTO)}</p>
    <ul style="margin:0;padding-left:18px;font-size:14px">${p.links
      .map(
        (l) =>
          `<li><a href="${escapeHtml(l.url)}" style="color:#1B3A6B">${escapeHtml(l.gmina)}</a> <span style="color:#6B7280">(${escapeHtml(planStatusLabel(l.status))})</span></li>`
      )
      .join("")}</ul>`;
}

export function reportSubject(pending: PendingLead[], weekly: WeeklyStats | null): string {
  const parts: string[] = [];
  if (pending.length) parts.push(`${pending.length} bez kontaktu`);
  if (weekly) parts.push("podsumowanie tygodnia");
  if (weekly?.plansReminder) parts.push("sprawdź plany ogólne");
  return `[Zgłoszenia] ${parts.join(" + ")} – ${COMPANY.shortName}`;
}

export function reportText(pending: PendingLead[], weekly: WeeklyStats | null): string {
  const lines: string[] = [];
  if (pending.length) {
    lines.push("GORĄCE i CIEPŁE zgłoszenia z ostatnich 7 dni bez potwierdzonego kontaktu:", "");
    for (const l of pending) {
      const url = contactedUrl(l.id);
      lines.push(`- [${PRIORITY_LABEL[l.priority]}] ${when(l.created_at)} · ${l.name || "(bez imienia)"}, ${l.phone}${what(l) ? ` · ${what(l)}` : ""}`);
      if (url) lines.push(`  Kontakt nawiązany: ${url}`);
    }
    lines.push("", "Jeśli kontakt już był, kliknij „Kontakt nawiązany” — zgłoszenie zniknie z tej listy.");
  }
  if (weekly) {
    if (lines.length) lines.push("", "");
    const total = weekly.byPriority.goracy + weekly.byPriority.cieply + weekly.byPriority.zimny;
    lines.push(
      "PODSUMOWANIE OSTATNICH 7 DNI",
      "",
      `Zgłoszenia: ${total} (GORĄCE ${weekly.byPriority.goracy}, CIEPŁE ${weekly.byPriority.cieply}, ZIMNE ${weekly.byPriority.zimny}), SPAM ${weekly.byPriority.spam}`,
      `Potwierdzony kontakt: ${weekly.contacted} z ${total}`,
      `Mediana czasu reakcji: ${weekly.medianReactionMin === null ? "brak danych (nikt nie kliknął „Kontakt nawiązany”)" : duration(weekly.medianReactionMin)}`,
      `Kliknięcia na stronie: telefon ${weekly.clicks.tel}, WhatsApp ${weekly.clicks.whatsapp}; wysłane formularze ${weekly.clicks.formularz}`
    );
    if (weekly.plansReminder) lines.push("", "", ...plansReminderText(weekly.plansReminder));
  }
  lines.push("", `Raport automatyczny z ${COMPANY.website.replace(/^https?:\/\//, "")} (codziennie rano).`);
  return lines.join("\n");
}

export function reportHtml(pending: PendingLead[], weekly: WeeklyStats | null): string {
  const color: Record<string, string> = { goracy: "#C0392B", cieply: "#D97706" };
  const pendingHtml = pending.length
    ? `<h2 style="font-size:18px;color:#1B3A6B;margin:0 0 8px">Bez potwierdzonego kontaktu (${pending.length})</h2>
       <p style="margin:0 0 12px;color:#4B5563">GORĄCE i CIEPŁE zgłoszenia z ostatnich 7 dni. Jeśli kontakt już był, kliknij „Kontakt nawiązany” — zgłoszenie zniknie z listy.</p>
       <table style="border-collapse:collapse;width:100%;font-size:14px">${pending
         .map((l) => {
           const url = contactedUrl(l.id);
           return `<tr style="border-top:1px solid #E5E7EB">
             <td style="padding:8px 10px 8px 0;vertical-align:top;white-space:nowrap"><b style="color:${color[l.priority] ?? "#374151"}">${PRIORITY_LABEL[l.priority]}</b><br><span style="color:#6B7280;font-size:12px">${escapeHtml(when(l.created_at))}</span></td>
             <td style="padding:8px 0;vertical-align:top"><b>${escapeHtml(l.name || "(bez imienia)")}</b> · <a href="tel:${escapeHtml(l.phone)}" style="color:#1B3A6B">${escapeHtml(l.phone)}</a>${what(l) ? `<br><span style="color:#4B5563">${escapeHtml(what(l))}</span>` : ""}${url ? `<br><a href="${escapeHtml(url)}" style="color:#15803D;font-weight:700">✓ Kontakt nawiązany</a>` : ""}</td>
           </tr>`;
         })
         .join("")}</table>`
    : "";

  const weeklyHtml = weekly
    ? (() => {
        const total = weekly.byPriority.goracy + weekly.byPriority.cieply + weekly.byPriority.zimny;
        const row = (label: string, value: string) =>
          `<tr><td style="padding:4px 14px 4px 0;color:#1B3A6B;font-weight:600;white-space:nowrap">${label}</td><td style="padding:4px 0">${escapeHtml(value)}</td></tr>`;
        return `<h2 style="font-size:18px;color:#1B3A6B;margin:${pending.length ? "28px" : "0"} 0 8px">Podsumowanie ostatnich 7 dni</h2>
          <table style="border-collapse:collapse;font-size:14px">
            ${row("Zgłoszenia", `${total} (GORĄCE ${weekly.byPriority.goracy}, CIEPŁE ${weekly.byPriority.cieply}, ZIMNE ${weekly.byPriority.zimny})`)}
            ${row("SPAM", String(weekly.byPriority.spam))}
            ${row("Potwierdzony kontakt", `${weekly.contacted} z ${total}`)}
            ${row("Mediana czasu reakcji", weekly.medianReactionMin === null ? "brak danych (nikt nie kliknął „Kontakt nawiązany”)" : duration(weekly.medianReactionMin))}
            ${row("Kliknięcia: telefon", String(weekly.clicks.tel))}
            ${row("Kliknięcia: WhatsApp", String(weekly.clicks.whatsapp))}
            ${row("Wysłane formularze", String(weekly.clicks.formularz))}
          </table>${weekly.plansReminder ? plansReminderHtml(weekly.plansReminder) : ""}`;
      })()
    : "";

  return `<div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827">
    ${pendingHtml}${weeklyHtml}
    <p style="margin:24px 0 0;font-size:11px;color:#9ca3af">Raport automatyczny z ${escapeHtml(COMPANY.website)} (codziennie rano).</p>
  </div>`;
}
