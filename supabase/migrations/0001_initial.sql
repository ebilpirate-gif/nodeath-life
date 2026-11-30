-- nodeath.life initial schema
-- The author's plan (programme tables) is read-only once published.
-- Everything a person does (enrolments, sessions, sets, twinges, body data) belongs to them alone.
-- Loads are stored as entered AND in kg at full precision (1 lb = 0.45359237 kg).

create extension if not exists "pgcrypto";

-- ───────── People ─────────
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  handle text unique not null check (handle ~ '^[a-z0-9-]{2,30}$'
    and handle not in ('login','api','mcp','admin','invite','app','static')),
  report_unit text not null default 'kg' check (report_unit in ('kg','lb')),
  effort_style text not null default 'words' check (effort_style in ('words','rpe')),
  show_details boolean not null default false,
  body_tracking jsonb not null default '{"weight":false,"skinfolds":false,"tape":false,"ratios":false,"hide_scale":false}',
  claude_access jsonb not null default '{"training":false,"body":false,"write":false}',
  sex text check (sex in ('male','female')),
  birth_year int,
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);

create table invites (
  code text primary key default encode(gen_random_bytes(9), 'base64'),
  email text not null,
  invited_by uuid not null references profiles,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- ───────── Exercise library ─────────
create table exercise_families (
  id uuid primary key default gen_random_uuid(),
  name text unique not null            -- "Leg press", "Lateral raise"
);

create table exercises (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,           -- "Flat Machine Chest Press"
  family_id uuid references exercise_families,
  unilateral boolean not null default false,
  range_of_motion text,                -- "bottom-half", "super-rom" or null
  demo_url text
);

-- ───────── Programmes (the author's plan) ─────────
create table programmes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  author text,
  version int not null default 1,
  owner_id uuid not null references profiles,
  visibility text not null default 'private' check (visibility in ('private','shared','starter')),
  own_work boolean not null default false,   -- only own work may be shared
  progression_rule text not null default 'double_progression_rpe',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  check (visibility = 'private' or own_work or visibility = 'starter')
);

create table programme_blocks (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references programmes on delete cascade,
  position int not null,
  name text
);

create table programme_weeks (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references programme_blocks on delete cascade,
  number int not null,
  kind text not null default 'normal' check (kind in ('normal','intro','deload')),
  note text
);

create table programme_days (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references programme_weeks on delete cascade,
  position int not null,
  name text not null,
  rest_days_after int not null default 0
);

create table programme_slots (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references programme_days on delete cascade,
  position int not null,
  superset_group text,                 -- "A" for A1/A2
  exercise_id uuid references exercises,
  weak_point_choice boolean not null default false,
  warmup_sets text,                    -- "1-2"
  working_sets int not null,
  reps_low int, reps_high int,
  early_rpe text, last_rpe text,
  rest text,
  technique text,                      -- "Failure", "Lengthened partials", ...
  alternative_1 uuid references exercises,
  alternative_2 uuid references exercises,
  notes text
);

-- ───────── Gyms and machines ─────────
create table gym_chains (
  id uuid primary key default gen_random_uuid(),
  name text unique not null
);

create table machine_brands (
  id uuid primary key default gen_random_uuid(),
  name text unique not null
);

create table machine_models (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references machine_brands,
  name text not null,
  kind text not null check (kind in ('plate_loaded','stack','cable','dumbbell','barbell','bodyweight','cardio')),
  loading text not null default 'both_sides' check (loading in ('both_sides','one_horn','each_arm','stack','none')),
  start_kg numeric,                    -- starting (unloaded) resistance
  start_source text check (start_source in ('manufacturer','measured','unknown')) default 'unknown',
  photo_url text,
  unique (brand_id, name)
);

create table chain_kit (                -- a chain's standard machines
  chain_id uuid references gym_chains on delete cascade,
  model_id uuid references machine_models,
  primary key (chain_id, model_id)
);

create table gyms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles,
  name text not null,
  city text,
  template text not null default 'full' check (template in ('hotel','home','full','chain')),
  chain_id uuid references gym_chains,
  default_unit text not null default 'kg' check (default_unit in ('kg','lb')),
  shared_with uuid[] not null default '{}'
);

create table gym_machines (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms on delete cascade,
  model_id uuid references machine_models,     -- null = not yet identified
  label text not null,                          -- "Hack lift by the window", "Unnamed leg press"
  unit text not null default 'kg' check (unit in ('kg','lb')),
  start_override numeric,                       -- measured here, in this machine's unit
  plates jsonb,                                 -- [{"w":20,"u":"kg"},{"w":45,"u":"lb"}]
  stack_step numeric,                           -- pin step, in unit
  stack_numbered boolean not null default false,-- pins marked 1..20, not weight
  max_weight numeric,                           -- e.g. dumbbells to 26
  confirmed boolean not null default false,
  notes text,
  photo_url text
);

-- ───────── What a person does ─────────
create table user_exercise_settings (
  user_id uuid references profiles on delete cascade,
  exercise_id uuid references exercises,
  standing_swap uuid references exercises,
  primary key (user_id, exercise_id)
);

create table enrolments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  programme_id uuid not null references programmes,
  started_on date not null,
  current_day_id uuid references programme_days,
  status text not null default 'active' check (status in ('active','paused','finished')),
  weak_point text,
  swaps jsonb not null default '{}'               -- {slot_or_exercise_id: exercise_id}
);
create unique index one_active_enrolment on enrolments (user_id) where status = 'active';

create table sessions (
  id uuid primary key,                            -- created on the phone, offline
  user_id uuid not null references profiles on delete cascade,
  enrolment_id uuid references enrolments,
  day_id uuid references programme_days,
  gym_id uuid references gyms,
  started_at timestamptz not null,
  finished_at timestamptz,
  local_date date not null,                       -- the date where the person was
  status text not null default 'open' check (status in ('open','done','skipped'))
);

create table set_logs (
  id uuid primary key,                            -- created on the phone, offline
  session_id uuid not null references sessions on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  slot_id uuid references programme_slots,
  exercise_id uuid not null references exercises,
  gym_machine_id uuid references gym_machines,
  set_number int not null,
  kind text not null default 'working' check (kind in ('warmup','working')),
  side text not null default 'both' check (side in ('both','left','right')),
  entered jsonb not null,          -- exactly as typed: {"unit":"lb","per_side":[45,45]} or {"unit":"kg","total":80} or {"pin":7}
  start_kg numeric,                -- starting resistance used at the time
  load_kg numeric,                 -- full-precision total in kg (null for numbered stacks)
  reps int not null,
  partial_reps int,
  drop_sets jsonb,                 -- [{"load_kg":60,"reps":8}]
  hold_seconds int,
  reps_left text check (reps_left in ('3+','1-2','0')),
  rpe numeric,
  logged_at timestamptz not null default now()
);

create table twinges (
  id uuid primary key,
  user_id uuid not null references profiles on delete cascade,
  set_log_id uuid references set_logs on delete set null,
  exercise_id uuid not null references exercises,
  joint text not null check (joint in ('shoulder','elbow','wrist','back','hip','knee','other')),
  side text not null check (side in ('left','right','both')),
  logged_at timestamptz not null default now()
);

create table body_entries (
  id uuid primary key,
  user_id uuid not null references profiles on delete cascade,
  measured_on date not null,
  weight_kg numeric,
  skinfolds_mm jsonb,              -- {"chest":10,"abdomen":12,"thigh":10}
  tape_cm jsonb,                   -- {"waist":78.7,"arm_r":33}
  created_at timestamptz not null default now()
);

-- ───────── Row-level security ─────────
alter table profiles enable row level security;
alter table invites enable row level security;
alter table programmes enable row level security;
alter table programme_blocks enable row level security;
alter table programme_weeks enable row level security;
alter table programme_days enable row level security;
alter table programme_slots enable row level security;
alter table gyms enable row level security;
alter table gym_machines enable row level security;
alter table user_exercise_settings enable row level security;
alter table enrolments enable row level security;
alter table sessions enable row level security;
alter table set_logs enable row level security;
alter table twinges enable row level security;
alter table body_entries enable row level security;

create policy "own profile" on profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "owner invites" on invites for all
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.is_owner));

create policy "see own, shared and starter programmes" on programmes for select
  using (owner_id = auth.uid() or visibility in ('shared','starter'));
create policy "write own programmes" on programmes for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- programme children follow their programme
create function can_see_programme(pid uuid) returns boolean language sql stable as $$
  select exists (select 1 from programmes p where p.id = pid
    and (p.owner_id = auth.uid() or p.visibility in ('shared','starter')))
$$;
create function owns_programme(pid uuid) returns boolean language sql stable as $$
  select exists (select 1 from programmes p where p.id = pid and p.owner_id = auth.uid())
$$;
create policy "blocks read" on programme_blocks for select using (can_see_programme(programme_id));
create policy "blocks write" on programme_blocks for all using (owns_programme(programme_id));
create policy "weeks read" on programme_weeks for select
  using (can_see_programme((select programme_id from programme_blocks b where b.id = block_id)));
create policy "weeks write" on programme_weeks for all
  using (owns_programme((select programme_id from programme_blocks b where b.id = block_id)));
create policy "days read" on programme_days for select
  using (can_see_programme((select b.programme_id from programme_weeks w join programme_blocks b on b.id = w.block_id where w.id = week_id)));
create policy "days write" on programme_days for all
  using (owns_programme((select b.programme_id from programme_weeks w join programme_blocks b on b.id = w.block_id where w.id = week_id)));
create policy "slots read" on programme_slots for select
  using (can_see_programme((select b.programme_id from programme_days d join programme_weeks w on w.id = d.week_id join programme_blocks b on b.id = w.block_id where d.id = day_id)));
create policy "slots write" on programme_slots for all
  using (owns_programme((select b.programme_id from programme_days d join programme_weeks w on w.id = d.week_id join programme_blocks b on b.id = w.block_id where d.id = day_id)));

create policy "gyms: owner or shared" on gyms for select using (owner_id = auth.uid() or auth.uid() = any(shared_with));
create policy "gyms: owner writes" on gyms for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "gym machines read" on gym_machines for select
  using (exists (select 1 from gyms g where g.id = gym_id and (g.owner_id = auth.uid() or auth.uid() = any(g.shared_with))));
create policy "gym machines write" on gym_machines for all
  using (exists (select 1 from gyms g where g.id = gym_id and (g.owner_id = auth.uid() or auth.uid() = any(g.shared_with))));

create policy "own settings" on user_exercise_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own enrolments" on enrolments for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own sessions" on sessions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own sets" on set_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own twinges" on twinges for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own body data" on body_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Shared, factual catalogues: everyone signed in can read and add; nobody deletes.
alter table exercise_families enable row level security;
alter table exercises enable row level security;
alter table gym_chains enable row level security;
alter table machine_brands enable row level security;
alter table machine_models enable row level security;
alter table chain_kit enable row level security;
create policy "read" on exercise_families for select using (auth.uid() is not null);
create policy "add" on exercise_families for insert with check (auth.uid() is not null);
create policy "read" on exercises for select using (auth.uid() is not null);
create policy "add" on exercises for insert with check (auth.uid() is not null);
create policy "read" on gym_chains for select using (auth.uid() is not null);
create policy "add" on gym_chains for insert with check (auth.uid() is not null);
create policy "read" on machine_brands for select using (auth.uid() is not null);
create policy "add" on machine_brands for insert with check (auth.uid() is not null);
create policy "read" on machine_models for select using (auth.uid() is not null);
create policy "add" on machine_models for insert with check (auth.uid() is not null);
create policy "update measured start" on machine_models for update using (auth.uid() is not null);
create policy "read" on chain_kit for select using (auth.uid() is not null);
create policy "add" on chain_kit for insert with check (auth.uid() is not null);
