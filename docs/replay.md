# Delivery replay

POST /api/v1/deliveries/:id/replay accepts a wallet bearer session and a UUID Idempotency-Key header. The response is 202 with the queued delivery id, source id, status and creation time. Reusing the same key for the same source returns the same job.

Only SUCCEEDED and FAILED deliveries with unchanged active monitor and endpoint configuration are eligible. The current registry must confirm ownership, monitor version and target before a new job is created. A replay creates a separate delivery ID and five-attempt budget, preserving the original delivery and attempt history. A new UUID requests a new intentional replay. Receivers may process it again, so operators should consider downstream side effects before replaying successful deliveries.

The normal worker independently verifies the configuration again before sending. Replay requests never bypass the public HTTPS policy or directly send arbitrary payloads. Replay is queued even while the delivery runner is disabled.
