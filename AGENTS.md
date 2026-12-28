# Thanzi Gym Management App

Laravel + Inertia/React backend (`backend/`), Flutter mobile app (`mobile/`).

## Commands

- Backend tests: `cd backend && php artisan test`
- Frontend build: `cd backend && npm run build`
- Flutter analyze: `cd mobile && flutter analyze`
- Migrations: `cd backend && php artisan migrate`
- Scheduler (auto-billing, overdue marking, motivational messages): `php artisan schedule:work` or cron `* * * * * php artisan schedule:run`

## External dependencies (FR-M6-10)

**WhatsApp delivery** uses the Meta WhatsApp Business Cloud API:

- `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_ACCESS_TOKEN` in `backend/.env` (see `config/services.php` → `whatsapp`).
- A Meta Business account, a WhatsApp Business phone number, and an approved message template are required before production sends.
- `WHATSAPP_API_VERSION` (default `v21.0`) and `WHATSAPP_DEFAULT_COUNTRY_CODE` (default `265`) are configurable.
- Messaging is subject to Meta's per-conversation pricing and tiered daily messaging limits; delivery status beyond "sent" (delivered/read) is only shown if the provider returns it.
- Members must have `whatsapp_opt_in` enabled or messages fail with an opt-out error. Failed/queued messages can be retried from **Messages**.

**Email** uses the standard Laravel mailer (`MAIL_*` env vars); receipts/invoices are also downloadable as PDF without any provider.

## Notes

- Database: MySQL (`thanzi_gym`); SQLite is only used by the test suite.
- Uploads live under `storage/app/public` (served via `/storage` after `php artisan storage:link`).
- Permissions are managed at **System → Roles & Permissions** (stored in `gym_profiles.settings`).
