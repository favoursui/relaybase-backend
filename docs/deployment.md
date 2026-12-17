# Deployment on Railway

Deploy the GitHub backend repository as a new persistent service using its Dockerfile. Railway's legacy railway.toml / railway.json configuration is deprecated and new services cannot opt into it. Configure the service in its dashboard; see https://docs.railway.com/config-as-code and https://docs.railway.com/deployments/pre-deploy-command.

1. Provision PostgreSQL in the same Railway project and connect DATABASE_URL using the private database reference.
2. Set NODE_ENV=production, GNO_CHAIN_ID to the verified network ID, AUTH_ORIGIN and CORS_ORIGINS to the frontend HTTPS origin. Railway provides PORT. Keep API_DOCS_ENABLED=false.
3. Set the pre-deploy command to npm run db:deploy and the healthcheck path to /api/v1/health/ready. Use the Dockerfile default start command and one replica initially. Keep INDEXER_ENABLED=false and DELIVERY_ENABLED=false.
4. Generate WEBHOOK_ENCRYPTION_KEY using the command in .env.example and store it as a secret variable. Never expose it to the frontend.
5. After deploying and testing the realm, set GNO_RPC_URL, REGISTRY_PATH and INDEXER_START_HEIGHT to the actual network values. Start indexing from at or before registry deployment using a fresh cursor. Verify projections and event ingestion before activating delivery.
6. Configure infrastructure egress restrictions against private and metadata IPs and edge rate limits. Verify actual delivery to a controlled HTTPS receiver before enabling DELIVERY_ENABLED for public use.

Redis is optional for the current PostgreSQL queue. Persistent jobs are stored in PostgreSQL, not container storage. The image runs as the unprivileged node user. The Prisma CLI is included for migrations. The resolved dependency lockfile is committed; CI and Docker use npm ci. Shutdown stops the indexer, delivery runner and authentication maintenance before closing the database connection.

## Mainnet rollout

For a first deploy before the registry is published, use the following backend variables in Railway's [Raw Editor](https://docs.railway.com/variables). Match the Postgres service name in the reference and set both origins to the production frontend URL without a trailing slash. Add a fresh `WEBHOOK_ENCRYPTION_KEY` using step 4. Keep that key stable across redeploys so existing webhook credentials remain readable.

```dotenv
NODE_ENV=production
PORT=3001
DATABASE_URL=${{Postgres.DATABASE_URL}}
AUTH_ORIGIN=https://relaybase-orpin.vercel.app
CORS_ORIGINS=https://relaybase-orpin.vercel.app
GNO_CHAIN_ID=gnoland-1
GNO_RPC_URL=https://rpc.gno.land:443
INDEXER_ENABLED=false
INDEXER_BATCH_SIZE=10
INDEXER_POLL_MS=3000
DELIVERY_ENABLED=false
DELIVERY_POLL_MS=2000
API_DOCS_ENABLED=false
```

1. Match the domain target port to `PORT` (3001 in this example). Confirm `npm run db:deploy` succeeded in the pre-deploy logs. Check `/api/v1/health/ready` on the Railway public domain. This checks database connectivity only.
2. Set Vercel's production `NEXT_PUBLIC_API_ORIGIN` to the Railway HTTPS origin without a trailing slash or `/api/v1`. Set `NEXT_PUBLIC_GNO_CHAIN_ID=gnoland-1`. Remove any Onyx realm variables and redeploy. Check that the sign-in challenge uses the production origin and mainnet chain ID.
3. Once the [mainnet](https://docs.gno.land/resources/gnoland-networks/) registry is published, set Railway's `REGISTRY_PATH` to its package path and `INDEXER_START_HEIGHT` to the registry deployment transaction's block height. Enable `INDEXER_ENABLED` on a fresh mainnet database. The first cursor fixes the registry path and starting point. Changing the height later does not rewind it.
4. Set Vercel's `NEXT_PUBLIC_REGISTRY_PATH` to the same path and redeploy. Only set `NEXT_PUBLIC_DEMO_PATH` if the demo is also published on mainnet. Verify indexing and test delivery with a controlled receiver before opening webhook delivery to users.

## Smoke tests

- Verify health and readiness.
- Verify Adena login using a real supported extension.
- Register a project and monitor in the deployed realm, wait for projection, then configure a public HTTPS endpoint.
- Emit a matching event, verify the signature and payload at the receiver, and confirm delivery logs.
- Use the [verified receiver example](../examples/webhook/README.md) with FAIL_FIRST=true to force a retryable failure and confirm retry timing, then replay using an idempotency key.
- Verify a different wallet and a scoped API key cannot change the endpoint.
- Test worker termination, recovery and network failure before public activation.

No Railway service has been created by this change. The Docker build is checked by CI; real service configuration, secrets, registry deployment and live smoke tests remain operator tasks.
