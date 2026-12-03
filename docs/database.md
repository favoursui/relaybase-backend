# Database design

The Gno registry is authoritative for project ownership and public monitor configuration. The backend stores a synchronized projection, not an independent ownership system. Never grant access from an unverified cached wallet address.

## Models

| Model | Responsibility |
| --- | --- |
| Project | Chain, registry path, on-chain identifier and current owner |
| Monitor | Target realm, event type, status and registry version |
| WebhookEndpoint | One private delivery destination per monitor |
| ChainEvent | Indexed successful transaction events |
| ChainCursor | Last fully processed block for a chain |
| Delivery | Durable work item with status, schedule and lease |
| DeliveryAttempt | Delivery attempt history without response bodies |

## Invariants

- Store on-chain identifiers as strings and heights as bigint. Serialize heights as decimal strings in JSON responses.
- Normalize transaction hashes consistently and use a deterministic event index within each successful transaction. The unique key prevents duplicate ingestion.
- Persist events, matching delivery records and cursor advancement in one database transaction. A cursor must never advance past an incompletely processed block.
- Match monitors only within the same chain. Use the registry version captured in the delivery for audit and revalidate current monitor status before sending.
- A unique endpoint and event pair prevents duplicate automatic delivery creation. Manual replay will require an explicit policy and idempotency key; the schema currently permits retry of the existing delivery only.
- PostgreSQL is the durable source of delivery state. Redis will be a scheduling mechanism, not the sole record of outstanding jobs.
- Endpoint URLs and signing secrets require authenticated encryption before storage. The ciphertext columns do not implement encryption by themselves. Endpoints start disabled. No endpoint mutation or sending is implemented yet.
- Delivery attempts record status codes, sanitized errors and timing. Do not persist secrets, raw headers or response bodies.

The first migration includes check constraints for versions, block heights and attempt counters. Keep these constraints in future migrations.
