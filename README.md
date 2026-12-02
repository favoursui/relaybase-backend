# Relaybase Backend

Reliable event ingestion and webhook delivery infrastructure for Gno.land.

## Local development

Requires Node.js 22, npm and Docker.

1. Copy `.env.example` to `.env`.
2. Run `docker compose up -d`.
3. Run `npm install`.
4. Run `npm run start:dev`.

The API listens at http://localhost:3001/api/v1/health.

Run `npm run build` and `npm test` before opening a pull request.

## Architecture

NestJS hosts the API. PostgreSQL will hold private application state and indexed events. Redis will support delivery queues. The Gno realm will be authoritative for public monitor configuration and ownership. Webhook secrets and endpoint URLs stay off chain.

The initial foundation exposes a liveness endpoint only. Database persistence, wallet authentication, event ingestion and delivery workers are subsequent milestones. Do not expose this development service as a production webhook API.

Related repositories: [Frontend](https://github.com/favoursui/relaybase) and [Contracts](https://github.com/favoursui/relaybase-contracts).
