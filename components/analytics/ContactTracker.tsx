"use client";

import { useEffect } from "react";

const SOURCE_KEY = "marzdom_source";

// Źródło pierwszego wejścia w tej sesji: utm_source, domena odsyłająca albo "direct".
function currentSource(): string {
  try {
    const saved = sessionStorage.getItem(SOURCE_KEY);
    if (saved) return saved;
    const utm = new URLSearchParams(location.search).get("utm_source");
    let source = utm || "direct";
    if (!utm && document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (host && host !== location.hostname.replace(/^www\./, "")) source = host;
    }
    sessionStorage.setItem(SOURCE_KEY, source);
    return source;
  } catch {
    return "";
  }
}

export function sendContactEvent(type: "tel" | "whatsapp") {
  const payload = JSON.stringify({ type, path: location.pathname, source: currentSource() });
  // sendBeacon przeżywa przejście do aplikacji telefonu / WhatsAppa.
  if (!navigator.sendBeacon?.("/api/zdarzenie", payload)) {
    fetch("/api/zdarzenie", { method: "POST", body: payload, keepalive: true }).catch(() => {});
  }
}

// Jeden nasłuch na całą stronę: liczy każdy link tel: i wa.me, także te dodane w przyszłości.
export function ContactTracker() {
  useEffect(() => {
    currentSource();
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      const href = link.getAttribute("href") ?? "";
      if (href.startsWith("tel:")) sendContactEvent("tel");
      else if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) sendContactEvent("whatsapp");
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
