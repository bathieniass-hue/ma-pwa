-- À exécuter une seule fois dans Supabase > SQL Editor > New query > Run

-- 1. Table des notes : chaque note appartient à un utilisateur
create table if not exists public.notes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titre       text not null check (char_length(titre) between 1 and 120),
  contenu     text check (char_length(contenu) <= 2000),
  created_at  timestamptz not null default now()
);

create index if not exists notes_user_id_idx on public.notes (user_id);

-- 2. Sécurité : chaque utilisateur ne voit et ne modifie QUE ses propres notes
alter table public.notes enable row level security;

create policy "Lire ses notes" on public.notes
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Créer ses notes" on public.notes
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "Modifier ses notes" on public.notes
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Supprimer ses notes" on public.notes
  for delete to authenticated using ((select auth.uid()) = user_id);
