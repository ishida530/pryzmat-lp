// Wynik zgłoszenia (leads.outcome, db/schema.sql) zaznaczany przez biuro z linku w karcie.
export const OUTCOME_LABEL = {
  spotkanie: "Spotkanie",
  umowa: "Umowa",
  brak: "Nic z tego",
  nieaktualne: "Nieaktualne",
} as const;

export type Outcome = keyof typeof OUTCOME_LABEL;
export const OUTCOMES = Object.keys(OUTCOME_LABEL) as Outcome[];

export const isOutcome = (value: unknown): value is Outcome =>
  typeof value === "string" && (OUTCOMES as string[]).includes(value);
