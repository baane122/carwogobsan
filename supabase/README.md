# Carwo Gobsan database

These additive migrations use the `cg_` prefix and a private schema named
`cg_private`. Keep that schema outside the Data API's exposed schema list.
The only storefront write entry point is `public.cg_create_order(payload)`.
Never put a service key, access token, gateway secret or customer data in
the public settings table or in a migration.

## Deploy using the Supabase CLI

Authenticate the CLI from your local credential store. Confirm the linked
project before pushing. Deployment applies the SQL migrations in timestamp
order and never requires a database reset.

```sh
supabase link --project-ref doxqagslabdcakbpppre
supabase migration list --remote
supabase db push --remote --dry-run
supabase db push --remote
```

The catalog migration is already generated. To prepare an additive seed in
the future, use Node 22.18+ to run `node scripts/supabase-seed.mjs TIMESTAMP_name.sql`
with a fresh 14-digit UTC timestamp, then review its SQL. Existing IDs are
preserved so rerunning the import cannot overwrite prices, stock or edits.
The import uses the repository's product and delivery data. It does not
transfer historical users or orders from an external system.

## Grant access to the dashboard

Create or invite the intended user in Supabase Authentication. Confirm the
user's identity and copy the exact UUID from their verified account. Run
the following in the project's SQL editor after replacing the placeholder.

```sql
insert into public.cg_admins (user_id)
select id from auth.users
where id = '<verified-user-uuid>'::uuid
  and (email_confirmed_at is not null or phone_confirmed_at is not null)
on conflict do nothing;
```

Verify the intended UUID appears in `public.cg_admins`. To revoke access,
delete only that membership row and sign the user out of active sessions.
An account cannot add itself to the allowlist.

## Verify

Run `scripts/supabase-verify.sql` as one transaction in the SQL editor or
using a privileged PostgreSQL connection. It uses temporary fixtures and
ends with a rollback. Check the catalog, delivery zones and admin login
separately in the app. Newly entered mobile money references stay in review
until staff verify them with the provider. Only enable a receiving number
after the merchant verifies it. Configure Stripe server secrets and a
signed webhook before enabling card payments.

Run `supabase/verify-tracking.sql` and `supabase/verify-studio.sql` after their respective migrations. Each uses a rollback-only transaction. The studio migration extends the existing public settings allowlist without changing access policies or replacing existing values.

The product gallery migration adds an empty ordered list of additional photos to each product. Existing covers and access policies remain in place. Apply it before releasing the updated admin editor. Run `supabase/verify-gallery.sql` to check ordering, duplicate rejection, the nine-extra-photo limit and visibility in a rollback-only transaction.
