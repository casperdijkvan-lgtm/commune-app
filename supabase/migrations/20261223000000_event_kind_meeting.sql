-- commune-app: agendacategorie 'vergadering' (commune-vergaderingen)

alter table public.events drop constraint if exists events_kind_check;
alter table public.events add constraint events_kind_check
  check (kind in ('betty', 'logeren', 'vergadering', 'algemeen'));
