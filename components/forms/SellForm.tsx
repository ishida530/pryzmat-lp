"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import { sellFormSchema, type SellFormData } from "@/lib/schemas";
import { COMPANY } from "@/lib/constants";
import { trackEvent } from "@/lib/analytics";
import { entryChannel } from "@/lib/entry-channel";

// Formularz sprzedającego (/sprzedaj) → /api/kontakt z cel=sprzedaz, czyli karta GORĄCY dla biura.

const inputClass =
  "w-full border border-gray-300 rounded-lg px-4 py-3 text-base text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue focus:border-transparent";
const labelClass = "block text-sm font-semibold text-brand-navy mb-1.5";

export function SellForm() {
  // Czas od wyświetlenia formularza — pułapka czasowa na boty w /api/kontakt.
  const mountedAt = useRef(Date.now());
  const doneRef = useRef<HTMLDivElement>(null);
  const sending = useRef(false); // blokada natychmiastowa — stan `loading` działa dopiero po renderze
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<SellFormData>({ resolver: zodResolver(sellFormSchema) });
  const isPlot = watch("rodzajNieruchomosci") === "dzialka";

  // Po wysłaniu formularz znika — przenosimy fokus na potwierdzenie (klawiatura, czytniki ekranu).
  useEffect(() => {
    if (submitted) doneRef.current?.focus();
  }, [submitted]);

  async function onSubmit(data: SellFormData) {
    if (sending.current) return;
    sending.current = true;
    setLoading(true);
    setServerError("");
    try {
      const res = await fetch("/api/kontakt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          cel: "sprzedaz",
          source: "sprzedaj",
          kanal: entryChannel(),
          elapsedMs: Date.now() - mountedAt.current,
        }),
      });
      if (res.ok) {
        trackEvent("Formularz kontaktowy wysłany", { formularz: "sprzedaj", rodzaj: data.rodzajNieruchomosci });
        setSubmitted(true);
      } else {
        const body = await res.json().catch(() => ({}));
        setServerError(body.error ?? `Wystąpił błąd. Zadzwoń: ${COMPANY.phoneDisplay}.`);
      }
    } catch {
      setServerError(`Brak połączenia. Zadzwoń: ${COMPANY.phoneDisplay}.`);
    } finally {
      sending.current = false;
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div ref={doneRef} tabIndex={-1} role="status" className="py-8 text-center focus:outline-none">
        <CheckCircle2 className="w-14 h-14 text-green-600 mx-auto mb-4" aria-hidden="true" />
        <h2 className="text-xl font-extrabold text-brand-navy">Dziękujemy, mamy Twoje zgłoszenie</h2>
        <p className="text-gray-600 mt-2">{COMPANY.callbackPromise}</p>
        {isPlot && (
          <p className="text-gray-600 mt-4">
            Sprzedajesz działkę?{" "}
            <Link href="/dzialki/sprawdz" className="text-brand-blue font-semibold underline">
              Zobacz, co o niej mówią rejestry
            </Link>
            .
          </p>
        )}
      </div>
    );
  }

  const field = (name: keyof SellFormData) => ({
    ...register(name),
    id: `sf-${name}`,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `sf-${name}-error` : undefined,
  });
  const error = (name: keyof SellFormData) =>
    errors[name] && (
      <p id={`sf-${name}-error`} role="alert" className="text-red-600 text-sm mt-1">
        {errors[name]?.message}
      </p>
    );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate aria-label="Zgłoszenie sprzedaży nieruchomości" className="space-y-4">
      <h2 className="text-xl font-extrabold text-brand-navy">Zostaw numer, oddzwonimy</h2>
      {/* Honeypot przeciw botom — patrz /api/kontakt */}
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
        {...register("website")}
      />
      <div>
        <label htmlFor="sf-rodzajNieruchomosci" className={labelClass}>Co chcesz sprzedać?</label>
        <select {...field("rodzajNieruchomosci")} defaultValue="" className={inputClass}>
          <option value="" disabled>Wybierz</option>
          <option value="mieszkanie">Mieszkanie</option>
          <option value="dom">Dom</option>
          <option value="dzialka">Działkę</option>
          <option value="inne">Coś innego</option>
        </select>
        {error("rodzajNieruchomosci")}
      </div>
      <div>
        <label htmlFor="sf-miejscowosc" className={labelClass}>
          Miejscowość <span className="font-normal text-gray-500">(opcjonalnie)</span>
        </label>
        <input {...field("miejscowosc")} type="text" autoComplete="address-level2" className={inputClass} />
        {error("miejscowosc")}
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="sf-imie" className={labelClass}>Imię</label>
          <input {...field("imie")} type="text" autoComplete="given-name" className={inputClass} />
          {error("imie")}
        </div>
        <div>
          <label htmlFor="sf-telefon" className={labelClass}>Telefon</label>
          <input {...field("telefon")} type="tel" autoComplete="tel" className={inputClass} />
          {error("telefon")}
        </div>
      </div>

      {serverError && <p role="alert" className="text-red-600 text-sm">{serverError}</p>}

      <button
        type="submit"
        disabled={loading}
        aria-busy={loading}
        className="w-full bg-brand-red text-white py-4 rounded-lg font-bold text-base hover:bg-red-700 transition-colors disabled:opacity-60"
      >
        {loading ? "Wysyłanie…" : "Poproś o telefon"}
      </button>
      <p className="text-gray-500 text-xs leading-relaxed">
        {COMPANY.callbackPromise} Rozmowa jest bezpłatna i do niczego nie zobowiązuje. Dane wykorzystamy, żeby odpowiedzieć na zgłoszenie. Administratorem danych jest{" "}
        {COMPANY.legal.fullName}.{" "}
        <Link href="/rodo" className="underline hover:text-gray-700">Klauzula RODO</Link>
      </p>
    </form>
  );
}
