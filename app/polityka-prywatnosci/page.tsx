import type { Metadata } from "next";
import { createMetadata } from "@/lib/seo";
import { COMPANY } from "@/lib/constants";

export const metadata: Metadata = {
  ...createMetadata(
    "Polityka prywatności",
    "Polityka prywatności Biura Nieruchomości PRYZMAT. Informacje o przetwarzaniu danych osobowych zgodnie z RODO.",
    "/polityka-prywatnosci"
  ),
  robots: { index: false, follow: false },
};

export default function PolitykaPrywatnosci() {
  return (
    <div>
      <section className="bg-brand-navy py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-brand-red text-xs font-bold tracking-widest uppercase mb-3">
            DOKUMENTY PRAWNE
          </p>
          <h1 className="text-3xl lg:text-4xl font-extrabold text-white">
            Polityka prywatności
          </h1>
          <p className="text-gray-300 mt-3">
            Ostatnia aktualizacja: grudzień 2026
          </p>
        </div>
      </section>

      <section className="py-16 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 prose prose-gray">
          <h2 className="text-xl font-bold text-brand-navy mt-8 mb-4">
            1. Administrator danych
          </h2>
          <p className="text-gray-600 leading-relaxed">
            Administratorem Twoich danych osobowych jest{" "}
            <strong>{COMPANY.legal.fullName}</strong> (marka {COMPANY.name}, {COMPANY.shortName}), NIP {COMPANY.legal.nip}, REGON {COMPANY.legal.regon}, z siedzibą pod adresem{" "}
            {COMPANY.legal.address}. Kontakt:{" "}
            <a href={`mailto:${COMPANY.email}`} className="text-brand-blue hover:underline">
              {COMPANY.email}
            </a>
            ,{" "}
            <a href={`tel:${COMPANY.phone}`} className="text-brand-blue hover:underline">
              {COMPANY.phoneDisplay}
            </a>
            .
          </p>

          <h2 className="text-xl font-bold text-brand-navy mt-8 mb-4">
            2. Jakie dane zbieramy
          </h2>
          <p className="text-gray-600 leading-relaxed">
            Za pośrednictwem formularzy kontaktowych zbieramy: imię, numer
            telefonu oraz opcjonalnie adres e-mail i treść wiadomości. W
            formularzach dla właścicieli także rodzaj nieruchomości, a przy
            sprzedaży miejscowość (opcjonalnie). Zapisujemy też skrót (hash)
            adresu IP, aby ograniczać nadużycia formularzy. W
            formularzu „Sprawdź swoją działkę” dodatkowo: gminę i oznaczenie
            działki, identyfikator działki z rejestru GUGiK, to, co planujesz
            zrobić z działką, uwagi oraz informację o zgodzie marketingowej.
            Dane podane są dobrowolnie i służą do odpowiedzi na Twoje
            zapytanie.
          </p>
          <p className="text-gray-600 leading-relaxed mt-3">
            Przy wysłaniu formularza oraz przy kliknięciu numeru telefonu lub
            przycisku WhatsApp zapisujemy też ogólne źródło wejścia na stronę,
            np. „Facebook”, „Google”, „ulotka” albo „nieustalone”. Ustalamy je z
            adresu, pod którym strona została otwarta, i z nazwy strony
            odsyłającej; do bazy trafia tylko nazwa źródła. Do wysłania
            formularza lub kliknięcia ta informacja jest tylko w pamięci
            otwartej strony: nie używamy do tego plików cookies ani pamięci
            przeglądarki i nie tworzymy Twojego profilu. Zapis kliknięcia nie
            zawiera danych osobowych (tylko rodzaj kontaktu, podstronę,
            źródło i czas).
          </p>

          <h2 className="text-xl font-bold text-brand-navy mt-8 mb-4">
            3. Cel i podstawa przetwarzania
          </h2>
          <p className="text-gray-600 leading-relaxed">
            Twoje dane przetwarzamy w celu odpowiedzi na zapytanie (art. 6 ust.
            1 lit. b RODO — wykonanie umowy / podjęcie działań na żądanie osoby),
            w celu uporządkowania zgłoszeń i pomiaru czasu odpowiedzi (art. 6
            ust. 1 lit. f RODO — prawnie uzasadniony interes), w celu oceny,
            które kanały (np. Facebook, Google, ulotki) są skuteczne (art. 6
            ust. 1 lit. f RODO — prawnie uzasadniony interes) oraz w celach
            marketingowych na podstawie zgody (art. 6 ust. 1 lit. a RODO).
          </p>
          <p className="text-gray-600 leading-relaxed mt-3">
            Zgoda marketingowa w formularzu „Sprawdź swoją działkę” („Chcę od
            czasu do czasu dostać SMS lub e-mail o zmianach w planie gminy i na
            rynku działek”) jest nieobowiązkowa. Bez niej obsłużymy zgłoszenie
            tak samo. Zgodę możesz wycofać w każdej chwili, pisząc na{" "}
            <a href={`mailto:${COMPANY.email}`} className="text-brand-blue hover:underline">
              {COMPANY.email}
            </a>{" "}
            albo dzwoniąc pod {COMPANY.phoneDisplay}.
          </p>

          <h2 className="text-xl font-bold text-brand-navy mt-8 mb-4">
            4. Odbiorcy danych
          </h2>
          <p className="text-gray-600 leading-relaxed">
            Dane przekazujemy wyłącznie podmiotom, które świadczą dla nas usługi,
            w zakresie niezbędnym do ich wykonania, na podstawie umów
            powierzenia: ASARI CRM (system do obsługi klientów biura), Vercel
            (hosting strony i formularzy), Neon (baza danych zgłoszeń) oraz OVH
            (poczta e-mail). W razie transakcji — za Twoją wiedzą — także
            kancelarii notarialnej lub doradcy kredytowemu, a organom publicznym
            tylko wtedy, gdy wymagają tego przepisy. Nie sprzedajemy danych.
          </p>
          <p className="text-gray-600 leading-relaxed mt-3">
            Dane przechowujemy na serwerach w Unii Europejskiej (Frankfurt) i przesyłamy w formie zaszyfrowanej (HTTPS, szyfrowane połączenia z bazą i pocztą); dostawcy szyfrują je także na dyskach. Część dostawców (Vercel, Neon) ma siedzibę w USA — ewentualne przekazanie danych poza Europejski Obszar Gospodarczy zabezpieczają standardowe klauzule umowne zatwierdzone przez Komisję Europejską.
          </p>

          <h2 className="text-xl font-bold text-brand-navy mt-8 mb-4">
            5. Okres przechowywania danych
          </h2>
          <p className="text-gray-600 leading-relaxed">
            Dane z formularzy przechowujemy 12 miesięcy od wysłania zgłoszenia,
            a potem automatycznie je usuwamy — chyba że doszło do zawarcia
            umowy pośrednictwa (wtedy przez czas trwania umowy i 5 lat od jej
            zakończenia lub dłużej, jeśli wymagają tego przepisy). Dane
            przetwarzane na podstawie zgody — do jej wycofania, nie dłużej niż
            12 miesięcy od zgłoszenia. Źródło wejścia zapisane przy zgłoszeniu
            usuwamy razem ze zgłoszeniem, a zapisy kliknięć telefonu i WhatsApp
            po 24 miesiącach.
          </p>

          <h2 className="text-xl font-bold text-brand-navy mt-8 mb-4">
            6. Twoje prawa
          </h2>
          <p className="text-gray-600 leading-relaxed">
            Przysługuje Ci prawo dostępu do danych, ich sprostowania, usunięcia,
            ograniczenia przetwarzania, przenoszenia, a także prawo sprzeciwu
            wobec przetwarzania. W celu skorzystania z praw skontaktuj się z
            nami pod adresem{" "}
            <a href={`mailto:${COMPANY.email}`} className="text-brand-blue hover:underline">
              {COMPANY.email}
            </a>
            .
          </p>

          <h2 className="text-xl font-bold text-brand-navy mt-8 mb-4">
            7. Pliki cookies
          </h2>
          <p className="text-gray-600 leading-relaxed">
            Strona może używać plików cookies do prawidłowego funkcjonowania.
            Cookies techniczne są niezbędne do działania serwisu. Możesz
            wyłączyć cookies w ustawieniach przeglądarki — może to wpłynąć na
            działanie niektórych funkcji strony.
          </p>
          <p className="text-gray-600 leading-relaxed mt-4">
            Statystyka odwiedzin: korzystamy z Vercel Web Analytics, żeby wiedzieć,
            ile osób odwiedza stronę, które podstrony są przydatne i jak często używane są
            np. przyciski telefonu, formularza i udostępniania oferty. To anonimowa
            statystyka zbiorcza — nie używa plików cookies, nie śledzi Cię między
            stronami i nie pozwala nam ustalić, kim jesteś. Nie zapisujemy w niej
            danych z formularzy (imienia, telefonu, e-maila ani treści wiadomości).
          </p>

          <h2 className="text-xl font-bold text-brand-navy mt-8 mb-4">
            8. Kontakt w sprawach ochrony danych
          </h2>
          <p className="text-gray-600 leading-relaxed">
            W sprawach dotyczących ochrony danych osobowych możesz kontaktować
            się pisemnie pod adresem siedziby lub mailowo:{" "}
            <a href={`mailto:${COMPANY.email}`} className="text-brand-blue hover:underline">
              {COMPANY.email}
            </a>
            . Przysługuje Ci również prawo wniesienia skargi do Prezesa Urzędu
            Ochrony Danych Osobowych (uodo.gov.pl).
          </p>
        </div>
      </section>
    </div>
  );
}
