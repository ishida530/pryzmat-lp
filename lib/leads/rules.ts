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
  intentLabel?: string; // np. „Właściciel – sprawdza wartość” zamiast ogólnego INTENT_LABEL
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
  goracy: "oddzwoń w ciągu 1 godziny (poza godzinami pracy: zaraz po otwarciu biura)",
  cieply: "kontakt tego samego dnia roboczego",
  zimny: "kontakt najpóźniej następnego dnia — tyle obiecujemy klientowi",
  spam: "prawdopodobnie spam — przejrzyj; jeśli to reklama, zignoruj",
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
  // Link sam w sobie nie jest spamem (klienci wklejają ogłoszenia z portali) — tylko dopisujemy powód.
  link: /(https?:\/\/|www\.)/i,
  // Oferty usług dla biura. „reklam(?!acj)” — nie łapie „reklamacji”.
  spamOffer: /\b(seo|pozycjonowa|backlink|reklam(?!acj)|crypto|kryptowalut|bitcoin|casino|kasyn|lead[sy]?\b|guest post|link building)/i,
  viewingOrPrice: /(obejrz|zobaczy|oglądan|prezentac|cen[aęy]|negocj|ile kosztuje|aktualn)/i,
  // Daty tylko z przyimkiem („do 15.01”), żeby nie łapać numerów działek („12/3”) ani metrażu („48.5”).
  urgent: /(pilne|pilnie|od zaraz|w tym miesiącu|do końca (?:miesiąca|roku)|do 3 mies|do trzech mies|\b(?:do|od|na|dnia)\s+(?:[12]?\d|3[01])\.(?:0?[1-9]|1[0-2])\b)/i,
  cash: /(gotówk|got[oó]wk|mam decyzj|decyzj[aęi] kredyt|kredyt przyznan)/i,
  sellWords: /(sprzeda[mćż]|sprzedać|do sprzedania|wystawi|mam działk|oddam w pośredn|wycen|ile (?:jest |będzie )?wart|ile (?:mogę|można) (?:dostać|uzyskać))/i,
  budgetOrLocation: /(\d+\s?(tys|zł|k\b)|budżet|olsztyn|barczew|purd|dywit|jonkow|gietrzwał|stawigud|wilczkow|marun|gad[yó]|radost|biesow|faryn|kierz|ruszajn)/i,
  creditOrDocs: /(kredyt|hipotek|dokument|księg[aię] wieczyst|akt notarial)/i,
};

function detectIntent(p: Record<string, string>): Intent {
  if (p.cel === "sprzedaz" || p.szukasz === "sprzedaz") return "sprzedaz";
  if (p.cel === "zarzadzanie" || p.szukasz === "zarzadzanie") return "zarzadzanie";
  if (p.cel === "wynajem" || p.szukasz === "wynajem") return "wynajem";
  // „Chcę sprzedać mieszkanie i kupić dom” — sprzedający wygrywa także przy wyborze „kupno”.
  if (!p.ofertaId && RE.sellWords.test(p.wiadomosc ?? "")) return "sprzedaz";
  if (p.szukasz === "kupno" || p.ofertaId) return "kupno";
  return "inne";
}

function questionsFor(intent: Intent, propertyType: string | null): string[] {
  if (intent === "sprzedaz") {
    return propertyType === "działka" || propertyType === null
      ? [
          "Gdzie dokładnie: miejscowość i numer działki?",
          "Czy jest księga wieczysta i jeden właściciel?",
          "Czy działka ma dostęp do drogi publicznej? Czy jest plan miejscowy albo decyzja o warunkach zabudowy?",
        ]
      : [
          "Gdzie i jaki metraż?",
          "Czy jest księga wieczysta? Czy na nieruchomości jest hipoteka (kredyt)?",
          "Kiedy chce sprzedać i jakiej ceny oczekuje?",
        ];
  }
  if (intent === "kupno") {
    return [
      "Jaki budżet? Gotówka czy kredyt?",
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
  if (intent !== "sprzedaz" && RE.spamOffer.test(text)) {
    reasons.push("oferta usług / reklama w treści");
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

  if (RE.link.test(text)) reasons.push("link w treści — sprawdź przed kliknięciem");

  return {
    priority,
    intent,
    reasons: reasons.slice(0, 4),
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
  if (plan !== "sprzedaz" && RE.spamOffer.test(notes)) {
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
      intentLabel: "Właściciel – sprawdza wartość",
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
      questions: ["Czy klient jest już właścicielem działki, czy dopiero ją kupuje?", "Czy potrzebuje pomocy z warunkami zabudowy lub dokumentami?", "Czy rozważa kredyt (bezpłatna pomoc kredytowa)?"],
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
