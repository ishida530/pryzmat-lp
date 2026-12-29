import { z } from "zod";

// Wspólna walidacja telefonu: spacje z wklejenia, „(89) 523 11 22” i „503.397.360” są w porządku,
// liczy się co najmniej 9 cyfr.
const phoneSchema = z
  .string()
  .trim()
  .refine((v) => /^[+\d(][\d\s().\-]*$/.test(v) && v.replace(/\D/g, "").length >= 9, "Podaj poprawny numer telefonu");

export const leadFormSchema = z.object({
  imie: z.string().min(2, "Podaj imię (min. 2 znaki)"),
  telefon: phoneSchema,
  rodzajNieruchomosci: z.enum(["mieszkanie", "dom", "dzialka", "inne"], {
    errorMap: () => ({ message: "Wybierz rodzaj nieruchomości" }),
  }),
  cel: z.enum(["sprzedaz", "wynajem", "zarzadzanie"], {
    errorMap: () => ({ message: "Wybierz cel" }),
  }),
  website: z.string().optional(), // honeypot
});

export type LeadFormData = z.infer<typeof leadFormSchema>;

export const contactFormSchema = z.object({
  imie: z.string().min(2, "Podaj imię (min. 2 znaki)"),
  telefon: phoneSchema,
  email: z
    .string()
    .email("Podaj poprawny adres e-mail")
    .optional()
    .or(z.literal("")),
  szukasz: z.enum(["kupno", "sprzedaz", "wynajem", "zarzadzanie", "inne"], {
    errorMap: () => ({ message: "Wybierz, w czym możemy pomóc" }),
  }),
  wiadomosc: z.string().optional(),
  website: z.string().optional(), // honeypot
});

export type ContactFormData = z.infer<typeof contactFormSchema>;

// Zgłoszenie sprzedaży (/sprzedaj). Cel „sprzedaz” dokłada formularz.
export const sellFormSchema = z.object({
  rodzajNieruchomosci: z.enum(["mieszkanie", "dom", "dzialka", "inne"], {
    errorMap: () => ({ message: "Wybierz, co chcesz sprzedać" }),
  }),
  miejscowosc: z.string().trim().max(100, "Maksymalnie 100 znaków").optional(),
  imie: z.string().trim().min(2, "Podaj imię (min. 2 znaki)"),
  telefon: phoneSchema,
  website: z.string().optional(), // honeypot
});

export type SellFormData = z.infer<typeof sellFormSchema>;

// Paszport działki (/dzialki/sprawdz) — SPEC §2.4. Wspólny dla formularza i /api/dzialka.
export const parcelFormSchema = z.object({
  gmina: z.enum(["Barczewo", "Purda", "Dywity", "Jonkowo", "Gietrzwałd", "Stawiguda", "Olsztyn", "Jeziorany", "inna"], {
    errorMap: () => ({ message: "Wybierz gminę" }),
  }),
  lokalizacja: z
    .string()
    .trim()
    .min(3, "Wpisz miejscowość lub obręb i numer działki")
    .max(200, "Opis może mieć najwyżej 200 znaków"),
  plan: z.enum(["sprzedaz", "wartosc", "budowa", "kupno"], {
    errorMap: () => ({ message: "Wybierz, co planujesz" }),
  }),
  telefon: phoneSchema,
  imie: z.string().trim().max(60).optional().or(z.literal("")),
  email: z.string().email("Podaj poprawny adres e-mail").optional().or(z.literal("")),
  uwagi: z.string().max(500, "Maksymalnie 500 znaków").optional().or(z.literal("")),
  zgoda: z.literal(true, { errorMap: () => ({ message: "Zaznacz zgodę, żebyśmy mogli oddzwonić lub wysłać SMS" }) }),
  zgodaMarketing: z.boolean().optional(), // dobrowolna: SMS/e-mail po 30 i 90 dniach
  website: z.string().optional(), // honeypot
});

export type ParcelFormData = z.infer<typeof parcelFormSchema>;
