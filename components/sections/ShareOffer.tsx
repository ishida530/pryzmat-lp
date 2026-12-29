"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Share2 } from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { officeMode } from "@/lib/entry-channel";
import {
  emailShareHref,
  facebookShareHref,
  offerShareUrl,
  whatsappShareHref,
  type ShareTarget,
} from "@/lib/share";

interface Props {
  slug: string;
  title: string;
  text: string; // offerShareText() policzony na serwerze
}

const itemClass =
  "flex w-full items-center min-h-[44px] px-4 text-left text-sm font-medium text-brand-navy hover:bg-brand-light-blue focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-blue";

const logShare = (target: ShareTarget) => trackEvent("Udostępnienie oferty", { sposob: target, sciezka: location.pathname });

/**
 * „Udostępnij”: na telefonie menu systemowe (Messenger, WhatsApp, SMS…), na komputerze i wszędzie tam,
 * gdzie menu systemowego nie ma lub zawiodło — krótka lista. Bez skryptów Facebooka i innych serwisów.
 */
export function ShareOffer({ slug, title, text }: Props) {
  const [open, setOpen] = useState(false);
  const [office, setOffice] = useState(false);
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState(""); // treść do ręcznego skopiowania, gdy schowek jest niedostępny
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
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

  // Także po komunikacie, żeby na telefonie nie schował się pod dolnym paskiem.
  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: "nearest" });
  }, [open, message, manual]);

  function openMenu() {
    setMessage("");
    setManual("");
    setOpen(true);
  }

  async function onShare() {
    if (open) return setOpen(false);
    const isOffice = officeMode();
    setOffice(isOffice);
    // Menu systemowe tylko na ekranie dotykowym; na komputerze własna lista jest czytelniejsza.
    const native = typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;
    if (isOffice || !native) return openMenu();
    try {
      await navigator.share({ title, text, url: offerShareUrl(slug, "telefon") });
      logShare("telefon");
    } catch (err) {
      // AbortError: klient zamknął menu; InvalidStateError: menu jest już otwarte. Inny błąd → nasza lista.
      const name = (err as { name?: string } | null)?.name;
      if (name !== "AbortError" && name !== "InvalidStateError") openMenu();
    }
  }

  async function copy(target: ShareTarget, value: string, done: string) {
    setMessage("");
    setManual("");
    try {
      await navigator.clipboard.writeText(value);
      setMessage(done);
      logShare(target);
    } catch {
      setManual(value);
      setMessage("Nie udało się skopiować. Skopiuj zaznaczony tekst poniżej.");
    }
  }

  const post = (target: ShareTarget) => `${text}\n${offerShareUrl(slug, target)}`;

  return (
    <div
      ref={root}
      className="relative mb-8"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        onClick={onShare}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="flex w-full sm:w-auto items-center justify-center gap-2 min-h-[44px] rounded-lg border border-brand-navy/30 bg-white px-5 text-sm font-semibold text-brand-navy hover:bg-brand-light-blue transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
      >
        <Share2 className="w-4 h-4" aria-hidden="true" />
        Udostępnij ofertę
      </button>

      {open && (
        <div
          ref={panel}
          id={panelId}
          role="group"
          aria-label="Udostępnij ofertę"
          // Telefon: lista w treści strony, z zapasem na dolny pasek „Zadzwoń”; komputer: rozwijana nad treścią.
          className="mt-2 w-full scroll-mb-24 overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-lg sm:absolute sm:left-0 sm:top-full sm:z-30 sm:w-80"
        >
          {office && (
            <>
              <button type="button" className={itemClass} onClick={() => copy("grupa", post("grupa"), "Skopiowano wpis do grupy")}>
                Biuro: kopiuj wpis do grupy FB
              </button>
              <button type="button" className={itemClass} onClick={() => copy("profil", post("profil"), "Skopiowano wpis na profil")}>
                Biuro: kopiuj wpis na profil FB
              </button>
            </>
          )}
          <button type="button" className={itemClass} onClick={() => copy("kopia", offerShareUrl(slug, "kopia"), "Skopiowano link")}>
            Kopiuj link
          </button>
          <a className={itemClass} href={facebookShareHref(slug)} target="_blank" rel="noopener noreferrer" onClick={() => logShare("facebook")}>
            Facebook
          </a>
          <a className={itemClass} href={whatsappShareHref(slug, text)} target="_blank" rel="noopener noreferrer" onClick={() => logShare("whatsapp")}>
            WhatsApp
          </a>
          <a className={itemClass} href={emailShareHref(slug, title, text)} onClick={() => logShare("email")}>
            E-mail
          </a>
          <p role="status" className={message ? "px-4 py-2 text-sm font-semibold text-brand-navy" : "sr-only"}>
            {message}
          </p>
          {manual && (
            <div className="px-4 pb-3">
              <textarea
                readOnly
                autoFocus
                rows={3}
                value={manual}
                aria-label="Tekst do skopiowania"
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded border border-gray-300 p-2 text-base sm:text-sm text-gray-700 break-all"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
