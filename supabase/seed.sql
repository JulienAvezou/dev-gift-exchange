-- Apply when the event launches. Past editions remain closed when installed later.
insert into exchange.events (slug, edition, registration_opens_at, registration_closes_at, reveal_at)
values (
  '2026', 2026, least(clock_timestamp(), '2026-12-21 23:58:59+00'::timestamptz),
  '2026-12-21 23:59:00+00', '2026-12-23 18:00:00+00'
)
on conflict (slug) do nothing;
