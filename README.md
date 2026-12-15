# The DEV Gift Exchange

**Gift a post. Unwrap a new perspective.**

The DEV Gift Exchange is an independent, festive knowledge exchange for the DEV community. Each participant submits one public DEV article they wrote. After registration closes, the organizer generates a randomized circular exchange. On reveal day, each participant visits a public page to unwrap another developer’s article.

The app uses Next.js App Router, strict TypeScript, Tailwind CSS, Supabase PostgreSQL, Forem’s public API, Lucide, Next.js ImageResponse, Canvas Confetti, Zod, Vitest and Playwright. The app targets Vercel for deployment. The exchange requires no participant accounts, email addresses or payments.

## Local development

Use Node.js 22.14 or newer and pnpm 10. To use local Supabase, install the Supabase CLI and start Docker. A disposable hosted Supabase project also works.

```sh
pnpm install --frozen-lockfile
cp .env.example .env.local
supabase start
supabase db reset
```

`supabase db reset` recreates the **local** database and runs both the migration and seed. For a hosted database, apply the migration using the workflow below. Copy the local PostgreSQL connection string from `supabase status` into `DATABASE_URL`, generate a separate local `RATE_LIMIT_SECRET` with `openssl rand -hex 32`, then run `pnpm dev` and open http://localhost:3000.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public origin, such as `https://exchange.example.com`. Used in metadata, calendars and shared links. Local default is `http://localhost:3000`. |
| `ACTIVE_EVENT_SLUG` | Event served by the clean public routes. Defaults to `2026`. |
| `DATABASE_URL` | Server-only PostgreSQL URI. Use the Supabase transaction pooler for Vercel. |
| `RATE_LIMIT_SECRET` | Server-only random key of at least 32 characters. Used for the database-backed rate limit. |

The public page displays a temporary unavailable state until a database and active event are configured. The 2026 seed uses the time it is applied as the opening time and sets closing to **December 21 at 23:59 UTC** and reveal to **December 23 at 18:00 UTC**. A seed first applied after closing installs the closed edition. A local development schedule can be changed independently of a hosted instance.

## Supabase and Vercel deployment

1. Create a Supabase project and use its SQL Editor to apply [the migration](supabase/migrations/202612080001_exchange.sql), or run `supabase link --project-ref YOUR_PROJECT_REF` followed by `supabase db push`. The migration creates the private `exchange` schema and enables Row Level Security without public policies. Keep this schema out of the Data API’s exposed schemas.
2. Import the repository into Vercel as a Next.js project, select Node.js 22 or 24, and use the pnpm lockfile. Configure the four environment variables for the correct environment before building. Use a separate database and event for preview deployments. Leave preview writes unavailable if a separate database is absent.
3. In the Supabase Connect dialog, copy the transaction pooler URI from port 6543 and URL-encode special characters in the database password. Enable Supabase SSL enforcement. For a shared pooler hostname ending in `.pooler.supabase.com`, the app defaults to `sslmode=verify-full` with the bundled Supabase CA. The app connects directly to PostgreSQL without a Supabase HTTP API key. Keep the database connection URI and rate-limit key out of any public variables, logs and screenshots. [Supabase PostgreSQL connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)
4. Verify the preview with a temporary edition and a test database. Apply [the 2026 seed](supabase/seed.sql) to production at launch, or schedule the event in SQL ahead of time. Verify the deployed public URL, statistics, reveal links, public Open Graph image and calendar.
5. Use a production origin under your control and set it consistently in Vercel. Enable exposure of Vercel system environment variables so the application can identify Vercel and use its trusted client address header for rate limiting. Local development uses a shared bucket. [Vercel request headers](https://vercel.com/docs/headers/request-headers)

### Set or update event timestamps

All times are stored in PostgreSQL `timestamptz`. Use explicit offsets in SQL and check that opening precedes closing and closing precedes reveal. Review the row in the Supabase SQL Editor before making changes.

```sql
select slug, edition, registration_opens_at at time zone 'UTC' as opens_utc,
       registration_closes_at at time zone 'UTC' as closes_utc,
       reveal_at at time zone 'UTC' as reveal_utc, matched_at
from exchange.events order by edition desc;
```

Update an unprocessed event as needed. This example sets the two 2026 milestones and preserves the configured opening time.

```sql
update exchange.events
set registration_closes_at = '2026-12-21T23:59:00Z',
    reveal_at = '2026-12-23T18:00:00Z'
where slug = '2026' and matched_at is null;
```

Commit any schedule adjustments before matching begins. Preserve the reveal time and assignments after matching. To run a future edition, insert an event with its own slug, dates and edition, update `ACTIVE_EVENT_SLUG` and redeploy when it should become active. All participant queries are scoped to the active event. Clean reveal URLs follow the active edition. An edition-specific archive deployment can preserve access to an older event using its own origin and active slug.

## Generate matches

After registration closes, load the intended database URI into the shell or a local environment file. Keep a separate administrative shell for production and verify the connected project and edition first.

```sh
npm run match:generate -- --event=2026 --dry-run
npm run match:generate -- --event=2026
```

The dry run checks the registration deadline and every submitted article by its DEV article ID. A missing, unpublished or identity-mismatched article is reported separately from a temporary DEV API failure such as rate limiting. Resolve the reported entries or retry after DEV recovers. If fewer than two participants are eligible, the command reports the count and leaves matching incomplete.

The command uses a cryptographically shuffled single circle with one recipient per article. It verifies the participant list again under the event row lock and commits assignments and the matching timestamp together. Repeated or concurrent commands cannot regenerate a committed exchange. The script reports totals and problematic public article URLs without printing assignments. The database clock automatically opens gifts when both the reveal time and matching completion are satisfied.

Check completion using aggregates only.

```sql
select e.slug, e.matched_at, count(p.id) as participants,
       count(p.matched_participant_id) as assigned,
       count(distinct p.matched_participant_id) as distinct_gifts
from exchange.events e
left join exchange.participants p on p.event_id = e.id
where e.slug = '2026'
group by e.id;
```

## Link recovery and moderation

The landing page lookup accepts a DEV username or the original reveal slug. The slug is fixed at registration. If an author renames their DEV account, lookup can resolve the new username by numeric DEV user ID, and the original URL still works. In the rare case of an already-used slug, the newer entry’s confirmed link gets a unique suffix. A lookup of the original slug continues to return the original participant. The confirmation page is also public. Both personal routes send `noindex` directives and are excluded from the sitemap.

The exchange validates that an article is publicly readable and records Forem’s numeric article and author IDs. Registration relies on the visitor’s authorship attestation. Without authentication, the app cannot verify that the visitor controls that DEV account. The stored article URL is Forem’s public DEV URL, even for an article that declares an external canonical URL. [Forem API reference](https://developers.forem.com/api/v1)

Handle reported submissions through the organizer’s existing community contact channel. Verify the request and refer to public DEV profile and article information. Before matching, inspect the exact event and numeric IDs, then remove a bad submission in an explicit transaction. The organizer and matching script should use the same event row lock. Replace the example numeric ID only after verifying it.

```sql
begin;
select id from exchange.events where slug = '2026' and matched_at is null for update;
delete from exchange.participants p using exchange.events e
where p.event_id = e.id and e.slug = '2026' and e.matched_at is null and p.dev_article_id = 123456
returning p.dev_username, p.dev_article_id;
-- Check the returned entry, then issue COMMIT or ROLLBACK.
```

During registration, the author can submit an eligible article after removal. After closing, removing an invalid article also removes that participant from the pending exchange. If an article returns to public availability before matching, rerun preflight. After matching, avoid deleting individual rows or changing assignments because other participants rely on them. Escalate post-match moderation to the event organizer and assess whole-edition removal if required. If a matched article is removed or made private, the reveal page offers another public post by the same DEV author when available and links to the author's profile. A temporary DEV API failure keeps the stored gift available.

## Privacy and retention

The app stores public DEV article and author metadata, the reveal slug, the assignment and participation timestamps. It stores no participant email, password, raw IP address or device fingerprint. Rate-limit keys use a ten-minute HMAC window. Expired rows are pruned during traffic. Vercel and Supabase have their own infrastructure log controls.

After the event, export the aggregate participant and assignment counts with the completion query above. As an initial retention policy, review participant records 90 days after reveal. Decide whether to retain access to personal links for the edition before removing records. An administrator can delete the event row in an explicit transaction to cascade participant data, and purge stale rate-limit rows separately. Record the deletion date and review the configured Supabase backup retention. No automatic event deletion runs.

```sql
-- Verify the edition and export aggregates first.
begin;
delete from exchange.events where slug = '2026' returning slug, edition;
-- Verify the returned edition, then issue COMMIT or ROLLBACK.

delete from exchange.rate_limits
where bucket_start < clock_timestamp() - interval '1 hour';
```

## Verification

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Integration and browser tests require PostgreSQL `initdb` and `pg_ctl` on PATH (PostgreSQL 17 is the Supabase project version) and permission to open loopback ports. The tests create and drop their own disposable databases and mock DEV responses. Browser tests start the production build on port 3197 and use a separate local fixture process on port 3198 to control the event timeline. Set `PLAYWRIGHT_CHANNEL=chrome` to use a system Chrome installation. For reproducible social metadata in a browser test build, set `NEXT_PUBLIC_APP_URL=http://127.0.0.1:3197` before building.

## Organizer checklist

### Before launch

- Create the Supabase production and preview projects. Apply migrations and set each environment’s public URL and database URI.
- Set the 2026 opening, closing and reveal times. Verify the UTC values and the visitor’s local display.
- On preview, register articles, generate a match in an isolated event, test both social-card templates and the calendar, and check mobile, desktop, light and dark layouts.
- Keep test participants in the preview database. Apply the production seed at launch or set an explicit launch timestamp.

### During registration

- Monitor the public participant count, validation failures and service availability.
- Handle moderation requests and verify that the intended edition is active.

### After registration closes

- Confirm that both the landing page and registration API close automatically.
- Run the dry run, resolve unavailable articles and rerun preflight.
- Generate matches. Verify that assigned and distinct gift counts equal the participant count, and check that sample gifts and reveal share cards remain unavailable.

### On reveal day

- Verify that personal pages become ready automatically, unwrapping shows the gifted article, and reveal cards are downloadable.
- Verify that registrations stay closed. No reveal job or manual switch is required.

### After the event

- Export and retain aggregate counts as needed.
- Review lingering data and public links under the retention policy. Explicitly approve any deletion in the database.
