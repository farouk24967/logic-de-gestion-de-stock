-- ===== V3 : quota de stockage par client + notifications push =====
-- Déjà appliquée sur le projet Supabase. Les clés VAPID et le secret sont dans public.push_config
-- (jamais dans le dépôt) : insert into public.push_config values ('vapid_public',...),('vapid_private',...),('vapid_subject','mailto:...'),('secret',...);
create extension if not exists pg_net with schema extensions;
alter table public.licences add column if not exists limite_octets bigint not null default 20971520; -- 20 Mo par défaut
create table if not exists public.push_config (cle text primary key, valeur text not null);
create table if not exists public.push_abonnements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique, p256dh text not null, auth text not null, created_at timestamptz not null default now()
);
create table if not exists public.quota_alertes (
  owner_id uuid not null references auth.users(id) on delete cascade, palier int not null,
  envoye_le timestamptz not null default now(), primary key (owner_id, palier)
);
alter table public.push_config enable row level security;
alter table public.push_abonnements enable row level security;
alter table public.quota_alertes enable row level security;
revoke all on public.push_config, public.push_abonnements, public.quota_alertes from anon, authenticated;
-- Trigger public.quota_controle (AFTER INSERT/UPDATE sur user_data) :
--   refuse toute écriture qui dépasse la limite et fait grossir les données (réduire reste possible),
--   notifie via la fonction Edge « quota-push » aux paliers 80 %, 95 % et 100 %.
-- RPC : mon_stockage, push_cle_publique, push_enregistrer, push_supprimer, admin_lister, admin_set_quota.
