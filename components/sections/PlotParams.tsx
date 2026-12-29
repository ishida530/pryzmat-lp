import Link from "next/link";
import type { PlotParam } from "@/lib/plot-params";

export function PlotParams({ params, contactHref }: { params: PlotParam[]; contactHref: string }) {
  if (!params.some((p) => p.value)) return null;
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 mb-8">
      <h2 className="text-xl font-bold text-brand-navy mb-4">Parametry działki</h2>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
        {params.map((p) => (
          <div key={p.label} className="flex justify-between gap-4 py-3 border-b border-gray-100">
            <dt className="text-gray-600">{p.label}</dt>
            <dd className="font-semibold text-brand-navy text-right">
              {p.value ?? (
                <Link href={contactHref} className="text-brand-blue hover:underline" aria-label={`Zapytaj: ${p.label}`}>
                  zapytaj
                </Link>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-gray-500 mt-4">
        Dane pochodzą z opisu oferty. Przed zakupem potwierdź je w urzędzie gminy i u dostawców mediów.
      </p>
    </div>
  );
}
