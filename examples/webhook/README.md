# Verified webhook receiver

This dependency-free Node.js example verifies signatures against raw request bytes, checks timestamp freshness, returns a retryable error on demand and records duplicate delivery IDs in memory.

Run `node --test examples/webhook/verify.test.mjs`.

Set RELAYBASE_SIGNING_SECRET using the secret shown once when configuring the endpoint. Supply it through the host secret manager or a local ignored environment file. Run `node --env-file=.env examples/webhook/server.mjs` locally, or `node examples/webhook/server.mjs` on a host that injects environment variables. Use a separate public HTTPS service with a valid certificate and route /webhook to this server. Never expose local HTTP directly as a Relaybase webhook destination.

Set FAIL_FIRST=true to return HTTP 503 for the first verified request of each delivery ID. Its retry should succeed. A replay has a distinct ID and may be processed again. Verify results using the Relaybase delivery logs. The receiver never logs signing secrets or raw event contents.

This sample is for smoke tests only. In-memory deduplication is lost on restart and capped at 10,000 entries with 24-hour expiry. A production consumer needs durable transactional idempotency and its own traffic limits.
