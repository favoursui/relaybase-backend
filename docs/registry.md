# Registry protocol v1

The backend accepts events only from REGISTRY_PATH on GNO_CHAIN_ID. The MVP owner is immutable; transfers and shared roles require a future protocol version.

ProjectRegistered attributes: projectId, owner, name.
MonitorUpdated attributes: projectId, monitorId, owner, realmPath, eventType, version, status.
IDs are positive decimal strings; monitor versions start at 1 and increment by exactly one for each update, pause, resume or deletion. Deletion is terminal. Initial monitor status is ACTIVE.

The realm must implement Render("api/monitor/<projectId>/<monitorId>") returning exactly:
RB1|<owner>|<version>|<realmPath>|<eventType>|<status>|true
or RB1|NOT_FOUND. All values use the restricted character sets in registry-protocol.ts. The final field is project active status. No private endpoints or secrets may be included on chain.

A fresh indexer cursor configured with REGISTRY_PATH must start at or before deployment. Registry projection, event routing, and cursor advancement occur in one transaction in chain event order. Changing registry mode on an existing cursor is rejected; rebuild the projection from a fresh database or use a reviewed migration. Previously indexed history is not automatically routed.

The delivery runner is opt-in through DELIVERY_ENABLED=true and uses live vm/qrender verification before sending. Keep disabled until the realm is deployed, its events and read output verified on Onyx, and webhook endpoint configuration implemented. A trusted RPC node is required; the render query is not a consensus proof. It is a point-in-time check, not a lock on chain state. See https://docs.gno.land/resources/rpc-endpoints/ and https://docs.gno.land/users/interact-with-gnokey/.
