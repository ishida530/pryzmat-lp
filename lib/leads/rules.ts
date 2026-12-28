// Reguły pilności zgłoszeń — deterministyczne, bez AI (docs/SPEC-paszport-dzialki-i-agent-zgloszen.md §1.5).
// Zasada nadrzędna: sprzedający zawsze przed kupującym, bo to on daje biuru ofertę.

export type Priority = "goracy" | "cieply" | "zimny" | "spam";
export type Intent = "sprzedaz" | "kupno" | "wynajem" | "zarzadzanie" | "inne";

export interface LeadOffer {
  title: string;
  price: number;
  location: string;
  status: string;
  slug: string;
}

export interface LeadCard {
  priority: Priority;
  intent: Intent;
  reasons: string[];
  propertyType: string | null;
  questions: string[];
  offer: LeadOffer | null;
  kind?: "paszport"; // zgłoszenie z /dzialki/sprawdz
  parcelLabel?: string; // np. "Maruny 123/4" — do SMS-a
}

export const PRIORITY_LABEL: Record<Priority, string> = {
  goracy: "GORĄCY",
  cieply: "CIEPŁY",
  zimny: "ZIMNY",
  spam: "SPAM",
};

export const PRIORITY_DEADLINE: Record<Priority, string> = {
  goracy: "oddzwoń w ciągu 1 godziny (poza godzinami pracy: do 9:00 następnego dnia)",
  cieply: "kontakt tego samego dnia roboczego",
  zimny: "kontakt do 2 dni roboczych",
  spam: "prawdopodobnie spam — sprawdź i zignoruj",
};

export const INTENT_LABEL: Record<Intent, string> = {
  sprzedaz: "Sprzedający",
  kupno: "Kupujący",
  wynajem: "Wynajem",
  zarzadzanie: "Zarządzanie najmem",
  inne: "Inne",
};

const PROPERTY_LABEL: Record<string, string> = {
  mieszkanie: "mieszkanie",
  dom: "dom",
  dzialka: "działka",
  inne: "inna nieruchomość",
};

const RE = {
  spamLink: /(https?:\/\/|www\.)/i,
  spamOffer: /\b(seo|pozycjonowa|backlink|reklam|kampani|marketing|crypto|kryptowalut|bitcoin|casino|kasyn|pożyczk|lead[sy]?\b)/i,
  viewingOrPrice: /(obejrz|zobaczy|oglądan|prezentac|cen[aęy]|negocj|ile kosztuje|aktualn)/i,
  urgent: /(pilne|pilnie|szybk|od zaraz|w tym miesiącu|do 3 mies|do trzech mies|\b\d{1,2}[.\/]\d{1,2}(?:[.\/]\d{2,4})?\b)/i,
  cash: /(gotówk|got[oó]wk|mam decyzj|decyzj[aęi] kredyt|kredyt przyznan)/i,
  sellWords: /(sprzeda[mćż]|sprzedać|wystawi|chcę sprzeda|mam działk|oddam w pośredn)/i,
  budgetOrLocation: /(\d+\s?(tys|zł|k\b)|budżet|olsztyn|barczew|purd|dywit|jonkow|gietrzwał|stawigud|wilczkow|marun|gad[yó]|radost|biesow|faryn|kierz|ruszajn)/i,
  creditOrDocs: /(kredyt|hipotek|dokument|księg[aię] wieczyst|akt notarial)/i,
};

function detectIntent(p: Record<string, string>): Intent {
  if (p.cel === "sprzedaz" || p.szukasz === "sprzedaz") return "sprzedaz";
  if (p.cel === "zarzadzanie" || p.szukasz === "zarzadzanie") return "zarzadzanie";
  if (p.cel === "wynajem" || p.szukasz === "wynajem") return "wynajem";
  if (p.szukasz === "kupno" || p.ofertaId) return "kupno";
  if (RE.sellWords.test(p.wiadomosc ?? "")) return "sprzedaz";
  return "inne";
}

function questionsFor(intent: Intent, propertyType: string | null): string[] {
  if (intent === "sprzedaz") {
    return propertyType === "działka" || propertyType === null
      ? [
          "Gdzie dokładnie: miejscowość i numer działki?",
          "Czy jest księga wieczysta i jeden właściciel?",
          "Czy jest dojazd do drogi publicznej i warunki zabudowy lub plan?",
        ]
      : [
          "Gdzie i jaki metraż?",
          "Czy jest księga wieczysta, kredyt na nieruchomości?",
          "Kiedy chce sprzedać i jakiej ceny oczekuje?",
        ];
  }
  if (intent === "kupno") {
    return [
      "Jaki budżet i czy finansowanie gotówką czy kredytem?",
      "W jakim terminie chce kupić?",
      "Czy pomóc z kredytem (bezpłatna pomoc kredytowa)?",
    ];
  }
  if (intent === "wynajem" || intent === "zarzadzanie") {
    return [
      "Jaka nieruchomość i gdzie?",
      "Od kiedy?",
      "Wynajem jednorazowy czy stałe zarządzanie?",
    ];
  }
  return ["Czego dokładnie dotyczy sprawa?", "Gdzie (miejscowość)?", "Jaki termin?"];
}

export function scoreLead(payload: Record<string, string>, offer: LeadOffer | null): LeadCard {
  const text = payload.wiadomosc ?? "";
  const intent = detectIntent(payload);
  const propertyType = payload.rodzajNieruchomosci
    ? PROPERTY_LABEL[payload.rodzajNieruchomosci] ?? payload.rodzajNieruchomosci
    : null;
  const reasons: string[] = [];

  // SPAM — tylko gdy nie ma deklaracji sprzedaży (sprzedający zawsze wygrywa).
  if (intent !== "sprzedaz" && (RE.spamOffer.test(text) || (RE.spamLink.test(text) && !offer))) {
    reasons.push(RE.spamOffer.test(text) ? "oferta usług / reklama w treści" : "link w treści");
    return { priority: "spam", intent: "inne", reasons, propertyType, questions: [], offer };
  }

  let priority = "zimny" as Priority; // `as`: zmieniane w hot(), TS nie widzi tego w zawężaniu typów
  const hot = (reason: string) => {
    priority = "goracy";
    reasons.push(reason);
  };

  if (intent === "sprzedaz") hot("chce sprzedać");
  if (payload.source === "barczewo_lead") hot("inwestor — działka wielorodzinna Barczewo");
  if (offer && RE.viewingOrPrice.test(text)) hot("pyta o konkretną ofertę: oglądanie lub cena");
  if (RE.urgent.test(text)) hot("pilny termin w treści");
  if (RE.cash.test(text)) hot("gotówka lub decyzja kredytowa");

  if (priority !== "goracy") {
    if (offer) {
      priority = "cieply";
      reasons.push("pyta o konkretną ofertę");
    } else if (intent === "kupno" && RE.budgetOrLocation.test(text)) {
      priority = "cieply";
      reasons.push("kupno z lokalizacją lub budżetem");
    } else if (intent === "wynajem" || intent === "zarzadzanie") {
      priority = "cieply";
      reasons.push(intent === "wynajem" ? "wynajem" : "zarządzanie najmem");
    } else if (RE.creditOrDocs.test(text)) {
      priority = "cieply";
      reasons.push("pytanie o kredyt lub dokumenty");
    } else {
      reasons.push("ogólne pytanie bez lokalizacji, budżetu i terminu");
    }
  }

  return {
    priority,
    intent,
    reasons: reasons.slice(0, 3),
    propertyType,
    questions: questionsFor(intent, propertyType),
    offer,
  };
}

// Paszport działki (SPEC §2.3 pkt 3): sprzedaż = GORĄCY, wycena = CIEPŁY, budowa i kupno = ZIMNY.
export type ParcelPlan = "sprzedaz" | "wartosc" | "budowa" | "kupno";

export const PARCEL_PLAN_LABEL: Record<ParcelPlan, string> = {
  sprzedaz: "chce sprzedać (do 12 mies.)",
  wartosc: "sprawdza, ile jest warta",
  budowa: "chce budować",
  kupno: "chce ją kupić",
};

export function scoreParcelLead(plan: ParcelPlan, notes: string, parcelLabel: string): LeadCard {
  const base = { propertyType: "działka", offer: null, kind: "paszport" as const, parcelLabel };
  if (plan !== "sprzedaz" && (RE.spamOffer.test(notes) || RE.spamLink.test(notes))) {
    return { ...base, priority: "spam", intent: "inne", reasons: ["oferta usług lub link w uwagach"], questions: [] };
  }
  const ownerQuestions = [
    "Czy jest księga wieczysta i kto jest właścicielem (współwłaściciele)?",
    "Jaki jest dojazd: droga publiczna, wewnętrzna czy służebność?",
    "Co jest w pobliżu z mediów (prąd, woda, kanalizacja, gaz)?",
  ];
  if (plan === "sprzedaz") {
    return { ...base, priority: "goracy", intent: "sprzedaz", reasons: ["właściciel chce sprzedać działkę w ciągu 12 miesięcy"], questions: ownerQuestions };
  }
  if (plan === "wartosc") {
    return {
      ...base,
      priority: "cieply",
      intent: "sprzedaz",
      reasons: ["właściciel sprawdza wartość działki — potencjalny sprzedający"],
      questions: [...ownerQuestions.slice(0, 2), "Czy rozważa sprzedaż i w jakim terminie?"],
    };
  }
  if (plan === "budowa") {
    return {
      ...base,
      priority: "zimny",
      intent: "inne",
      reasons: ["chce budować na działce"],
      questions: ["Czy działka jest już jego, czy dopiero ją kupuje?", "Czy potrzebuje pomocy z warunkami zabudowy lub dokumentami?", "Czy rozważa kredyt (bezpłatna pomoc kredytowa)?"],
    };
  }
  return {
    ...base,
    priority: "zimny",
    intent: "kupno",
    reasons: ["chce kupić tę działkę"],
    questions: ["Czy działka jest wystawiona na sprzedaż (nasza oferta, inne biuro, właściciel)?", "Jaki budżet i finansowanie?", "W jakim terminie chce kupić?"],
  };
}
