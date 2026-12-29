import { COMPANY } from "@/lib/constants";
import { UNKNOWN_CHANNEL, detectChannel, type Channel } from "@/lib/traffic-source";

// Źródło wejścia w pamięci otwartej strony: bez cookies, localStorage i sessionStorage.
// Moduł wczytuje się raz (ContactTracker w app/layout.tsx), więc wartość z pierwszego wejścia
// zostaje przy przechodzeniu między podstronami, a znika po zamknięciu lub odświeżeniu karty.

function readEntry(): Channel {
  if (typeof window === "undefined") return UNKNOWN_CHANNEL;
  try {
    return detectChannel(location.search, document.referrer, [location.hostname, new URL(COMPANY.website).hostname]);
  } catch {
    return UNKNOWN_CHANNEL;
  }
}

const entry = readEntry();

/** Kod kanału do wysłania z formularzem lub kliknięciem (tylko w przeglądarce). */
export const entryChannel = (): Channel => entry;

// Tryb biura: zakładka www.marzdom.pl/oferty#biuro dokłada do „Udostępnij” gotowe wpisy do grupy
// i na profil FB (docs/DLA-BIURA). To tylko wygoda, nie uprawnienie. Też wyłącznie w pamięci strony.
let office = false;
export function officeMode(): boolean {
  if (typeof window !== "undefined" && location.hash === "#biuro") office = true;
  return office;
}
officeMode();
// Zakładka kliknięta, gdy /oferty jest już otwarte, zmienia tylko #… bez przeładowania strony.
if (typeof window !== "undefined") window.addEventListener("hashchange", officeMode);
