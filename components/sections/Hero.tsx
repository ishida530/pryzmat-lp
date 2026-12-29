"use client";

import { useRef, useState } from "react";
import { BgImage } from "@/components/ui/BgImage";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import { leadFormSchema, type LeadFormData } from "@/lib/schemas";
import { COMPANY } from "@/lib/constants";
import { trackEvent } from "@/lib/analytics";
import { entryChannel } from "@/lib/entry-channel";

// FAZA 3: This card will be replaced by AI chatbot widget

export function Hero() {
  // Czas od wyświetlenia formularza — pułapka czasowa na boty w /api/kontakt.
  const mountedAt = useRef(Date.now());
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LeadFormData>({
    resolver: zodResolver(leadFormSchema),
  });

  async function onSubmit(data: LeadFormData) {
    setLoading(true);
    setServerError("");
    try {
      const res = await fetch("/api/kontakt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, source: "hero_lead", kanal: entryChannel(), elapsedMs: Date.now() - mountedAt.current }),
      });
      if (res.ok) {
        trackEvent("Formularz kontaktowy wysłany", { formularz: "hero_lead" });
        setSubmitted(true);
      } else {
        const body = await res.json().catch(() => ({}));
        setServerError(body.error ?? `Wystąpił błąd. Zadzwoń: ${COMPANY.phoneDisplay}.`);
      }
    } catch {
      setServerError(`Brak połączenia. Zadzwoń: ${COMPANY.phoneDisplay}.`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="relative overflow-hidden" aria-labelledby="hero-heading">
      {/* Full-width background property photo — REPLACE with actual local property photo */}
      <BgImage
          src="https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1920&q=80"
          alt="Nieruchomości w Olsztynie i okolicach"
          className="object-cover object-center"
          quality={70}
          priority
        />

      {/* Gradient overlay: dark on left for text, fades right */}
      <div className="absolute inset-0 bg-gradient-to-r from-brand-dark-navy/95 via-brand-dark-navy/85 to-brand-navy/70" />

      {/* Subtle blue glow accent on left */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 50% 70% at 15% 55%, rgba(46,110,197,0.25) 0%, transparent 65%)",
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-24">
        <div className="grid lg:grid-cols-5 gap-10 lg:gap-16 items-center">

          {/* ── Left column: 3/5 ── */}
          <div className="lg:col-span-3 space-y-7 order-1 lg:order-1">

            {/* Badge */}
            <div
              className="inline-flex items-center gap-2 border border-brand-red/40 bg-brand-red/10 text-brand-red px-4 py-1.5 rounded-full text-[11px] font-bold tracking-widest uppercase animate-fade-up"
              style={{ animationDelay: "0ms" }}
            >
              BARCZEWO · OLSZTYN · WARMIA
            </div>

            {/* H1 — contains SEO keyword */}
            <h1
              id="hero-heading"
              className="text-4xl md:text-5xl lg:text-[52px] font-extrabold text-white leading-[1.15] tracking-tight text-balance animate-fade-up"
              style={{ animationDelay: "120ms" }}
            >
              Sprzedaj, kup lub wynajmij{" "}
              <span className="text-blue-300">nieruchomość</span>{" "}
              w&nbsp;Olsztynie i&nbsp;okolicach
            </h1>

            <p
              className="text-gray-300 text-lg leading-relaxed max-w-xl animate-fade-up"
              style={{ animationDelay: "220ms" }}
            >
              Rodzinne{" "}
              <strong className="text-white">
                biuro nieruchomości Barczewo
              </strong>{" "}
              z{" "}
              <strong className="text-white">
                {COMPANY.yearsActive}&#8209;letnim doświadczeniem
              </strong>
              . Dobrze znamy tutejszy rynek — od Barczewa po Olsztyn
              i całą Warmię.
            </p>

            {/* CTAs */}
            <div
              className="flex flex-col sm:flex-row gap-4 animate-fade-up"
              style={{ animationDelay: "360ms" }}
            >
              <Link
                href="/oferty"
                className="inline-flex items-center justify-center bg-brand-red text-white px-8 py-4 rounded-lg text-base font-bold hover:bg-red-700 transition-colors"
              >
                Zobacz aktualne oferty
              </Link>
              <Link
                href="/kontakt?wycena=1"
                className="inline-flex items-center justify-center bg-transparent text-white border-2 border-white px-8 py-4 rounded-lg text-base font-bold hover:bg-white hover:text-brand-navy transition-all"
              >
                Bezpłatna konsultacja
              </Link>
            </div>

            {/* Social proof */}
            <div
              className="flex items-center gap-3 pt-1 animate-fade-up"
              style={{ animationDelay: "480ms" }}
            >
              {/* "Ponad 100 klientów" — potwierdzone przez właściciela (28.12.2026).
                  Rekomendacje — profil FB, liczby w COMPANY.facebookRecommendations. */}
              <CheckCircle2 className="w-5 h-5 text-blue-300 shrink-0" aria-hidden="true" />
              <span className="text-gray-300 text-sm">
                Ponad 100 klientów ·{" "}
                <a
                  href={COMPANY.social.facebookReviews}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-gray-500 underline-offset-2 hover:text-white"
                >
                  {COMPANY.facebookRecommendations.percent}% poleca nas na Facebooku
                </a>
              </span>
            </div>
          </div>

          {/* ── Right column: 2/5 — lead card ── */}
          <div
            className="lg:col-span-2 order-2 lg:order-2 animate-rise-in"
          >
            {/* FAZA 3: Replace this card with AI chatbot widget */}
            <div className="bg-white rounded-2xl shadow-2xl p-7 lg:p-8">
                {submitted ? (
                  <div className="text-center py-8" role="status" aria-live="polite">
                    <CheckCircle2 className="w-14 h-14 text-green-500 mx-auto mb-4" aria-hidden="true" />
                    <h2 className="text-xl font-extrabold text-brand-navy mb-2">
                      Dziękujemy!
                    </h2>
                    <p className="text-gray-500 text-sm leading-relaxed">
                      {COMPANY.callbackPromise}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="mb-6">
                      <h2 className="text-xl font-extrabold text-brand-navy leading-snug">
                        Chcę zlecić sprzedaż / wynajem
                      </h2>
                      <p className="text-gray-400 text-sm mt-1">
                        Wypełnij formularz — oddzwonimy bezpłatnie
                      </p>
                    </div>

                    <form
                      onSubmit={handleSubmit(onSubmit)}
                      noValidate
                      aria-label="Formularz kontaktowy"
                      className="space-y-3.5"
                    >
              {/* Honeypot przeciw botom — patrz /api/kontakt */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="absolute -left-[9999px] h-0 w-0 opacity-0"
                {...register("website")}
              />
                      {/* Imię + Telefon — side by side */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="imie" className="sr-only">Imię</label>
                          <input
                            {...register("imie")}
                            id="imie"
                            type="text"
                            placeholder="Imię"
                            autoComplete="given-name"
                            aria-invalid={!!errors.imie}
                            aria-describedby={errors.imie ? "imie-error" : undefined}
                            className="w-full border border-gray-200 rounded-lg px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue focus:border-transparent placeholder-gray-400"
                          />
                          {errors.imie && (
                            <p id="imie-error" role="alert" className="text-red-500 text-[11px] mt-1">
                              {errors.imie.message}
                            </p>
                          )}
                        </div>
                        <div>
                          <label htmlFor="telefon" className="sr-only">Telefon</label>
                          <input
                            {...register("telefon")}
                            id="telefon"
                            type="tel"
                            placeholder="Telefon"
                            autoComplete="tel"
                            aria-invalid={!!errors.telefon}
                            aria-describedby={errors.telefon ? "telefon-error" : undefined}
                            className="w-full border border-gray-200 rounded-lg px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue focus:border-transparent placeholder-gray-400"
                          />
                          {errors.telefon && (
                            <p id="telefon-error" role="alert" className="text-red-500 text-[11px] mt-1">
                              {errors.telefon.message}
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="rodzajNieruchomosci" className="sr-only">Rodzaj nieruchomości</label>
                        <select
                          {...register("rodzajNieruchomosci")}
                          id="rodzajNieruchomosci"
                          defaultValue=""
                          aria-invalid={!!errors.rodzajNieruchomosci}
                          aria-describedby={errors.rodzajNieruchomosci ? "rodzaj-error" : undefined}
                          className="w-full border border-gray-200 rounded-lg px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue focus:border-transparent text-gray-700"
                        >
                          <option value="" disabled>
                            Rodzaj nieruchomości
                          </option>
                          <option value="mieszkanie">Mieszkanie</option>
                          <option value="dom">Dom</option>
                          <option value="dzialka">Działka</option>
                          <option value="inne">Inne</option>
                        </select>
                        {errors.rodzajNieruchomosci && (
                          <p id="rodzaj-error" role="alert" className="text-red-500 text-[11px] mt-1">
                            {errors.rodzajNieruchomosci.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="cel" className="sr-only">Cel</label>
                        <select
                          {...register("cel")}
                          id="cel"
                          defaultValue=""
                          aria-invalid={!!errors.cel}
                          aria-describedby={errors.cel ? "cel-error" : undefined}
                          className="w-full border border-gray-200 rounded-lg px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue focus:border-transparent text-gray-700"
                        >
                          <option value="" disabled>
                            Cel
                          </option>
                          <option value="sprzedaz">Sprzedaż</option>
                          <option value="wynajem">Wynajem</option>
                          <option value="zarzadzanie">
                            Zarządzanie najmem
                          </option>
                        </select>
                        {errors.cel && (
                          <p id="cel-error" role="alert" className="text-red-500 text-[11px] mt-1">
                            {errors.cel.message}
                          </p>
                        )}
                      </div>

                      {serverError && (
                        <p role="alert" className="text-red-500 text-sm">{serverError}</p>
                      )}

                      <button
                        type="submit"
                        disabled={loading}
                        aria-busy={loading}
                        className="w-full bg-brand-red text-white py-4 rounded-lg font-bold text-base hover:bg-red-700 transition-colors disabled:opacity-50 mt-1"
                      >
                        {loading
                          ? "Wysyłanie…"
                          : <><span>Umów konsultację</span><span aria-hidden="true"> →</span></>}
                      </button>
                    </form>

                    <p className="text-center text-gray-400 text-[11px] mt-4 leading-relaxed">
                      {COMPANY.callbackPromise} Bez zobowiązań.<br />
                      Administratorem danych jest {COMPANY.legal.fullName}.{" "}
                      <Link href="/rodo" className="underline hover:text-gray-600">Klauzula RODO</Link>
                    </p>
                  </>
                )}
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
