import type { Metadata } from "next";
import { createMetadata } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { Phone, Mail, Users } from "lucide-react";
import { COMPANY } from "@/lib/constants";
import { telHref } from "@/lib/offer-seo";
import { getUsers } from "@/lib/asari";
import type { AsariUser } from "@/lib/asari";

// ISR jak pozostałe strony (raport SEO T2): HTML z cache, odświeżany co godzinę.
// Wcześniej `force-dynamic` → każde wejście czekało na ASARI (Cache-Control: no-store, ~1,2 s).
export const revalidate = 3600;

const TITLE = "Nasz zespół — biuro nieruchomości PRYZMAT Barczewo";
const DESCRIPTION =
  "Poznaj nasz zespół agentów nieruchomości z Barczewa i Olsztyna. Doświadczeni, lokalni specjaliści z rynku warmińsko-mazurskiego.";

/**
 * Lista agentów z ASARI.
 *
 * - Pusta lista → `[]` (strona z danymi biura i `noindex`).
 * - Błąd ASARI przy budowaniu → `[]`, żeby build przeszedł.
 * - Błąd ASARI przy odświeżaniu ISR → wyjątek: Next zostawia wtedy poprzednią, poprawną
 *   wersję strony zamiast zapisać na godzinę pustą listę.
 */
async function loadTeam(): Promise<AsariUser[]> {
  try {
    return (await getUsers()) ?? [];
  } catch (err) {
    // Sygnały Next (np. render dynamiczny) muszą przejść dalej, to nie jest awaria ASARI.
    if ((err as { digest?: string } | null)?.digest === "DYNAMIC_SERVER_USAGE") throw err;
    console.error("[ASARI] getUsers failed:", err);
    if (process.env.NEXT_PHASE === "phase-production-build") return [];
    throw err;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const users = await loadTeam();
  const base = createMetadata(TITLE, DESCRIPTION, "/zespol");
  // Bez listy agentów strona jest cienka — nie indeksujemy jej, dopóki ASARI jej nie zwróci.
  return users.length > 0 ? base : { ...base, robots: { index: false, follow: true } };
}

function AgentTile({ user }: { user: AsariUser }) {
  const initials  = `${user.firstName?.charAt(0) ?? ""}${user.lastName?.charAt(0) ?? ""}`.toUpperCase();
  const photoUrl  = user.imageId ? `https://img.asariweb.pl/normal/${user.imageId}` : null;
  const fullName  = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow p-8 flex flex-col items-center text-center">
      {/* Photo or initials */}
      <div className="w-24 h-24 rounded-full overflow-hidden bg-brand-navy/10 flex items-center justify-center mb-5 shrink-0">
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt={fullName}
            width={96}
            height={96}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-brand-navy font-extrabold text-2xl">{initials}</span>
        )}
      </div>

      <h2 className="font-extrabold text-brand-navy text-lg mb-1">{fullName}</h2>
      <p className="text-xs text-gray-400 uppercase tracking-widest mb-4">Agent nieruchomości</p>

      <div className="space-y-2 w-full">
        {user.phoneNumber && (
          <a
            href={`tel:${telHref(user.phoneNumber)}`}
            className="flex items-center justify-center gap-2 text-sm text-brand-navy hover:text-brand-blue transition-colors font-medium"
          >
            <Phone className="w-4 h-4" />
            {user.phoneNumber}
          </a>
        )}
        {user.email && (
          <a
            href={`mailto:${user.email}`}
            className="flex items-center justify-center gap-2 text-sm text-gray-500 hover:text-brand-blue transition-colors truncate"
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span className="truncate">{user.email}</span>
          </a>
        )}
      </div>

      <Link
        href={`/kontakt?agent=${encodeURIComponent(fullName)}`}
        className="mt-6 w-full bg-brand-navy text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-blue-900 transition-colors"
      >
        Skontaktuj się
      </Link>
    </div>
  );
}

function TeamFallback() {
  return (
    <div className="max-w-2xl mx-auto text-center bg-white rounded-2xl border border-gray-100 shadow-sm p-10">
      <Users className="w-12 h-12 mx-auto mb-4 text-brand-navy/30" />
      <h2 className="text-xl font-extrabold text-brand-navy mb-2">
        Porozmawiaj z nami bezpośrednio
      </h2>
      <p className="text-gray-500 text-sm mb-6">
        Chętnie odpowiemy na pytania o sprzedaż, kupno lub wynajem nieruchomości
        w Barczewie, Olsztynie i okolicach.
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-6">
        <a
          href={`tel:${COMPANY.phone}`}
          className="inline-flex items-center gap-2 text-brand-navy font-semibold hover:text-brand-blue transition-colors"
        >
          <Phone className="w-4 h-4" />
          {COMPANY.phoneDisplay}
        </a>
        <a
          href={`mailto:${COMPANY.email}`}
          className="inline-flex items-center gap-2 text-gray-600 hover:text-brand-blue transition-colors"
        >
          <Mail className="w-4 h-4" />
          {COMPANY.email}
        </a>
      </div>
      <Link
        href="/kontakt"
        className="inline-flex items-center gap-2 bg-brand-navy text-white px-8 py-3 rounded-lg font-semibold hover:bg-blue-900 transition-colors"
      >
        Przejdź do kontaktu
      </Link>
    </div>
  );
}

function TeamList({ users }: { users: AsariUser[] }) {
  if (users.length === 0) return <TeamFallback />;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
      {users.map((user) => (
        <AgentTile key={user.id} user={user} />
      ))}
    </div>
  );
}

// JSON-LD Person dla agentów, powiązany z biurem z JSON-LD strony głównej (#biuro).
// Tylko imię, nazwisko i rola — telefon i e-mail są widoczne na stronie.
function teamSchema(users: AsariUser[]) {
  return {
    "@context": "https://schema.org",
    "@graph": users
      .map((u) => `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim())
      .filter(Boolean)
      .map((name) => ({
        "@type": "Person",
        name,
        jobTitle: "Agent nieruchomości",
        worksFor: { "@id": `${COMPANY.website}/#biuro` },
      })),
  };
}

export default async function ZespolPage() {
  const users = await loadTeam();

  return (
    <div className="min-h-screen bg-gray-50">
      {users.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(teamSchema(users)) }}
        />
      )}
      {/* Header */}
      <div className="relative overflow-hidden py-14 lg:py-20 bg-brand-dark-navy">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 60% 80% at 80% 50%, rgba(46,110,197,0.22) 0%, transparent 70%)",
          }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-brand-red text-xs font-bold tracking-widest uppercase mb-3">
            ZESPÓŁ
          </p>
          <h1 className="text-3xl lg:text-4xl font-extrabold text-white mb-3">
            Nasz <span className="text-blue-300">zespół agentów</span>
          </h1>
          <p className="text-gray-300 text-base max-w-xl">
            Lokalni specjaliści z wieloletnim doświadczeniem na rynku nieruchomości
            w Barczewie, Olsztynie i powiecie olsztyńskim.
          </p>
        </div>
      </div>

      {/* Team grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <TeamList users={users} />

        {/* CTA */}
        <div className="mt-16 text-center bg-white rounded-2xl border border-gray-100 shadow-sm p-10">
          <h2 className="text-2xl font-extrabold text-brand-navy mb-3">
            Dołącz do naszego zespołu
          </h2>
          <p className="text-gray-500 text-sm mb-6 max-w-md mx-auto">
            Szukamy doświadczonych agentów nieruchomości. Oferujemy elastyczne
            warunki współpracy i dostęp do systemu CRM.
          </p>
          <Link
            href={`/kontakt?cel=inne`}
            className="inline-flex items-center gap-2 bg-brand-navy text-white px-8 py-3 rounded-lg font-semibold hover:bg-blue-900 transition-colors"
          >
            Skontaktuj się z nami
          </Link>
        </div>
      </div>
    </div>
  );
}
