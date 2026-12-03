ALTER TABLE "Delivery" ADD COLUMN "ownerAddress" TEXT, ADD COLUMN "endpointUpdatedAt" TIMESTAMP(3);

-- Existing deliveries predate authorization snapshots. Cancel them instead of
-- assigning them permission to deliver under a possibly changed configuration.
UPDATE "Delivery" d
SET "ownerAddress" = p."ownerAddress",
    "endpointUpdatedAt" = e."updatedAt",
    "status" = CASE WHEN d."status" IN ('PENDING', 'RETRYING', 'PROCESSING') THEN 'CANCELED'::"DeliveryStatus" ELSE d."status" END,
    "completedAt" = CASE WHEN d."status" IN ('PENDING', 'RETRYING', 'PROCESSING') THEN CURRENT_TIMESTAMP ELSE d."completedAt" END,
    "leaseUntil" = NULL
FROM "WebhookEndpoint" e
JOIN "Monitor" m ON m."id" = e."monitorId"
JOIN "Project" p ON p."id" = m."projectId"
WHERE d."endpointId" = e."id";

UPDATE "DeliveryAttempt" a
SET "finishedAt" = CURRENT_TIMESTAMP, "errorCode" = 'MIGRATION_CANCELED'
FROM "Delivery" d
WHERE a."deliveryId" = d."id" AND d."status" = 'CANCELED' AND a."finishedAt" IS NULL;

ALTER TABLE "Delivery" ALTER COLUMN "ownerAddress" SET NOT NULL,
ALTER COLUMN "endpointUpdatedAt" SET NOT NULL;
