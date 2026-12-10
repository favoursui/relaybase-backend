# Projects and monitors

These authenticated read routes expose only public registry projection fields, scoped to the session wallet and chain:

| Method | Route |
| --- | --- |
| GET | /api/v1/projects |
| GET | /api/v1/projects/:projectId |
| GET | /api/v1/projects/:projectId/monitors |
| GET | /api/v1/projects/:projectId/monitors/:monitorId |

List routes accept limit (1 to 100, default 25) and an optional UUID cursor from the previous response. Responses contain items and nextCursor, which is null on the last page. IDs in route paths are local UUIDs; onchainId is the separate registry identifier. Unknown or inaccessible resources return 404.

Public project and monitor metadata is a cached projection and can lag the chain. It is not proof of current ownership. No private endpoint fields are exposed. The frontend must create or update registry records via wallet-signed realm calls, not through these read routes. The implemented indexer populates these tables from successful on-chain events after deployment and activation. A new database starts with no projects or monitors. Private mutations must verify current ownership against the authoritative registry before writing.

The initial scope is owner-only. Shared roles can follow once the contract defines their semantics.
