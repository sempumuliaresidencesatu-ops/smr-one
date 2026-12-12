# WhatsApp monthly billing summary

## Message template

Create and wait for Meta approval of a **Utility** template named `smr_ringkasan_tagihan` in Indonesian (`id`). Keep this body and the eight variables in this order:

```text
Halo {{1}}, berikut ringkasan iuran kavling {{2}} periode {{3}}:
• Total tagihan bulan ini: Rp {{4}}
• Total yang harus dibayarkan (sisa seluruh tagihan belum lunas): Rp {{5}}
• Total pembayaran disetujui tahun ini: Rp {{6}}
• Total tagihan tahun ini: Rp {{7}}
• Total kelebihan/saldo tahun ini: Rp {{8}}

Terima kasih atas perhatian dan pembayarannya. Mohon maaf apabila pesan ini mengganggu.
```

Template variables are sent in this order: resident name, unit code, month, current-month billed amount, remaining amount due, approved payments this year, bills this year, and positive annual credit.

Annual credit is `max(approved payments this calendar year - bills issued this calendar year, 0)`. This does not include a prior-year opening balance because the live database has no opening-balance field.

## Apply and deploy

1. In Supabase SQL Editor, run `migrations/202612120002_whatsapp_reminders.sql`.
2. In Supabase Dashboard, add these Edge Function secrets: `WA_ACCESS_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_TEMPLATE_NAME=smr_ringkasan_tagihan`, `WA_TEMPLATE_LANGUAGE=id`, `WA_GRAPH_API_VERSION=v27.0`, and a random `CRON_SECRET` (at least 32 random bytes). Supabase injects `SUPABASE_URL` and the server-only `SUPABASE_SERVICE_ROLE_KEY` automatically; do not try to add secrets with the reserved `SUPABASE_` prefix. Never put credentials in frontend `.env` or commit them.
3. Deploy from the repository root with Supabase CLI:

   ```powershell
   supabase functions deploy send-monthly-wa-reminders --no-verify-jwt
   ```

   The function checks the private `x-cron-secret` header itself.
4. Enable `pg_cron`, `pg_net`, and Vault if the project has not enabled them. In Vault, create these secrets: `smr_project_url` with the Supabase project URL, `smr_function_api_key` with the project's publishable key, and `smr_wa_cron_secret` with the same value as the Edge Function's `CRON_SECRET`.
5. Run the SQL in `whatsapp-monthly-cron.sql`. It calls the Edge Function at **09.00 WIB on the first day of each month** (02.00 UTC). Check **Integrations → Cron** and **Edge Functions → Logs** after the first run.
6. In the app, open **Manajemen Pengguna**, edit each resident profile, enter the phone number with country code (for example `6281234567890`), and enable **Warga setuju menerima notifikasi WhatsApp** only after the resident consents.

The function sends one statement to the opted-in resident profile linked to each kavling with a bill for the current month. Kavlings without a bill for that period are skipped. It retries failed log entries and stores delivery/API results in `wa_reminder_logs`. It does not send to profiles without explicit opt-in. Meta may charge for business-initiated template messages according to the account's current pricing.

## Test safely

First use a Meta test recipient. You can send a one-profile test without writing a monthly send log by POSTing `{"test_profile_id":"PROFILE_UUID","test_phone":"6281234567890"}` with the `apikey` and `x-cron-secret` headers. In test mode the function targets only that profile and overrides the recipient number. Normal scheduled calls use an empty `{}` body and send only to opted-in residents. A successful API response means Meta accepted the message; delivery status can be checked in WhatsApp/Meta logs.
