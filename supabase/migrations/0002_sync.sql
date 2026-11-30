-- Sync layer: every record the phone stores is mirrored here, one row per record.
-- Offline-first: the phone is the source of truth while training; newest write wins.
-- The normalised tables in 0001 stay the long-term model for reports and the Claude connector.

create table user_records (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  store text not null check (store in ('programmes','enrolments','gyms','machines','sessions','sets','twinges','settings')),
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, store, id)
);
create index user_records_since on user_records (user_id, updated_at);

alter table user_records enable row level security;
create policy "own records" on user_records for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- The server stamps every write, so devices with wrong clocks can't hide changes from each other.
create function touch_user_record() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger user_records_touch before insert or update on user_records
  for each row execute function touch_user_record();
