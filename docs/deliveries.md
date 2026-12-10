# Delivery pipeline

The event router matches the exact chain, realm and event type against active projects, active monitors and enabled endpoints. The unique endpoint/event/replay key prevents duplicate automatic jobs; manual replays use a separate idempotency key and delivery ID. Jobs snapshot the owner, monitor version and endpoint revision. The migration cancels preexisting unfinished jobs because their original authorization snapshots cannot be established.

PostgreSQL is the durable queue for the MVP. It uses row locks with SKIP LOCKED, 60-second processing leases and monotonically increasing attempt numbers. Redis remains available for future wakeups or rate limiting, but is not needed for queue correctness. This avoids two competing sources of delivery state.

The retry schedule allows five attempts in total. Retry delays are 15, 30, 60 and 120 seconds. Transport errors and HTTP 408, 425, 429 or 5xx are retryable. Other non-2xx responses are terminal. Expired leases are recovered, and stale workers cannot record completion for a newer claim.

Before sending, the worker requires an authoritative registry verifier, rechecks local state and rejects changed ownership, monitor version or endpoint revision. The delivery ID is stable across retries. Receivers must deduplicate because HTTP delivery is at least once, not exactly once. A configuration change racing with an already in-flight HTTP request cannot recall that request. No sensitive response bodies or external error messages are persisted.

## Integration status

The indexer invokes event routing after applying registry changes in chain order. Registry projection, delivery job creation and cursor advancement share a database transaction. The delivery runner is opt-in through DELIVERY_ENABLED and uses the live registry verifier. Existing ingested history is not automatically replayed.

The pipeline integration test exercises registry projection, endpoint configuration, event routing, retry, replay and analytics against PostgreSQL with controlled RPC and transport responses. This is not a live network test; verify the deployed realm and a real HTTPS receiver before public activation.
