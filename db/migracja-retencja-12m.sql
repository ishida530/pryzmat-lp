-- ============================================================
-- Migracja: retencja zgłoszeń 12 miesięcy od zgłoszenia (dawniej 3 lata).
-- DO RĘCZNEGO URUCHOMIENIA: Neon Console → SQL Editor → wklej → Run.
-- Idempotentna — można uruchomić ponownie bez skutków ubocznych.
--
-- Zgodne z /rodo i /polityka-prywatnosci: dane z formularzy przechowujemy 12 miesięcy od zgłoszenia,
-- chyba że doszło do zawarcia umowy (outcome = 'umowa' — tych wierszy migracja nie zmienia).
-- Kod (lib/leads/store.ts) ustawia delete_after w insercie, więc krok 1 dotyczy tylko innych zapisów.
-- Usuwanie po delete_after robi codzienny cron /api/cron/zgloszenia (purgeExpired).
-- ============================================================

begin;

-- 1. Nowa wartość domyślna kolumny.
alter table leads alter column delete_after set default (now() + interval '12 months')::date;

-- 2. Istniejące zgłoszenia bez umowy: termin usunięcia = 12 miesięcy od zgłoszenia
--    (tylko skrócenie — nie wydłużamy nikomu terminu).
update leads
set delete_after = (created_at + interval '12 months')::date
where outcome is distinct from 'umowa'
  and delete_after > (created_at + interval '12 months')::date;

commit;

-- Kontrola po uruchomieniu (tylko odczyt):
-- select column_default from information_schema.columns where table_name = 'leads' and column_name = 'delete_after';
-- select count(*) filter (where delete_after < current_date) as do_usuniecia_przy_najblizszym_cronie, count(*) as wszystkie from leads;
