"use client";
import Link from "next/link";
import Image from "next/image";
import { COMPANY } from "@/lib/constants";
import { useInView } from "@/hooks/useInView";
import { useCountUp } from "@/hooks/useCountUp";

const highlights = [
  { numeric: COMPANY.yearsActive, suffix: "", unit: "lat", label: "doświadczenia" },
  // Potwierdzone przez właściciela (28.12.2026): ponad 100 klientów.
  { numeric: 100, suffix: "+", unit: "", label: "klientów" },
];

function MiniStat({
  numeric,
  suffix,
  unit,
  label,
  active,
  delay,
}: {
  numeric: number;
  suffix: string;
  unit: string;
  label: string;
  active: boolean;
  delay: number;
}) {
  const count = useCountUp(numeric, 1200, active, delay);
  return (
    <div
      className={`text-center ${active ? "animate-fade-up" : "opacity-0"}`}
      style={active ? { animationDelay: `${delay}ms` } : undefined}
    >
      <p className="text-3xl font-extrabold text-brand-navy leading-none tabular-nums">
        {count}{suffix}
        {unit && (
          <span className="text-lg font-bold text-brand-blue ml-1">{unit}</span>
        )}
      </p>
      <p className="text-gray-500 text-xs mt-1">{label}</p>
    </div>
  );
}

export function About() {
  const { ref, inView } = useInView(0.15);

  return (
    <section ref={ref} id="o-nas" className="py-20 lg:py-28 bg-brand-light-blue">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-14 lg:gap-20 items-center">

          {/* Photo */}
          <div
            className={`relative aspect-[4/3] rounded-2xl overflow-hidden shadow-lg ${inView ? "animate-fade-in" : "opacity-0"}`}
            style={inView ? { animationDelay: "0ms" } : undefined}
          >
            <Image
              src="/images/pryzmat-miejsce.webp"
              alt="Drewniany dom z ogrodem w Barczewku, siedziba biura PRYZMAT"
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
          </div>

          {/* Text */}
          <div className="space-y-7">
            <div
              className={inView ? "animate-fade-up" : "opacity-0"}
              style={inView ? { animationDelay: "100ms" } : undefined}
            >
              <p className="section-label mb-3">O NAS</p>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-brand-navy leading-tight">
                Rodzinne biuro z pasją do&nbsp;nieruchomości
              </h2>
            </div>

            <p
              className={`text-gray-600 text-base leading-relaxed ${inView ? "animate-fade-up" : "opacity-0"}`}
              style={inView ? { animationDelay: "180ms" } : undefined}
            >
              Biuro Nieruchomości PRYZMAT działa w Barczewie od{" "}
              <strong className="text-brand-navy">ponad {COMPANY.yearsActive} lat</strong>. To,
              co nas wyróżnia, to dobra znajomość lokalnego rynku —
              dzielnic Olsztyna, ulic Barczewa i specyfiki warmińskich
              miejscowości.
            </p>

            <p
              className={`text-gray-600 text-base leading-relaxed ${inView ? "animate-fade-up" : "opacity-0"}`}
              style={inView ? { animationDelay: "250ms" } : undefined}
            >
              Jerzy i jego zespół podchodzą do każdego klienta indywidualnie.
              Nie ma tu numerów kolejkowych ani anonimowych transakcji —
              jesteśmy dostępni pod telefonem i zawsze wyjaśniamy każdy krok
              procesu sprzedaży czy wynajmu.
            </p>

            {/* Inline stats */}
            <div className="flex flex-wrap gap-8 pt-3">
              {highlights.map(({ numeric, suffix, unit, label }, i) => (
                <MiniStat
                  key={label}
                  numeric={numeric}
                  suffix={suffix}
                  unit={unit}
                  label={label}
                  active={inView}
                  delay={330 + i * 100}
                />
              ))}
            </div>

            <Link
              href="/o-nas"
              className={`inline-flex items-center text-brand-blue font-semibold text-sm hover:text-brand-navy transition-colors ${inView ? "animate-fade-up" : "opacity-0"}`}
              style={inView ? { animationDelay: "640ms" } : undefined}
            >
              Poznaj nasz zespół →
            </Link>
          </div>

        </div>
      </div>
    </section>
  );
}
