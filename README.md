# Relaybase Backend

Reliable event ingestion and webhook delivery infrastructure for Gno.land.

## Local development

Requires Node.js 22, npm and Docker.

1. Copy `.env.example` to `.env`.
2. Run `docker compose up -d`.
3. Run `npm install`.
4. Run `npm run db:deploy` to apply the checked-in migrations.
5. Run `npm run start:dev`.

The API listens at http://localhost:3001/api/v1/health.

Run `npm run build` and `npm test` before opening a pull request. Tests require a migrated PostgreSQL database. Use a dedicated test database, not production. Export DATABASE_URL or provide it in .env for local tests.

Use `npm run db:migrate -- --name descriptive_name` to create a migration in development. Use `npm run db:deploy` for deployed environments. The `/api/v1/health/ready` endpoint checks PostgreSQL connectivity.

## Architecture

NestJS hosts the API. PostgreSQL holds private application state, indexed events and the durable delivery queue. Redis is optional for future scheduling. The Gno realm will be authoritative for public monitor configuration and ownership. Webhook secrets and endpoint URLs stay off chain.

The database schema and Prisma connection are in place. Wallet authentication uses chain-bound Adena signatures and revocable sessions. Authenticated project and monitor read APIs are available. An opt-in block indexer captures Gno events. Webhook encryption, event routing and a leased delivery queue are implemented as internal services. Registry projection, live verification, endpoint management and opt-in delivery scheduling are implemented. Actual activation requires the deployed realm and live integration tests. Do not expose this development service as a production webhook API.

See [database design](docs/database.md) for model responsibilities and invariants.

See [authentication](docs/authentication.md) for the wallet login API.

See [projects and monitors](docs/projects.md) for projection APIs.

See [blockchain indexing](docs/indexer.md) for configuration and limitations.

See [delivery pipeline](docs/deliveries.md) for retry behavior and activation requirements.

See [observability APIs](docs/observability.md) for dashboard event history, delivery logs and analytics.

See [registry protocol](docs/registry.md) and [webhook endpoints](docs/webhook-endpoints.md) for activation and configuration.

See [delivery replay](docs/replay.md) for idempotent manual redelivery.

See [API keys](docs/api-keys.md) for scoped machine access.

Set API_DOCS_ENABLED=true in local development to access Swagger at /docs and the OpenAPI document at /docs/openapi.json. Documentation is disabled in production.

See [Railway deployment](docs/deployment.md) for deployment settings and the live smoke test checklist.

Related repositories: [Frontend](https://github.com/favoursui/relaybase) and [Contracts](https://github.com/favoursui/relaybase-contracts).
