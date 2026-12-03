# Blockchain event ingestion

The indexer polls Gno JSON-RPC block and block_results at matching heights. It validates the network and response height, computes SHA-256 transaction hashes, captures successful Gno events in their original order and preserves repeated attribute keys.

Set GNO_RPC_URL to a trusted node, GNO_CHAIN_ID to that node's exact network, INDEXER_START_HEIGHT to the first available block to ingest, and INDEXER_ENABLED=true. The start height only initializes a new cursor; changing it does not reset an existing cursor. Choose a node retaining the required history. INDEXER_BATCH_SIZE and INDEXER_POLL_MS control bounded polling. The default is disabled. Genesis events at height zero and begin/end-block events are outside MVP scope.

Cursor compare-and-set and event insertion share a transaction, preventing partial advancement and duplicate rows. On failure, the next poll retries from the saved cursor. Without REGISTRY_PATH the cursor represents ingestion only. With REGISTRY_PATH on a fresh cursor, projection and delivery job creation share the same transaction as event ingestion. See registry.md for activation and rebuild requirements.

Sources: https://docs.gno.land/resources/rpc-endpoints/ and https://docs.gno.land/resources/gno-stdlibs/.

Before enabling on the testnet, validate against real RPC responses and confirm the chain's starting height and historical retention. The implementation trusts the configured RPC node; it is not a light client and does not verify consensus proofs. A network reset requires an explicit cursor and data migration, not automatic rewind.
