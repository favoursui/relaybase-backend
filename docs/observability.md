# Event and delivery observability

All routes require a wallet session. Data is scoped by the configured chain, current projected project owner and the owner captured on the delivery. Endpoint credentials and raw upstream responses are not returned. The projection can lag on-chain state; no live ownership proof is claimed.

| Method | Route | Query |
| --- | --- | --- |
| GET | /api/v1/events | limit, cursor, projectId |
| GET | /api/v1/deliveries | limit, cursor, projectId, status |
| GET | /api/v1/deliveries/:id | None |
| GET | /api/v1/analytics | days, projectId |

Event history contains events with a matching delivery visible to the authenticated wallet, not the entire chain. Lists return items and nextCursor; limit defaults to 25 and accepts 1 through 100. Cursor is the last UUID returned and provides stable ID-based pagination, not chronological ordering. Status accepts DeliveryStatus enum values. Block heights are decimal strings.

Delivery details include attempt number, response status, sanitized error code and latency. Analytics counts deliveries created in the previous 1 to 30 days (default seven) and distinct events represented by those deliveries. Project and active monitor counts are current snapshots. Success rate is a 0 to 1 ratio of succeeded to succeeded plus failed deliveries; null means no terminal outcomes. Canceled and pending jobs are excluded. Historical ownership transfers do not grant either owner access to the other's delivery history.

Manual replay and event-to-webhook activation are not available until authoritative registry synchronization is implemented. A new deployment has empty history until the pipeline is activated.
