-- ============================================================
-- Schemat bazy Neon (Postgres) — połączone dawne migracje Supabase 0001–0003.
-- Idempotentny (if not exists) — można uruchamiać wielokrotnie.
-- Uruchamiany automatycznie przez scripts/migrate-supabase-to-neon.ts
-- albo ręcznie: Neon Console → SQL Editor → wklej → Run.
--
-- Bez RLS/policy — to był mechanizm Supabase (role anon/service_role).
-- Na Neonie aplikacja łączy się wyłącznie server-side przez DATABASE_URL.
-- ============================================================

-- ─── Oferty nieruchomości (sync z ASARI przez /api/sync) ─────────────────────
create table if not exists listings (
  -- klucz główny = ASARI listing id
  id                 integer primary key,

  -- pole do wykrywania zmian przy syncu — wartość z ASARI lastUpdated
  asari_last_updated text    not null default '',

  slug               text    not null,
  status             text    not null default 'Active',
  listing_id         text,

  type               text    not null,
  purpose            text    not null,   -- 'sprzedaz' | 'wynajem'

  title              text    not null,
  description        text    not null default '',

  location           text    not null default '—',
  geo_lat            numeric,
  geo_lng            numeric,

  price              numeric not null default 0,
  price_m2           numeric,

  area               numeric not null default 0,
  unit               text    not null default 'm²',

  rooms              integer,
  bathrooms          integer,
  floor              integer,
  total_floors       integer,

  image_url          text,
  thumbnail_url      text,
  all_photo_ids      integer[] not null default '{}',

  features           text[]    not null default '{}',

  agent              jsonb,
  nested_listings    jsonb,

  synced_at          timestamptz not null default now(),

  -- null = jeszcze nie zgłoszona do Postfly (albo zgłoszenie się nie powiodło)
  social_post_synced_at timestamptz,
  -- id oferty-rodzica (lokal w ramach inwestycji) — pomijany przy postach social
  parent_listing_id  integer
);

create index if not exists idx_listings_status  on listings (status);
create index if not exists idx_listings_type    on listings (type);
create index if not exists idx_listings_purpose on listings (purpose);
create index if not exists idx_listings_slug    on listings (slug);

-- Kiedy oferta pierwszy raz trafiła do bazy. Posty social tylko dla ofert NOWYCH (decyzja właściciela,
-- 17.10.2026): oferty istniejące przed tą zmianą mają NULL i nigdy nie są ogłaszane, nowe dostają now()
-- przy pierwszym insercie (upsert w /api/sync nie nadpisuje tej kolumny).
alter table listings add column if not exists first_seen_at timestamptz;
alter table listings alter column first_seen_at set default now();

-- Surowe parametry działki z ASARI (lib/plot-params.ts). Kolumna musi istnieć PRZED wdrożeniem kodu,
-- bo /api/sync ją zapisuje.
alter table listings add column if not exists plot jsonb;

-- ─── Artykuły (archiwum — blog działa z content/blog/*.mdx) ──────────────────
-- Przeniesione z Supabase, żeby nie stracić danych. scripts/export-articles-to-mdx.ts
-- czyta stąd przy eksporcie do MDX.
create table if not exists articles (
  id                bigint generated always as identity primary key,
  slug              text not null unique,
  status            text not null default 'draft', -- 'draft' | 'published'
  title             text not null,
  content           text not null,
  meta_title        text not null,
  meta_description  text not null,
  target_keyword    text not null,
  city              text not null,
  pillar            text not null,
  model_content     text not null default 'gpt-4o',
  model_meta        text not null default 'gpt-4o-mini',
  created_at        timestamptz not null default now(),
  published_at      timestamptz
);

create index if not exists idx_articles_status on articles (status);

-- ─── Kontakty z kanałów strony (pomiar: skąd przychodzą klienci) ────────────
-- Zapisywane przez /api/zdarzenie (klik w telefon / WhatsApp) i /api/kontakt (wysłany formularz).
-- Bez danych osobowych: tylko rodzaj kontaktu, podstrona i źródło wejścia. Usuwane po 24 miesiącach (cron).
create table if not exists contact_events (
  id          bigserial   primary key,
  type        text        not null,   -- 'tel' | 'whatsapp' | 'formularz'
  path        text        not null default '',
  source      text        not null default '',   -- tel/whatsapp: kod kanału z lib/traffic-source.ts; formularz: nazwa formularza
  created_at  timestamptz not null default now()
);
create index if not exists contact_events_created_at_idx on contact_events (created_at desc);
-- ─── Zgłoszenia z formularzy (karta zgłoszenia, docs/SPEC-paszport-dzialki-i-agent-zgloszen.md §1) ───
-- Dane osobowe: przechowywane do delete_after (12 miesięcy od zgłoszenia), patrz /rodo i polityka prywatności.
-- Usuwa je codzienny cron /api/cron/zgloszenia (poza outcome = 'umowa').
create table if not exists leads (
  id                 uuid        primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  source             text        not null default '',
  page_path          text        not null default '',
  listing_id         text,
  name               text        not null default '',
  phone              text        not null default '',
  email              text        not null default '',
  payload            jsonb       not null default '{}',
  card               jsonb       not null default '{}',
  priority           text        not null default 'zimny',   -- goracy | cieply | zimny | spam
  ai_used            boolean     not null default false,
  asari_customer_id  text,
  mail_sent          boolean     not null default false,
  ip_hash            text        not null default '',          -- do limitu zgłoszeń, bez surowego IP
  contacted_at       timestamptz,
  outcome            text,                                     -- spotkanie | umowa | brak | nieaktualne (lib/leads/outcome.ts)
  delete_after       date        not null default (now() + interval '12 months')::date
);
create index if not exists leads_created_at_idx on leads (created_at desc);
create index if not exists leads_ip_hash_idx on leads (ip_hash, created_at desc);
-- Retencja 12 miesięcy (dawniej 3 lata) — dla tabel utworzonych wcześniej, zob. db/migracja-retencja-12m.sql.
alter table leads alter column delete_after set default (now() + interval '12 months')::date;
