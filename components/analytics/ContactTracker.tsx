"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/analytics";
import { entryChannel } from "@/lib/entry-channel";
import { isOfficeWhatsApp } from "@/lib/share";

export function sendContactEvent(type: "tel" | "whatsapp") {
  const payload = JSON.stringify({ type, path: location.pathname, kanal: entryChannel() });
  // sendBeacon przeżywa przejście do aplikacji telefonu / WhatsAppa.
  if (!navigator.sendBeacon?.("/api/zdarzenie", payload)) {
    fetch("/api/zdarzenie", { method: "POST", body: payload, keepalive: true }).catch(() => {});
  }
}

// Jeden nasłuch na całą stronę: liczy każdy link tel: i wa.me z numerem, także te dodane w przyszłości.
// wa.me bez numeru to „Udostępnij ofertę”, a nie kontakt z biurem.
export function ContactTracker() {
  useEffect(() => {
    try {
      sessionStorage.removeItem("marzdom_source"); // dawny zapis źródła; dziś źródło jest tylko w pamięci strony
    } catch {
      // pamięć przeglądarki zablokowana — nic do sprzątania
    }
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      const href = link.getAttribute("href") ?? "";
      // contact_events (własna baza) zostaje źródłem prawdy; Vercel Analytics to dodatkowy podgląd.
      if (href.startsWith("tel:")) {
        sendContactEvent("tel");
        trackEvent("Kliknięcie telefonu", { sciezka: location.pathname });
      } else if (isOfficeWhatsApp(href)) {
        sendContactEvent("whatsapp");
        trackEvent("Kliknięcie WhatsApp", { sciezka: location.pathname });
      }
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
