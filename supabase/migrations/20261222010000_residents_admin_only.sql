-- commune-app: alleen beheerders mogen bewoners toevoegen
-- Gasten (is_resident = false) blijven voor alle leden, net als het aanpassen van bestaande bewoners.

create or replace function public.guard_new_resident()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Alleen controleren als er een actieve bewoner bij komt
  if not new.is_resident or new.archived then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if old.is_resident and not old.archived and old.household_id = new.household_id then
      return new;
    end if;
  end if;
  -- Zonder ingelogde gebruiker komt de wijziging uit het Supabase-dashboard
  if auth.uid() is not null and not public.is_admin(new.household_id) then
    raise exception 'Alleen een beheerder kan bewoners toevoegen' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists on_person_guard_resident on public.persons;
create trigger on_person_guard_resident before insert or update on public.persons
  for each row execute function public.guard_new_resident();
