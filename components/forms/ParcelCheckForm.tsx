"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ExternalLink, MapPin } from "lucide-react";
import { parcelFormSchema, type ParcelFormData } from "@/lib/schemas";
import { COMPANY } from "@/lib/constants";
import { GMINY, MINI_DISCLAIMER } from "@/lib/geo/plany-ogolne";
import { fullPassportFor, type MiniResult } from "@/lib/geo/paszport";
import { trackEvent } from "@/lib/analytics";

const inputClass =
  "w-full border border-gray-200 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue focus:border-transparent placeholder-gray-400 transition bg-white";
const labelClass = "block text-sm font-semibold text-brand-navy mb-1.5";

const PLANS: { value: ParcelFormData["plan"]; label: string }[] = [
  { value: "sprzedaz", label: "Chcę ją sprzedać (w ciągu 12 miesięcy)" },
  { value: "wartosc", label: "Sprawdzam, ile jest warta" },
  { value: "budowa", label: "Chcę na niej budować" },
  { value: "kupno", label: "Chcę ją kupić" },
];

function Outline({ points }: { points: [number, number][] }) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const size = Math.max(maxX - minX, maxY - minY) || 1;
  const pad = size * 0.08;
  // Oś Y w EPSG:2180 rośnie na północ, w SVG w dół — odwracamy.
  const path = points.map(([x, y]) => `${(x - minX + pad).toFixed(2)},${(maxY - y + pad).toFixed(2)}`).join(" ");
  const box = size + 2 * pad;
  const scale = [10, 20, 50, 100, 200, 500, 1000].find((m) => m >= size / 4) ?? 1000;
  return (
    <figure className="bg-brand-light-blue/60 rounded-xl p-3">
      <svg viewBox={`0 0 ${box} ${box}`} className="w-full h-48" role="img" aria-label="Zarys działki z rejestru GUGiK">
        <polygon points={path} fill="#2E6EC5" fillOpacity="0.18" stroke="#1B3A6B" strokeWidth={box / 150} strokeLinejoin="round" />
        <line x1={pad} y1={box - pad / 2} x2={pad + scale} y2={box - pad / 2} stroke="#1B3A6B" strokeWidth={box / 200} />
      </svg>
      <figcaption className="text-xs text-gray-500 mt-1">Zarys działki (północ u góry). Kreska u dołu = {scale} m.</figcaption>
    </figure>
  );
}

function nextStep(plan: string, gmina: string): string {
  if (fullPassportFor(plan, gmina)) {
    return "Pełny paszport działki — co wynika z planów gminy, co podnosi wartość i orientacyjny przedział ceny — przygotuje nasz pośrednik po krótkiej rozmowie (ok. 10 minut).";
  }
  if (gmina === "inna") {
    return "Pełne paszporty przygotowujemy dla gmin wokół Olsztyna z listy. Oddzwonimy i powiemy, czy możemy pomóc przy Twojej działce.";
  }
  if (plan === "budowa") {
    return "Pośrednik oddzwoni i podpowie, od czego zacząć: plan miejscowy albo warunki zabudowy, dokumenty i — jeśli trzeba — pomoc przy kredycie.";
  }
  return "Pośrednik oddzwoni i powie, czy ta działka jest w sprzedaży i co warto o niej sprawdzić przed zakupem.";
}

function Result({ result, plan }: { result: MiniResult | null; plan: string }) {
  if (!result) return null;
  const p = result.parcel;
  return (
    <div className="mt-8 text-left space-y-5">
      <h3 className="text-xl font-extrabold text-brand-navy">Co już wiemy z rejestrów</h3>

      {p ? (
        <div className="grid sm:grid-cols-2 gap-5 items-start">
          {p.outline && p.outline.length > 2 ? <Outline points={p.outline} /> : null}
          <dl className="space-y-2 text-sm">
            <div><dt className="text-gray-500">Działka</dt><dd className="font-bold text-brand-navy">nr {p.number}, obręb {p.region}</dd></div>
            <div><dt className="text-gray-500">Gmina</dt><dd className="font-semibold text-brand-navy">{p.commune}</dd></div>
            {p.areaM2 ? (
              <div>
                <dt className="text-gray-500">Powierzchnia z zarysu</dt>
                <dd className="font-semibold text-brand-navy">ok. {p.areaM2.toLocaleString("pl-PL")} m²</dd>
                <dd className="text-xs text-gray-500">Powierzchnia w ewidencji może się nieco różnić.</dd>
              </div>
            ) : null}
            <div><dt className="text-gray-500">Identyfikator</dt><dd className="font-mono text-xs text-gray-700 break-all">{p.id}</dd></div>
            <dd>
              <a href={p.geoportalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand-blue font-semibold hover:underline">
                Zobacz na mapie w Geoportalu <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </dd>
            <dd className="text-xs text-gray-500">To nie Twoja działka? Nic nie szkodzi — zgłoszenie mamy, numer ustalimy w rozmowie.</dd>
          </dl>
        </div>
      ) : (
        <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-4">
          Nie znaleźliśmy tej działki w rejestrze po podanym opisie. Nic straconego — zgłoszenie mamy,
          a pośrednik ustali obręb i numer w rozmowie.
        </p>
      )}

      {result.generalPlan ? (
        <div className="text-sm">
          <p className="font-semibold text-brand-navy">Plan ogólny gminy</p>
          <p className="text-gray-600 mt-1">{result.generalPlan.summary}</p>
          <p className="text-xs text-gray-500 mt-1">
            Stan na {result.generalPlan.checkedAt}.
            {result.generalPlan.sourceUrl ? (
              <> Źródło: <a href={result.generalPlan.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">e-mapa.net</a>.</>
            ) : null}
          </p>
        </div>
      ) : null}

      {result.mpzp.status === "found" ? (
        <div className="text-sm">
          <p className="font-semibold text-brand-navy">Plan miejscowy (MPZP)</p>
          <p className="text-gray-600 mt-1">
            Według krajowej bazy planów środek działki leży w obszarze planu miejscowego (uchwała {result.mpzp.resolution} z {result.mpzp.resolutionDate}).
            Co plan przewiduje dla tej działki i czy obejmuje ją całą, odczytamy z rysunku planu.
          </p>
          <p className="mt-1 flex flex-wrap gap-x-4">
            {result.mpzp.textUrl ? <a href={result.mpzp.textUrl} target="_blank" rel="noopener noreferrer" className="text-brand-blue hover:underline">Treść uchwały</a> : null}
            {result.mpzp.drawingUrl ? <a href={result.mpzp.drawingUrl} target="_blank" rel="noopener noreferrer" className="text-brand-blue hover:underline">Rysunek planu</a> : null}
          </p>
        </div>
      ) : result.mpzp.status === "none" ? (
        <div className="text-sm">
          <p className="font-semibold text-brand-navy">Plan miejscowy (MPZP)</p>
          <p className="text-gray-600 mt-1">
            W krajowej bazie planów nie ma planu miejscowego dla tego miejsca. To jeszcze nic nie przesądza — sprawdzimy w gminie,
            czy działka leży w obszarze uzupełnienia zabudowy i czy wydano dla niej decyzję o warunkach zabudowy.
          </p>
        </div>
      ) : null}

      <div className="bg-brand-light-blue rounded-xl p-5">
        <p className="font-bold text-brand-navy">Co dalej</p>
        <p className="text-gray-700 text-sm mt-1">
          {nextStep(plan, result.gmina)} {COMPANY.callbackPromise} Nie chcesz czekać? Zadzwoń:{" "}
          <a href={`tel:${COMPANY.phone}`} className="font-semibold text-brand-navy underline">{COMPANY.phoneDisplay}</a>.
        </p>
        <p className="text-gray-600 text-xs mt-3">
          Wypis i wyrys z planu (oficjalny dokument) wydaje urząd gminy na wniosek. Pomożemy go złożyć.
        </p>
      </div>

      <p className="text-xs text-gray-400 leading-relaxed">
        Źródło: GUGiK, ULDK; Krajowa Integracja Miejscowych Planów Zagospodarowania Przestrzennego (GUGiK); e-mapa.net (plany ogólne).{" "}
        {MINI_DISCLAIMER(result.checkedAt)}
      </p>
    </div>
  );
}

export function ParcelCheckForm() {
  const mountedAt = useRef(Date.now());
  const [done, setDone] = useState(false);
  const [result, setResult] = useState<MiniResult | null>(null);
  const [plan, setPlan] = useState("");
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ParcelFormData>({ resolver: zodResolver(parcelFormSchema) });

  async function onSubmit(data: ParcelFormData) {
    setLoading(true);
    setServerError("");
    try {
      const res = await fetch("/api/dzialka", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, elapsedMs: Date.now() - mountedAt.current }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setResult(body.result ?? null);
        trackEvent("Paszport działki wysłany", { gmina: data.gmina, cel: data.plan });
        setPlan(data.plan);
        setDone(true);
      } else {
        setServerError(body.error ?? `Wystąpił błąd. Zadzwoń: ${COMPANY.phoneDisplay}.`);
      }
    } catch {
      setServerError(`Brak połączenia. Zadzwoń: ${COMPANY.phoneDisplay}.`);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8" role="status" aria-live="polite">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="w-10 h-10 text-green-500 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-xl font-bold text-brand-navy">Dziękujemy, zgłoszenie przyjęte</h2>
            <p className="text-gray-500 text-sm">{COMPANY.callbackPromise}</p>
          </div>
        </div>
        <Result result={result} plan={plan} />
      </div>
    );
  }

  const err = (msg?: string, id?: string) =>
    msg ? <p id={id} role="alert" className="text-red-500 text-xs mt-1">{msg}</p> : null;

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-label="Sprawdź swoją działkę"
      className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-5"
    >
      {/* Honeypot przeciw botom — patrz /api/dzialka */}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" {...register("website")} />

      <div className="grid sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="pd-gmina" className={labelClass}>Gmina *</label>
          <select id="pd-gmina" defaultValue="" {...register("gmina")} aria-invalid={!!errors.gmina} className={`${inputClass} text-gray-700`}>
            <option value="" disabled>Wybierz gminę</option>
            {GMINY.map((g) => <option key={g} value={g}>{g === "inna" ? "Inna gmina" : g}</option>)}
          </select>
          {err(errors.gmina?.message)}
        </div>
        <div>
          <label htmlFor="pd-lokalizacja" className={labelClass}>Gdzie jest działka *</label>
          <input id="pd-lokalizacja" type="text" placeholder="np. Maruny 123/4" {...register("lokalizacja")} aria-invalid={!!errors.lokalizacja} aria-describedby="pd-lokalizacja-hint" className={inputClass} />
          <p id="pd-lokalizacja-hint" className="text-xs text-gray-500 mt-1">Miejscowość (obręb) i numer działki. Numer znajdziesz w akcie notarialnym lub wypisie z rejestru gruntów.</p>
          {err(errors.lokalizacja?.message)}
        </div>
      </div>

      <fieldset>
        <legend className={labelClass}>Co planujesz? *</legend>
        <div className="grid sm:grid-cols-2 gap-2">
          {PLANS.map(({ value, label }) => (
            <label key={value} className="flex items-center gap-3 border border-gray-200 rounded-lg px-4 py-3 text-sm cursor-pointer hover:border-brand-blue has-[:checked]:border-brand-blue has-[:checked]:bg-brand-light-blue/50">
              <input type="radio" value={value} {...register("plan")} className="accent-brand-blue" />
              {label}
            </label>
          ))}
        </div>
        {err(errors.plan?.message)}
      </fieldset>

      <div className="grid sm:grid-cols-3 gap-5">
        <div>
          <label htmlFor="pd-telefon" className={labelClass}>Telefon *</label>
          <input id="pd-telefon" type="tel" autoComplete="tel" {...register("telefon")} aria-invalid={!!errors.telefon} className={inputClass} />
          {err(errors.telefon?.message)}
        </div>
        <div>
          <label htmlFor="pd-imie" className={labelClass}>Imię</label>
          <input id="pd-imie" type="text" autoComplete="given-name" {...register("imie")} className={inputClass} />
        </div>
        <div>
          <label htmlFor="pd-email" className={labelClass}>E-mail</label>
          <input id="pd-email" type="email" autoComplete="email" {...register("email")} aria-invalid={!!errors.email} className={inputClass} />
          {err(errors.email?.message)}
        </div>
      </div>

      <div>
        <label htmlFor="pd-uwagi" className={labelClass}>Uwagi</label>
        <textarea id="pd-uwagi" rows={3} maxLength={500} placeholder="np. współwłasność z rodzeństwem, dojazd drogą gruntową" {...register("uwagi")} className={`${inputClass} resize-none`} />
        {err(errors.uwagi?.message)}
      </div>

      <div>
        <label className="flex items-start gap-3 text-sm text-gray-600">
          <input type="checkbox" {...register("zgoda")} className="mt-1 accent-brand-blue" />
          <span>
            Zgadzam się na kontakt telefoniczny i SMS w sprawie tego zgłoszenia. Administratorem danych jest {COMPANY.legal.fullName}.
            Szczegóły w <a href="/rodo" className="underline hover:text-gray-800">klauzuli RODO</a>. *
          </span>
        </label>
        {err(errors.zgoda?.message)}
        <label className="flex items-start gap-3 text-sm text-gray-600 mt-3">
          <input type="checkbox" {...register("zgodaMarketing")} className="mt-1 accent-brand-blue" />
          <span>
            Chcę od czasu do czasu dostać SMS lub e-mail o zmianach w planie gminy i na rynku działek (nieobowiązkowe).
            Zgodę mogę wycofać w każdej chwili.
          </span>
        </label>
      </div>

      {serverError && <p role="alert" className="text-red-500 text-sm">{serverError}</p>}

      <button
        type="submit"
        disabled={loading}
        aria-busy={loading}
        className="w-full bg-brand-red text-white py-4 rounded-lg font-bold text-base hover:bg-red-700 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
      >
        <MapPin className="w-5 h-5" aria-hidden="true" />
        {loading ? "Sprawdzamy w rejestrach…" : "Sprawdź działkę"}
      </button>
    </form>
  );
}
