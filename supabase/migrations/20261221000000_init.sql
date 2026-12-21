-- commune-app: volledige databasestructuur
-- Plak dit in Supabase → SQL Editor → New query → Run (of gebruik `supabase db push`).

create extension if not exists pgcrypto with schema extensions;

-- ─── Tabellen ────────────────────────────────────────────────────────────────

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index members_user_idx on public.members(user_id);

-- Personen: bewoners (vaste mee-eters) en gasten (onthouden namen). Een persoon hoeft geen account te hebben.
create table public.persons (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  color text not null default '#78716c',
  is_resident boolean not null default true,
  user_id uuid references auth.users(id) on delete set null,
  -- standaard mee-eetstatus per weekdag, maandag t/m zondag
  pattern text[] not null default array['ja','ja','ja','ja','ja','ja','ja'],
  sort int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index persons_household_idx on public.persons(household_id);

-- Afwijkingen van het weekpatroon (bewoners) en aanmeldingen (gasten)
create table public.meal_entries (
  household_id uuid not null references public.households(id) on delete cascade,
  date date not null,
  person_id uuid not null references public.persons(id) on delete cascade,
  status text not null check (status in ('ja', 'nee', 'misschien', 'later')),
  updated_at timestamptz not null default now(),
  primary key (date, person_id)
);
create index meal_entries_household_date_idx on public.meal_entries(household_id, date);

-- Eén foto van het fysieke planbord per week
create table public.week_photos (
  household_id uuid not null references public.households(id) on delete cascade,
  week_start date not null,
  path text not null,
  uploaded_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (household_id, week_start)
);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  text text not null,
  done boolean not null default false,
  done_at timestamptz,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index shopping_household_idx on public.shopping_items(household_id);

create table public.chores (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  text text not null,
  done boolean not null default false,
  done_at timestamptz,
  position double precision not null default 0,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index chores_household_idx on public.chores(household_id);

-- Gedeelde agenda: Betty (deelauto), logeren, algemeen
create table public.events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  kind text not null check (kind in ('betty', 'logeren', 'algemeen')),
  title text,
  all_day boolean not null default false,
  start_date date,          -- hele-dag: eerste dag (logeren: aankomst)
  end_date date,            -- hele-dag: laatste dag, inclusief (logeren: vertrek)
  starts_at timestamptz,    -- met tijd
  ends_at timestamptz,
  person_id uuid references public.persons(id) on delete set null, -- Betty: bestuurder · logeren: bij wie
  guest_name text,          -- logeren: naam logé
  note text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint events_time_check check (
    (all_day and start_date is not null and end_date is not null and end_date >= start_date)
    or (not all_day and starts_at is not null and ends_at is not null and ends_at > starts_at)
  )
);
create index events_household_idx on public.events(household_id);

create table public.invites (
  code text primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days'
);

-- Geheime agenda-abonnementslinks (één per gebruiker, intrekbaar)
create table public.calendar_tokens (
  token text primary key default encode(extensions.gen_random_bytes(24), 'hex'),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ─── Hulpfuncties ────────────────────────────────────────────────────────────

create or replace function public.is_member(h uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where household_id = h and user_id = auth.uid());
$$;

create or replace function public.is_admin(h uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where household_id = h and user_id = auth.uid() and role = 'admin');
$$;

-- Nieuw huishouden met bewoners; maker wordt beheerder
create or replace function public.create_household(p_name text, p_residents text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare
  h uuid;
  i int := 0;
  n text;
  colors text[] := array['#e76f51','#2a9d8f','#8e6cc0','#3b82f6','#d4a017','#e05780','#4c956c','#f08c2e','#5c677d','#0ea5b7'];
begin
  if auth.uid() is null then
    raise exception 'Niet ingelogd';
  end if;
  insert into public.households(name) values (coalesce(nullif(btrim(p_name), ''), 'Ons huis')) returning id into h;
  insert into public.members(household_id, user_id, role) values (h, auth.uid(), 'admin');
  foreach n in array coalesce(p_residents, array[]::text[]) loop
    if btrim(n) <> '' then
      insert into public.persons(household_id, name, color, sort)
      values (h, btrim(n), colors[(i % array_length(colors, 1)) + 1], i);
      i := i + 1;
    end if;
  end loop;
  return h;
end $$;

-- Lid worden met een uitnodigingscode
create or replace function public.join_household(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  h uuid;
begin
  if auth.uid() is null then
    raise exception 'Niet ingelogd';
  end if;
  select household_id into h from public.invites
  where code = upper(btrim(p_code)) and expires_at > now();
  if h is null then
    raise exception 'Ongeldige of verlopen uitnodigingscode';
  end if;
  insert into public.members(household_id, user_id) values (h, auth.uid())
  on conflict do nothing;
  return h;
end $$;

revoke all on function public.create_household(text, text[]) from anon;
revoke all on function public.join_household(text) from anon;
grant execute on function public.create_household(text, text[]) to authenticated;
grant execute on function public.join_household(text) to authenticated;

-- ─── Row Level Security ──────────────────────────────────────────────────────

alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.persons enable row level security;
alter table public.meal_entries enable row level security;
alter table public.week_photos enable row level security;
alter table public.shopping_items enable row level security;
alter table public.chores enable row level security;
alter table public.events enable row level security;
alter table public.invites enable row level security;
alter table public.calendar_tokens enable row level security;

create policy households_select on public.households for select to authenticated using (public.is_member(id));
create policy households_update on public.households for update to authenticated using (public.is_admin(id)) with check (public.is_admin(id));

create policy members_select on public.members for select to authenticated using (public.is_member(household_id));
create policy members_update on public.members for update to authenticated using (public.is_admin(household_id)) with check (public.is_admin(household_id));
create policy members_delete on public.members for delete to authenticated using (public.is_admin(household_id) or user_id = auth.uid());

-- Gewone gedeelde data: elk lid mag alles lezen en wijzigen
create policy persons_all on public.persons for all to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy meal_entries_all on public.meal_entries for all to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy week_photos_all on public.week_photos for all to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy shopping_all on public.shopping_items for all to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy chores_all on public.chores for all to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy events_all on public.events for all to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));

-- Uitnodigingen: alleen beheerders
create policy invites_select on public.invites for select to authenticated using (public.is_admin(household_id));
create policy invites_insert on public.invites for insert to authenticated with check (public.is_admin(household_id));
create policy invites_delete on public.invites for delete to authenticated using (public.is_admin(household_id));

-- Agendalinks: alleen je eigen
create policy calendar_tokens_select on public.calendar_tokens for select to authenticated using (user_id = auth.uid());
create policy calendar_tokens_insert on public.calendar_tokens for insert to authenticated with check (user_id = auth.uid() and public.is_member(household_id));
create policy calendar_tokens_delete on public.calendar_tokens for delete to authenticated using (user_id = auth.uid());

-- ─── Live-updates ────────────────────────────────────────────────────────────

alter publication supabase_realtime add table
  public.persons, public.meal_entries, public.week_photos,
  public.shopping_items, public.chores, public.events;

-- ─── Opslag voor planbordfoto's ──────────────────────────────────────────────
-- Pad: <household_id>/<week_start>-<timestamp>.jpg

insert into storage.buckets (id, name, public)
values ('planbord', 'planbord', false)
on conflict (id) do nothing;

create policy planbord_select on storage.objects for select to authenticated
  using (bucket_id = 'planbord' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy planbord_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'planbord' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy planbord_update on storage.objects for update to authenticated
  using (bucket_id = 'planbord' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy planbord_delete on storage.objects for delete to authenticated
  using (bucket_id = 'planbord' and public.is_member(((storage.foldername(name))[1])::uuid));

-- ─── API-toegang (RLS hierboven bepaalt wat iemand echt mag) ───────────────────

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
