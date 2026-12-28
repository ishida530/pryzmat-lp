"use client";
import { ThumbsUp } from "lucide-react";
import { useInView } from "@/hooks/useInView";
import { COMPANY } from "@/lib/constants";

// Prawdziwe rekomendacje z profilu Facebook biura (przepisane dosłownie, bez emoji),
// sprawdzone 28.12.2026. Podpis: imię + inicjał nazwiska. Nie dopisywać opinii spoza źródła.
const testimonials = [
  {
    name: "Marta O.",
    date: "luty 2021",
    text: "Pełen profesjonalizm, polecam zarówno dla tych co „pierwszy raz”, jak i dla doświadczonych klientów rynku nieruchomości. Pomoc i dyspozycyjność na każdym etapie zakupu i sprzedaży. Bardzo dziękujemy za nasze wymarzone miejsce na Ziemi.",
  },
  {
    name: "Damian R.",
    date: "grudzień 2018",
    text: "Gorąco polecam Biuro Nieruchomości PRYZMAT. Pełen profesjonalizm Pani Marzanny pozwolił na bezproblemowe i bardzo szybkie załatwienie formalności związanych z zakupem mieszkania. Począwszy od umowy przedwstępnej przez podpisanie aktu notarialnego do przekazania kluczy.",
  },
  {
    name: "Iga Ł.",
    date: "sierpień 2018",
    text: "Polecam zdecydowanie to biuro nieruchomości ze względu na miłą i sprawną współpracę, ogromne zaangażowanie i przystępną cenę. Nie raz już odniosłam wrażenie, że dla Pani Marzanny nie ma rzeczy niemożliwych.",
  },
];

export function Testimonials() {
  const { ref, inView } = useInView(0.1);

  return (
    <section ref={ref} className="py-20 lg:py-28 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        <div
          className={`text-center mb-14 ${inView ? "animate-fade-up" : "opacity-0"}`}
          style={inView ? { animationDelay: "0ms" } : undefined}
        >
          <p className="section-label mb-3">OPINIE KLIENTÓW</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-brand-navy">
            Co mówią nasi klienci
          </h2>
          <p className="mt-4 text-gray-500">
            {COMPANY.facebookRecommendations.percent}% poleca nas na Facebooku (
            {COMPANY.facebookRecommendations.count} opinii) ·{" "}
            <a
              href={COMPANY.social.facebookReviews}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-blue font-semibold hover:underline"
            >
              Zobacz wszystkie
            </a>
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map(({ name, date, text }, i) => (
            <div
              key={name}
              className={`bg-brand-light-blue rounded-2xl p-7 border border-blue-100 relative flex flex-col items-start ${inView ? "animate-fade-up" : "opacity-0"}`}
              style={inView ? { animationDelay: `${i * 120 + 100}ms` } : undefined}
            >
              {/* Quote mark */}
              <div className="absolute top-5 right-6 text-brand-blue/20 text-7xl font-serif leading-none select-none">
                &ldquo;
              </div>

              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-blue bg-brand-blue/10 px-2.5 py-1 rounded-full">
                <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                Poleca
              </span>

              <p className="text-gray-600 text-sm leading-relaxed mt-4 mb-6 relative">
                {text}
              </p>

              <div className="mt-auto">
                <p className="font-bold text-brand-navy text-sm">{name}</p>
                <p className="text-gray-400 text-xs">
                  Rekomendacja na Facebooku · {date}
                </p>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
