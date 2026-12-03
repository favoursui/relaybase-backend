# Webhook endpoints

All routes require the wallet session and local project/monitor UUIDs. Prefix: /api/v1/projects/:projectId/monitors/:monitorId/webhook.

GET returns configured and endpoint metadata only. PUT accepts {"url":"https://example.com/webhook"} and creates or replaces the endpoint. It returns the new signingSecret once; save it securely. Each PUT rotates the secret and invalidates pending deliveries tied to the prior endpoint revision. DELETE disables rather than removes the record, preserving delivery history. GET never returns the URL, secret or ciphertext.

Only the projected owner can configure the endpoint. Every mutation additionally queries the configured Gno registry and compares current owner, version, target and status. PUT requires an active monitor and project. RPC failure is 503; stale state is 409. This is a point-in-time check and cannot lock on-chain state; the worker independently rechecks before sending.

The endpoint URL is syntax-validated at configuration time and encrypted at rest alongside the signing secret. DNS and public IP validation occur again at send time. A configured endpoint is not proof of reachability. Secret rotation deliberately cancels old pending deliveries; no overlapping secret window is supported.

Configure WEBHOOK_ENCRYPTION_KEY in the deployment secret store. Keep DELIVERY_ENABLED=false until the registry and end-to-end delivery path have been tested.
