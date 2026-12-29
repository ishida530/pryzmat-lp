"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Copy, MessageCircle, Phone, X } from "lucide-react";
import { COMPANY } from "@/lib/constants";
import { trackEvent } from "@/lib/analytics";

// Numer w nagłówku (od 768 px) otwiera panel: na komputerze link tel: często nic nie robi, więc dajemy
// kod QR, kopiowanie i WhatsApp. Biuro odbiera zawsze (decyzja właściciela 29.12.2026), dlatego panel
// nie zależy od godzin. Na telefonach kontakt daje dolny pasek (MobileContactBar).
// UWAGA: kod QR (public/images/qr-telefon.svg) zawiera tel:+48503397360 — zmiana numeru wymaga nowego kodu.
const SHORT_NUMBER = COMPANY.phoneDisplay.replace("+48 ", "");
const secondary =
  "flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-3 text-sm font-bold transition-colors";

export function PhonePanel() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"" | "ok" | "blad">("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    setCopied("");
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(COMPANY.phoneDisplay);
      setCopied("ok");
      trackEvent("Numer telefonu skopiowany");
    } catch {
      setCopied("blad");
    }
  }

  return (
    <div ref={root} className="relative hidden md:block">
      <button
        ref={trigger}
        type="button"
        onClick={() => {
          if (!open) trackEvent("Panel telefonu otwarty");
          setOpen(!open);
        }}
        aria-expanded={open}
        aria-controls="panel-telefonu"
        className="flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-white/40 px-3 text-sm font-medium text-white transition-colors hover:bg-white/10"
      >
        <Phone className="h-4 w-4" aria-hidden="true" />
        <span className="lg:hidden xl:inline">{COMPANY.phoneDisplay}</span>
        <span className="hidden lg:inline xl:hidden">{SHORT_NUMBER}</span>
        <ChevronDown className={`h-4 w-4 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          id="panel-telefonu"
          role="group"
          aria-label="Zadzwoń do biura"
          className="absolute right-0 top-full mt-3 max-h-[calc(100vh-6rem)] w-80 overflow-y-auto rounded-xl border border-gray-200 bg-white p-5 text-gray-700 shadow-2xl"
        >
          <div className="flex items-start justify-between">
            <p className="text-lg font-bold text-brand-navy">Zadzwoń teraz</p>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
              }}
              aria-label="Zamknij"
              className="-mr-3 -mt-3 flex h-11 w-11 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <a
            href={`tel:${COMPANY.phone}`}
            className="flex min-h-[44px] items-center gap-2 text-2xl font-extrabold text-brand-navy hover:underline"
          >
            <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
            {COMPANY.phoneDisplay}
          </a>

          <div className="mt-3 flex gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/qr-telefon.svg"
              alt={`Kod QR z numerem ${COMPANY.phoneDisplay}`}
              width={112}
              height={112}
              className="h-28 w-28 shrink-0 rounded-lg border border-gray-200"
            />
            <div className="flex-1 space-y-2">
              <p className="text-xs">Zeskanuj aparatem telefonu, aby zadzwonić.</p>
              <button type="button" onClick={copy} className={`${secondary} border border-brand-navy text-brand-navy hover:bg-gray-50`}>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Kopiuj numer
              </button>
            </div>
          </div>
          <p role="status" className="min-h-[1.25rem] pt-1 text-xs font-medium">
            {copied === "ok" ? "Skopiowano numer." : copied === "blad" ? "Nie udało się skopiować. Zaznacz numer powyżej." : ""}
          </p>

          <a
            href={COMPANY.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className={`${secondary} bg-[#25D366] text-brand-dark-navy hover:brightness-95`}
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            WhatsApp
          </a>

          <div className="mt-4 border-t border-gray-200 pt-4">
            <p className="mb-2 text-sm">Wolisz, żebyśmy zadzwonili? {COMPANY.callbackPromise}</p>
            <Link
              href="/kontakt?temat=rozmowa"
              onClick={() => setOpen(false)}
              className={`${secondary} border border-brand-navy text-brand-navy hover:bg-gray-50`}
            >
              Zamów rozmowę
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
