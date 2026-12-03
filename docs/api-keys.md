# Project API keys

Wallet sessions manage keys at /api/v1/projects/:projectId/api-keys. POST accepts name and optional expiresInDays (1 to 90, default 30). GET lists metadata with limit and cursor. DELETE /:id revokes a key. The raw token is returned only on creation; store it in a server secret manager, never in client-side code or source control. At most ten unexpired, unrevoked keys per project.

Machine clients use X-API-Key on GET /api/v1/machine/events and GET /api/v1/machine/deliveries. Both accept limit and cursor, and deliveries accepts status. Project scope is derived from the token, never from caller input. Keys cannot authenticate wallet endpoints, mutate configuration, create keys or replay events.

Keys are high-entropy random tokens stored by SHA-256 digest. Revocation, expiry, inactive projects, different registry/network or changed projected owner invalidate them. Registry v1 has immutable ownership; this is a projection-based read API, not proof of current chain state. Shared roles and mutation scopes are outside the MVP. Use HTTPS and deployment-wide rate limiting.
