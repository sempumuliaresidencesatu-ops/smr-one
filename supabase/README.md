# Supabase and live schema

The project is connected to an existing Supabase database. Its live schema is the source of truth; it is not the earlier proposed schema in the separate `smr-one/database/schema.sql` file. The live names include `profiles`, `kavlings`, `tagihans`, `pembayarans`, `pengeluarans`, `kategoris`, `tarif_iurans`, and `pembacaan_meters`.

## Security migration

`migrations/202612120001_live_schema_security.sql` grants the signed-in Data API role the required table access, enables RLS on operational tables, and scopes rows by `profiles.role` and `profiles.kavling_id`. It also keeps the Laravel `users` and framework tables out of the browser API. Do not apply the discarded schema from the other project to this database.

The migration can be re-run safely. Apply it with a database owner account. The browser must use only the Supabase publishable/anon key; never put the database password or service-role key in a `VITE_*` variable.

## First administrator

There are currently no rows in `public.profiles`, so no account can yet pass the app's role check. Create an email/password user in Supabase Authentication, then add its profile in SQL Editor (replace the email and name):

```sql
insert into public.profiles (id, full_name, role, is_active)
select id, 'Nama Administrator', 'super_admin', true
from auth.users
where email = 'admin@example.com'
on conflict (id) do update
set role = excluded.role, is_active = true;
```

Create other Auth users in the dashboard and add matching `profiles` rows with role `admin_keuangan` or `warga`. Set a resident's `kavling_id` to their own unit. The UI does not create Auth identities because that requires a trusted server credential.

## Verify

After applying the migration and creating the first profile, sign in through the frontend. The dashboard reads live table counts. A successful frontend build does not by itself verify remote database access.
