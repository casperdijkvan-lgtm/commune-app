-- commune-app: toegang via een lijst met e-mailadressen
-- Alleen adressen op de lijst kunnen een account aanmaken; ze worden automatisch lid.

alter table public.members add column if not exists email text;
update public.members m set email = lower(u.email) from auth.users u where u.id = m.user_id and m.email is null;

create table public.allowed_emails (
  email text primary key check (email = lower(btrim(email))),
  household_id uuid not null references public.households(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  person_id uuid references public.persons(id) on delete set null,
  added_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index allowed_emails_household_idx on public.allowed_emails(household_id);

alter table public.allowed_emails enable row level security;
create policy allowed_select on public.allowed_emails for select to authenticated using (public.is_member(household_id));
create policy allowed_insert on public.allowed_emails for insert to authenticated with check (public.is_admin(household_id));
create policy allowed_update on public.allowed_emails for update to authenticated using (public.is_admin(household_id)) with check (public.is_admin(household_id));
create policy allowed_delete on public.allowed_emails for delete to authenticated using (public.is_admin(household_id));
grant select, insert, update, delete on public.allowed_emails to authenticated;

-- Poortwachter bij het aanmaken van een account
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a public.allowed_emails%rowtype;
begin
  select * into a from public.allowed_emails where email = lower(new.email);
  if not found then
    -- Allereerste gebruiker mag zonder lijst binnen om een huishouden te maken
    if exists (select 1 from public.households) then
      raise exception 'Dit e-mailadres heeft geen toegang' using errcode = 'P0001';
    end if;
    return new;
  end if;
  insert into public.members(household_id, user_id, role, email)
  values (a.household_id, new.id, a.role, lower(new.email))
  on conflict (household_id, user_id) do nothing;
  if a.person_id is not null then
    update public.persons set user_id = new.id where id = a.person_id and user_id is null;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Koppeling e-mail ↔ bewoner bijwerken als die later wordt gewijzigd
create or replace function public.sync_allowed_person()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uid uuid;
begin
  select user_id into uid from public.members where household_id = new.household_id and email = new.email;
  if uid is null then return new; end if;
  update public.members set role = new.role where household_id = new.household_id and user_id = uid;
  if new.person_id is distinct from old.person_id then
    update public.persons set user_id = null where household_id = new.household_id and user_id = uid;
    if new.person_id is not null then
      update public.persons set user_id = uid where id = new.person_id;
    end if;
  end if;
  return new;
end $$;

create trigger on_allowed_email_updated after update on public.allowed_emails
  for each row execute function public.sync_allowed_person();

-- Toegang intrekken: van de lijst af én geen lid meer
create or replace function public.revoke_access(p_email text)
returns void language plpgsql security definer set search_path = public as $$
declare
  h uuid;
begin
  select household_id into h from public.allowed_emails where email = lower(btrim(p_email));
  if h is null or not public.is_admin(h) then
    raise exception 'Geen rechten';
  end if;
  if lower(btrim(p_email)) = (select lower(email) from auth.users where id = auth.uid()) then
    raise exception 'Je kunt jezelf niet verwijderen';
  end if;
  update public.persons set user_id = null
    where household_id = h and user_id in (select user_id from public.members where household_id = h and email = lower(btrim(p_email)));
  delete from public.members where household_id = h and email = lower(btrim(p_email));
  delete from public.allowed_emails where email = lower(btrim(p_email));
end $$;

revoke all on function public.revoke_access(text) from anon;
grant execute on function public.revoke_access(text) to authenticated;

-- Nieuw huishouden: maker komt zelf als beheerder op de lijst
create or replace function public.create_household(p_name text, p_residents text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare
  h uuid;
  i int := 0;
  n text;
  my_email text;
  colors text[] := array['#e76f51','#2a9d8f','#8e6cc0','#3b82f6','#d4a017','#e05780','#4c956c','#f08c2e','#5c677d','#0ea5b7'];
begin
  if auth.uid() is null then
    raise exception 'Niet ingelogd';
  end if;
  select lower(email) into my_email from auth.users where id = auth.uid();
  insert into public.households(name) values (coalesce(nullif(btrim(p_name), ''), 'Ons huis')) returning id into h;
  insert into public.members(household_id, user_id, role, email) values (h, auth.uid(), 'admin', my_email);
  if my_email is not null then
    insert into public.allowed_emails(email, household_id, role, added_by) values (my_email, h, 'admin', auth.uid())
    on conflict (email) do nothing;
  end if;
  foreach n in array coalesce(p_residents, array[]::text[]) loop
    if btrim(n) <> '' then
      insert into public.persons(household_id, name, color, sort)
      values (h, btrim(n), colors[(i % array_length(colors, 1)) + 1], i);
      i := i + 1;
    end if;
  end loop;
  return h;
end $$;

-- Bestaande leden die al een account hebben ook op de lijst zetten
insert into public.allowed_emails(email, household_id, role)
select m.email, m.household_id, m.role from public.members m where m.email is not null
on conflict (email) do nothing;
