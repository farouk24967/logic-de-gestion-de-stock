-- ===== V2 : équipe (rôles), licences, administration =====
-- Déjà appliquée sur le projet Supabase. Sert de référence pour recréer la base.
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists public.equipe (
  user_id uuid primary key references auth.users(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'vendeur' check (role in ('vendeur','gerant')),
  created_at timestamptz not null default now()
);
create index if not exists equipe_owner on public.equipe(owner_id);
create table if not exists public.licences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  expire_le date,
  actif boolean not null default true,
  note text default ''
);
alter table public.admins enable row level security;
alter table public.equipe enable row level security;
alter table public.licences enable row level security;
revoke all on public.admins, public.equipe, public.licences from anon, authenticated;

create or replace function public.data_owner() returns uuid language sql stable security definer set search_path = ''
as $$ select coalesce((select e.owner_id from public.equipe e where e.user_id = auth.uid()), auth.uid()) $$;
create or replace function public.licence_ok(p_owner uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select l.actif and (l.expire_le is null or l.expire_le >= current_date) from public.licences l where l.user_id = p_owner), true) $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

drop policy if exists "Users can read own data" on public.user_data;
drop policy if exists "Users can insert own data" on public.user_data;
drop policy if exists "Users can update own data" on public.user_data;
create policy "data lecture" on public.user_data for select to authenticated using (user_id = public.data_owner() and public.licence_ok(user_id));
create policy "data ajout" on public.user_data for insert to authenticated with check (user_id = public.data_owner() and public.licence_ok(user_id));
create policy "data modification" on public.user_data for update to authenticated
  using (user_id = public.data_owner() and public.licence_ok(user_id)) with check (user_id = public.data_owner() and public.licence_ok(user_id));

-- Fonctions : _creer_compte, mon_profil, equipe_lister/creer/supprimer/reset_mdp,
-- admin_lister/set_licence/creer_client/reset_mdp : voir la base (schéma public).
-- Pour désigner un administrateur : insert into public.admins select id from auth.users where email = 'NOM@inventra.app';
