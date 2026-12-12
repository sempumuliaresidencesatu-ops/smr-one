-- Run once in Supabase SQL Editor after adding the three named Vault secrets
-- documented in README-whatsapp.md and deploying the Edge Function.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'smr-wa-billing-summary-monthly',
  '0 2 1 * *', -- 09.00 WIB (UTC+7), day 1 of every month; pg_cron uses GMT/UTC.
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'smr_project_url')
      || '/functions/v1/send-monthly-wa-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'smr_function_api_key'),
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'smr_wa_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  ) as request_id;
  $$
);
