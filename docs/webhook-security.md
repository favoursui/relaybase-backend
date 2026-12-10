# Webhook security

The transport and crypto services support the endpoint write API and delivery worker. Delivery remains opt-in until deployment and live verification.

Generate a 32-byte base64url WEBHOOK_ENCRYPTION_KEY and store it only in the deployment secret manager. Never commit the key. AES-256-GCM uses a new 96-bit nonce for every encryption and authenticates the endpoint UUID, field name and key version. Version 1 is supported; key rotation requires a migration and must not discard the previous key before re-encryption.

Every endpoint gets a random 32-byte base64url signing secret. The signature is HMAC-SHA256 over the exact UTF-8 prefix DELIVERY_ID.TIMESTAMP. followed by the unchanged request body bytes. Headers are x-relaybase-delivery-id, x-relaybase-timestamp (Unix seconds), and x-relaybase-signature (v1= followed by lowercase hex). Receivers should verify with a constant-time comparison, reject timestamps outside a small clock tolerance, and make processing idempotent using the delivery ID.

The initial transport permits DNS hostnames over HTTPS on port 443 only. It rejects private and special-use IPv4 ranges, pins the validated address for each attempt, checks TLS against the hostname, never follows redirects, uses bounded DNS and request timeouts, and does not read or store response bodies. IPv6-only endpoints and custom ports are not supported in the MVP. Deploy behind an outbound network policy that additionally blocks private and metadata destinations. Live transport tests and infrastructure egress controls are still required before enabling production deliveries.

The endpoint API verifies current on-chain ownership before writing encrypted URLs or secrets. The delivery worker revalidates monitor status and avoids logging full URLs, secrets, request bodies or raw upstream error details.

See [the verified receiver example](../examples/webhook/README.md) for signature validation, timestamp checks and controlled retry testing.
