import { NextResponse } from "next/server";
import { COMPANY } from "@/lib/constants";

// Formularz landingu /inwestycja-barczewo jest wyłączony: strona nie istnieje, a
// components/barczewo/KontaktSection.tsx (jedyny klient tego endpointu) nie jest nigdzie używany.
// Dawna wersja wysyłała potwierdzenie z dokumentami na dowolny podany e-mail, bez honeypota
// i limitu — dało się jej użyć do wysyłania maili z naszej skrzynki do obcych ludzi.
// Przed ponownym włączeniem landingu: przepiąć formularz na /api/kontakt (karta, leads,
// honeypot, limit IP) — docs/PRZEGLAD-korzysci-funkcji.md, punkt 17. Stara wersja jest w historii git.

export const dynamic = "force-dynamic";

const gone = () =>
  NextResponse.json(
    { error: `Ten formularz nie jest już dostępny. Zadzwoń: ${COMPANY.phoneDisplay} albo napisz: ${COMPANY.email}.` },
    { status: 410 }
  );

export const GET = gone;
export const POST = gone;
