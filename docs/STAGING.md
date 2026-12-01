# Staging runtime

ITMART is intended to run as a persistent Node.js application with PostgreSQL.
No serverless-specific runtime is required.

## Required environment

Copy .env.example and set production-safe values for:

- DATABASE_URL_ERSTE — PostgreSQL connection string for internal database
- DATABASE_URL_ZWEITE — PostgreSQL connection string for external database
- APP_INTERNAL_HOST and APP_EXTERNAL_HOST — hostnames for internal and external sales domains
- APP_INTERNAL_URL and APP_EXTERNAL_URL — base URLs for internal and external sales domains
- AUTH_SECRET — long random secret
- AUTH_URL — public staging URL
- AUTH_TRUST_HOST=true
- EMAIL_FROM and, when e-mail delivery is needed, RESEND_API_KEY

Optional background jobs are enabled only with ENABLE_CRON=true. Run them as a
separate persistent process with pnpm jobs; do not run multiple scheduler
instances against the same database.

## Deploy sequence

1. Install dependencies with pnpm install --frozen-lockfile.
2. Set the staging environment variables.
3. Apply database migrations with pnpm db:migrate erste and pnpm db:migrate zweite.
4. Build the application with pnpm build.
5. Start the persistent web process with pnpm start.
6. Check liveness at GET /api/health.

The web process requires no database access merely for the health response.
The application itself requires PostgreSQL for authenticated business requests.

## CI

CI keeps the production build command. Its syntactically valid DATABASE_URL_ERSTE
and DATABASE_URL_ZWEITE are only configuration for build-time module loading; builds
must not be pointed at a production or staging database.
