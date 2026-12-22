-- Vaste boodschappen: gedeeld lijstje van dingen die vaak gehaald moeten worden.
create table public.shopping_favorites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
create unique index shopping_favorites_unique on public.shopping_favorites(household_id, lower(text));

alter table public.shopping_favorites enable row level security;
create policy shopping_favorites_all on public.shopping_favorites for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
grant select, insert, update, delete on public.shopping_favorites to authenticated;

alter publication supabase_realtime add table public.shopping_favorites;
