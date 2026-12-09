begin;

-- This schema is outside Supabase's default Data API exposure.
create schema exchange;
revoke all on schema exchange from public;

create table exchange.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  edition integer not null check (edition between 2000 and 9999),
  registration_opens_at timestamptz not null,
  registration_closes_at timestamptz not null,
  reveal_at timestamptz not null,
  matched_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  check (registration_opens_at < registration_closes_at and registration_closes_at < reveal_at),
  check (matched_at is null or matched_at >= registration_closes_at)
);

create table exchange.participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references exchange.events(id) on delete cascade,
  dev_user_id bigint not null check (dev_user_id > 0),
  dev_username text not null check (dev_username ~ '^[a-z0-9_][a-z0-9_-]{0,63}$'),
  dev_article_id bigint not null check (dev_article_id > 0),
  article_url text not null check (article_url like 'https://dev.to/%'),
  article_title text not null check (length(trim(article_title)) > 0),
  author_name text,
  author_avatar_url text,
  article_cover_url text,
  article_tags text[] not null default '{}',
  reading_time_minutes integer check (reading_time_minutes >= 0),
  reveal_slug text not null check (reveal_slug ~ '^[a-z0-9_][a-z0-9_-]{0,95}$'),
  matched_participant_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  unique (event_id, id),
  unique (event_id, dev_user_id),
  unique (event_id, dev_article_id),
  unique (event_id, reveal_slug),
  unique (event_id, matched_participant_id) deferrable initially deferred,
  foreign key (event_id, matched_participant_id)
    references exchange.participants(event_id, id) deferrable initially deferred,
  check (id <> matched_participant_id)
);

create table exchange.rate_limits (
  bucket_start timestamptz not null,
  client_key text not null,
  attempts integer not null check (attempts > 0),
  primary key (bucket_start, client_key)
);

alter table exchange.events enable row level security;
alter table exchange.participants enable row level security;
alter table exchange.rate_limits enable row level security;
revoke all on all tables in schema exchange from public;

create function exchange.enforce_registration_window() returns trigger
language plpgsql set search_path = pg_catalog as $$
declare
  event exchange.events%rowtype;
  received_at timestamptz;
begin
  -- Serialize the final insertion check with other inserts and the matching transaction.
  select * into event from exchange.events where id = new.event_id for update;
  received_at := clock_timestamp();
  if not found or event.matched_at is not null
    or received_at < event.registration_opens_at or received_at >= event.registration_closes_at then
    raise exception using errcode = 'GX001', message = 'Registration is unavailable';
  end if;
  if new.matched_participant_id is not null then
    raise exception using errcode = 'GX002', message = 'New participants cannot have assignments';
  end if;
  new.created_at := received_at;
  return new;
end
$$;

revoke execute on function exchange.enforce_registration_window() from public;

create trigger enforce_registration_window before insert on exchange.participants
  for each row execute function exchange.enforce_registration_window();

commit;
