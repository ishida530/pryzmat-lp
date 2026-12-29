import { Phone, MessageCircle } from "lucide-react";
import { COMPANY } from "@/lib/constants";

// Stały pasek kontaktu na telefonach (do 767 px; szerzej jest PhonePanel w nagłówku). Znika podczas
// pisania w formularzu (globals.css, .contact-bar). Na komórce numer w nagłówku jest ukryty,
// a większość wejść to telefony — jeden kciuk do rozmowy albo WhatsAppa.
// Kliknięcia liczy ContactTracker (linki tel: i wa.me).
export function MobileContactBar() {
  return (
    <div
      className="contact-bar md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-2 gap-2 p-2 bg-white/95 backdrop-blur border-t border-gray-200 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
    >
      <a
        href={`tel:${COMPANY.phone}`}
        className="flex items-center justify-center gap-2 rounded-lg bg-brand-navy text-white font-bold py-3 text-sm"
      >
        <Phone className="w-4 h-4" aria-hidden />
        Zadzwoń
      </a>
      <a
        href={COMPANY.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 rounded-lg bg-[#25D366] text-brand-dark-navy font-bold py-3 text-sm"
      >
        <MessageCircle className="w-4 h-4" aria-hidden />
        WhatsApp
      </a>
    </div>
  );
}
