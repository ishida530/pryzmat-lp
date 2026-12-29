import { sql } from "@/lib/neon";
import { COMPANY } from "@/lib/constants";
import { CHANNEL_LABEL, UNKNOWN_CHANNEL, normalizeChannel, type Channel } from "@/lib/traffic-source";
import { escapeHtml } from "./escape";
import { INTENT_LABEL, PRIORITY_LABEL, type Intent, type Priority } from "./rules";
import { signLeadId } from "./token";
import { PRIORITY_COLOR } from "./emails";
import {
  COLOR,
  SITE_LABEL,
  callout,
  dataTable,
  emailLayout,
  heading1,
  link,
  list,
  paragraph,
  phoneDigits,
  section,
  small,
  textFooter,
} from "@/lib/email/layout";
import type { ListingIssues } from "@/lib/listing-audit";
import { generalPlansReminder, type GeneralPlansReminder } from "@/lib/geo/plany-ogolne";

// Codzienny mail kontrolny dla biura (cron /api/cron/zgloszenia):
// - GORĄCE i CIEPŁE zgłoszenia z ostatnich 7 dni bez kliknięcia „Kontakt nawiązany”,
// - w poniedziałki podsumowanie minionego tygodnia (pilność, czas reakcji, kliknięcia tel/WhatsApp, źródła wejść)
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

export interface ChannelStat {
  channel: Channel;
  leads: number; // bez spamu
  hot: number;
  warm: number;
  tel: number;
  whatsapp: number;
}

export interface WeeklyStats {
  byPriority: Record<Priority, number>;
  contacted: number; // zgłoszenia (bez spamu) z kliknięciem „Kontakt nawiązany”
  medianReactionMin: number | null;
  clicks: { tel: number; whatsapp: number; formularz: number };
  channels: ChannelStat[]; // tylko kanały z ruchem, od największej liczby zgłoszeń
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

// Wiersze z bazy → źródła. Wartości spoza listy (stare wpisy, brak pola) trafiają do „Nieustalone”.
export function channelStats(
  leadRows: { kanal: string | null; priority: string; n: number }[],
  clickRows: { type: string; source: string | null; n: number }[]
): ChannelStat[] {
  const stats = new Map<Channel, ChannelStat>();
  const at = (value: string | null) => {
    const channel = normalizeChannel(value);
    const stat = stats.get(channel) ?? { channel, leads: 0, hot: 0, warm: 0, tel: 0, whatsapp: 0 };
    stats.set(channel, stat);
    return stat;
  };
  for (const { kanal, priority, n } of leadRows) {
    if (priority === "spam") continue;
    const stat = at(kanal);
    stat.leads += n;
    if (priority === "goracy") stat.hot += n;
    if (priority === "cieply") stat.warm += n;
  }
  for (const { type, source, n } of clickRows) {
    if (type === "tel" || type === "whatsapp") at(source)[type] += n; // „formularz” ma w source nazwę formularza
  }
  const unknownLast = (s: ChannelStat) => (s.channel === UNKNOWN_CHANNEL ? 1 : 0);
  return Array.from(stats.values()).sort(
    (a, b) => unknownLast(a) - unknownLast(b) || b.leads - a.leads || b.tel + b.whatsapp - (a.tel + a.whatsapp)
  );
}

export async function weeklyStats(): Promise<WeeklyStats> {
  const [priorities, reaction, clicks, channelLeads] = await Promise.all([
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
      select type, source, count(*)::int as n from contact_events
      where created_at > now() - interval '7 days'
      group by type, source
    `,
    sql`
      select payload->>'kanal' as kanal, priority, count(*)::int as n from leads
      where created_at > now() - interval '7 days' and priority <> 'spam'
      group by 1, 2
    `,
  ]);

  const byPriority: Record<Priority, number> = { goracy: 0, cieply: 0, zimny: 0, spam: 0 };
  for (const row of priorities as { priority: Priority; n: number }[]) {
    if (row.priority in byPriority) byPriority[row.priority] = row.n;
  }
  const r = (reaction[0] ?? {}) as { contacted?: number; median_min?: number | string | null };
  const median = r.median_min === null || r.median_min === undefined ? null : Math.round(Number(r.median_min));
  const clickCounts = { tel: 0, whatsapp: 0, formularz: 0 };
  const clickRows = clicks as { type: string; source: string | null; n: number }[];
  for (const row of clickRows) {
    if (row.type in clickCounts) clickCounts[row.type as keyof typeof clickCounts] += row.n;
  }
  return {
    byPriority,
    contacted: r.contacted ?? 0,
    medianReactionMin: median,
    clicks: clickCounts,
    channels: channelStats(channelLeads as { kanal: string | null; priority: string; n: number }[], clickRows),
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
  return section(
    "Przypomnienie: sprawdź plany ogólne gmin",
    callout(`${escapeHtml(plansIntro(p))} ${escapeHtml(PLANS_HOWTO)}`, PRIORITY_COLOR.cieply.bg) +
      `<div style="height:12px;line-height:12px;font-size:0">&nbsp;</div>` +
      list(p.links.map((l) => `${link(l.url, l.gmina)} (${escapeHtml(planStatusLabel(l.status))})`))
  );
}

const CHANNELS_TITLE = "Skąd przyszli klienci (7 dni, bez spamu)";
const FEW_LEADS = 20; // poniżej tylu zgłoszeń różnice między źródłami to przypadek
const FEW_LEADS_NOTE = "Mało danych: to informacja, nie wniosek.";
const NO_CHANNELS = "Brak zgłoszeń i kliknięć.";
const fewLeads = (channels: ChannelStat[]) => channels.reduce((sum, c) => sum + c.leads, 0) < FEW_LEADS;

const channelValue = (c: ChannelStat) =>
  `zgłoszenia ${c.leads} (gorące ${c.hot}, ciepłe ${c.warm}); kliknięcia: telefon ${c.tel}, WhatsApp ${c.whatsapp}`;

function channelsText(channels: ChannelStat[]): string[] {
  return [
    CHANNELS_TITLE.toUpperCase(),
    "",
    ...(channels.length ? channels.map((c) => `- ${CHANNEL_LABEL[c.channel]}: ${channelValue(c)}`) : [NO_CHANNELS]),
    ...(fewLeads(channels) ? [FEW_LEADS_NOTE] : []),
  ];
}

function channelsHtml(channels: ChannelStat[]): string {
  return section(
    CHANNELS_TITLE,
    (channels.length
      ? dataTable(channels.map((c) => ({ label: CHANNEL_LABEL[c.channel], valueHtml: escapeHtml(channelValue(c)) })))
      : paragraph(NO_CHANNELS, "margin:0;font-size:15px;")) + (fewLeads(channels) ? small(FEW_LEADS_NOTE) : "")
  );
}

const REPORT_NOTE = `Raport automatyczny z ${SITE_LABEL} (codziennie rano).`;
const NO_REACTION_DATA = "brak danych (nikt nie kliknął „Kontakt nawiązany”)";

const AUDIT_TITLE = "Oferty do poprawienia w ASARI";
const AUDIT_NOTE =
  "Automatyczne porównanie danych z ASARI. Umów ten raport nie sprawdza.";

function auditText(offers: ListingIssues[]): string[] {
  return [
    `${AUDIT_TITLE.toUpperCase()} (${offers.length})`,
    "",
    ...offers.map((o) => `- ${o.listingId} · ${o.title}: ${o.issues.join("; ")}`),
    "",
    AUDIT_NOTE,
  ];
}

function auditHtml(offers: ListingIssues[]): string {
  return section(
    `${AUDIT_TITLE} (${offers.length})`,
    list(offers.map((o) => `<strong>${escapeHtml(o.listingId)}</strong> &middot; ${escapeHtml(o.title)}<br>${escapeHtml(o.issues.join("; "))}`)) +
      small(AUDIT_NOTE)
  );
}

export function reportSubject(pending: PendingLead[], weekly: WeeklyStats | null, offers: ListingIssues[] = []): string {
  const parts: string[] = [];
  if (pending.length) parts.push(`${pending.length} bez kontaktu`);
  if (weekly) parts.push("podsumowanie tygodnia");
  if (weekly?.plansReminder) parts.push("sprawdź plany ogólne");
  if (offers.length) parts.push(`oferty do poprawienia: ${offers.length}`);
  return `[Zgłoszenia] ${parts.join(" + ")} – ${COMPANY.shortName}`;
}

export function reportText(pending: PendingLead[], weekly: WeeklyStats | null, offers: ListingIssues[] = []): string {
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
      `Mediana czasu reakcji: ${weekly.medianReactionMin === null ? NO_REACTION_DATA : duration(weekly.medianReactionMin)}`,
      `Kliknięcia na stronie: telefon ${weekly.clicks.tel}, WhatsApp ${weekly.clicks.whatsapp}; wysłane formularze ${weekly.clicks.formularz}`
    );
    lines.push("", "", ...channelsText(weekly.channels));
    if (weekly.plansReminder) lines.push("", "", ...plansReminderText(weekly.plansReminder));
  }
  if (offers.length) lines.push(...(lines.length ? ["", ""] : []), ...auditText(offers));
  lines.push("", REPORT_NOTE, "", textFooter());
  return lines.join("\n");
}

function badge(priority: Priority): string {
  const c = PRIORITY_COLOR[priority];
  return `<span style="background-color:${c.bg};color:${c.fg};font-size:12px;font-weight:700;padding:3px 8px;border-radius:4px">${PRIORITY_LABEL[priority]}</span>`;
}

function pendingRow(l: PendingLead): string {
  const url = contactedUrl(l.id);
  const dial = phoneDigits(l.phone);
  return `<tr><td style="padding:14px 0;border-top:1px solid ${COLOR.line};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:${COLOR.ink};word-break:break-word">
${badge(l.priority)} &nbsp;<span style="font-size:13px;color:${COLOR.muted}">${escapeHtml(when(l.created_at))}</span><br>
<strong>${escapeHtml(l.name || "(bez imienia)")}</strong> &middot; ${dial ? link(`tel:${dial}`, l.phone, COLOR.navy) : escapeHtml(l.phone)}${what(l) ? `<br><span style="color:${COLOR.muted}">${escapeHtml(what(l))}</span>` : ""}${url ? `<br><strong>${link(url, "✓ Kontakt nawiązany", COLOR.green)}</strong>` : ""}</td></tr>`;
}

function tiles(by: Record<Priority, number>): string {
  const labels: [Priority, string][] = [["goracy", "GORĄCE"], ["cieply", "CIEPŁE"], ["zimny", "ZIMNE"], ["spam", "SPAM"]];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;margin:0 0 16px"><tr>${labels
    .map(
      ([key, label]) =>
        `<td width="25%" align="center" bgcolor="${COLOR.tint}" style="background-color:${COLOR.tint};border-top:4px solid ${PRIORITY_COLOR[key].bg};border-right:2px solid #ffffff;border-left:2px solid #ffffff;padding:10px 2px;font-family:Arial,Helvetica,sans-serif;color:${COLOR.ink}"><div style="font-size:24px;line-height:1.2;font-weight:700">${by[key]}</div><div style="font-size:12px;line-height:1.5">${label}</div></td>`
    )
    .join("")}</tr></table>`;
}

export function reportHtml(pending: PendingLead[], weekly: WeeklyStats | null, offers: ListingIssues[] = []): string {
  const pendingHtml = pending.length
    ? section(
        `Bez potwierdzonego kontaktu (${pending.length})`,
        paragraph(
          "GORĄCE i CIEPŁE zgłoszenia z ostatnich 7 dni. Jeśli kontakt już był, kliknij „Kontakt nawiązany” — zgłoszenie zniknie z listy.",
          `font-size:15px;color:${COLOR.muted};`
        ) + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${pending.map(pendingRow).join("")}</table>`
      )
    : "";

  const total = weekly ? weekly.byPriority.goracy + weekly.byPriority.cieply + weekly.byPriority.zimny : 0;
  const weeklyHtml = weekly
    ? section(
        "Podsumowanie ostatnich 7 dni",
        tiles(weekly.byPriority) +
          dataTable(
            [
              ["Zgłoszenia (bez spamu)", String(total)],
              ["Potwierdzony kontakt", `${weekly.contacted} z ${total}`],
              ["Mediana czasu reakcji", weekly.medianReactionMin === null ? NO_REACTION_DATA : duration(weekly.medianReactionMin)],
              ["Kliknięcia: telefon", String(weekly.clicks.tel)],
              ["Kliknięcia: WhatsApp", String(weekly.clicks.whatsapp)],
              ["Wysłane formularze", String(weekly.clicks.formularz)],
            ].map(([label, value]) => ({ label, valueHtml: escapeHtml(value) }))
          )
      ) + channelsHtml(weekly.channels) + (weekly.plansReminder ? plansReminderHtml(weekly.plansReminder) : "")
    : "";

  const title = pending.length ? "Zgłoszenia czekają na kontakt" : weekly ? "Podsumowanie tygodnia" : AUDIT_TITLE;
  return emailLayout({
    title,
    preheader: [
      pending.length ? `${pending.length} bez potwierdzonego kontaktu` : "",
      weekly ? `ostatnie 7 dni – zgłoszenia: ${total}, potwierdzony kontakt: ${weekly.contacted}` : "",
      offers.length ? `oferty do poprawienia: ${offers.length}` : "",
    ]
      .filter(Boolean)
      .join(" · "),
    bodyHtml: heading1(title) + pendingHtml + weeklyHtml + (offers.length ? auditHtml(offers) : ""),
    footerHtml: `<div>${escapeHtml(REPORT_NOTE)}</div>`,
  });
}
