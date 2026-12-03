CREATE TYPE "MonitorStatus" AS ENUM ('ACTIVE', 'PAUSED', 'DELETED');
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'PROCESSING', 'RETRYING', 'SUCCEEDED', 'FAILED', 'CANCELED');

CREATE TABLE "Project" (
  "id" TEXT NOT NULL,
  "chainId" TEXT NOT NULL,
  "registryPath" TEXT NOT NULL,
  "onchainId" TEXT NOT NULL,
  "ownerAddress" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Monitor" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "onchainId" TEXT NOT NULL,
  "realmPath" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "status" "MonitorStatus" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Monitor_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Monitor_version_check" CHECK ("version" > 0)
);

CREATE TABLE "WebhookEndpoint" (
  "id" TEXT NOT NULL,
  "monitorId" TEXT NOT NULL,
  "urlCiphertext" TEXT NOT NULL,
  "secretCiphertext" TEXT NOT NULL,
  "keyVersion" INTEGER NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WebhookEndpoint_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WebhookEndpoint_keyVersion_check" CHECK ("keyVersion" > 0)
);

CREATE TABLE "ChainEvent" (
  "id" TEXT NOT NULL,
  "chainId" TEXT NOT NULL,
  "txHash" TEXT NOT NULL,
  "eventIndex" INTEGER NOT NULL,
  "blockHeight" BIGINT NOT NULL,
  "realmPath" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "attributes" JSONB NOT NULL,
  "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChainEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ChainEvent_position_check" CHECK ("eventIndex" >= 0 AND "blockHeight" > 0)
);

CREATE TABLE "ChainCursor" (
  "chainId" TEXT NOT NULL,
  "lastProcessedHeight" BIGINT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ChainCursor_pkey" PRIMARY KEY ("chainId"),
  CONSTRAINT "ChainCursor_height_check" CHECK ("lastProcessedHeight" >= 0)
);

CREATE TABLE "Delivery" (
  "id" TEXT NOT NULL,
  "endpointId" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "monitorVersion" INTEGER NOT NULL,
  "status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseUntil" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Delivery_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Delivery_counts_check" CHECK ("monitorVersion" > 0 AND "attemptCount" >= 0)
);

CREATE TABLE "DeliveryAttempt" (
  "id" TEXT NOT NULL,
  "deliveryId" TEXT NOT NULL,
  "number" INTEGER NOT NULL,
  "responseCode" INTEGER,
  "errorCode" TEXT,
  "durationMs" INTEGER,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  CONSTRAINT "DeliveryAttempt_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DeliveryAttempt_number_check" CHECK ("number" > 0 AND ("durationMs" IS NULL OR "durationMs" >= 0))
);

CREATE UNIQUE INDEX "Project_chainId_registryPath_onchainId_key" ON "Project"("chainId", "registryPath", "onchainId");
CREATE INDEX "Project_ownerAddress_active_idx" ON "Project"("ownerAddress", "active");
CREATE UNIQUE INDEX "Monitor_projectId_onchainId_key" ON "Monitor"("projectId", "onchainId");
CREATE INDEX "Monitor_realmPath_eventType_status_idx" ON "Monitor"("realmPath", "eventType", "status");
CREATE UNIQUE INDEX "WebhookEndpoint_monitorId_key" ON "WebhookEndpoint"("monitorId");
CREATE UNIQUE INDEX "ChainEvent_chainId_txHash_eventIndex_key" ON "ChainEvent"("chainId", "txHash", "eventIndex");
CREATE INDEX "ChainEvent_chainId_blockHeight_idx" ON "ChainEvent"("chainId", "blockHeight");
CREATE INDEX "ChainEvent_chainId_realmPath_eventType_blockHeight_idx" ON "ChainEvent"("chainId", "realmPath", "eventType", "blockHeight");
CREATE UNIQUE INDEX "Delivery_endpointId_eventId_key" ON "Delivery"("endpointId", "eventId");
CREATE INDEX "Delivery_status_nextAttemptAt_idx" ON "Delivery"("status", "nextAttemptAt");
CREATE INDEX "Delivery_status_leaseUntil_idx" ON "Delivery"("status", "leaseUntil");
CREATE INDEX "Delivery_endpointId_createdAt_idx" ON "Delivery"("endpointId", "createdAt");
CREATE INDEX "Delivery_eventId_idx" ON "Delivery"("eventId");
CREATE UNIQUE INDEX "DeliveryAttempt_deliveryId_number_key" ON "DeliveryAttempt"("deliveryId", "number");

ALTER TABLE "Monitor" ADD CONSTRAINT "Monitor_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WebhookEndpoint" ADD CONSTRAINT "WebhookEndpoint_monitorId_fkey" FOREIGN KEY ("monitorId") REFERENCES "Monitor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_endpointId_fkey" FOREIGN KEY ("endpointId") REFERENCES "WebhookEndpoint"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ChainEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliveryAttempt" ADD CONSTRAINT "DeliveryAttempt_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "Delivery"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
