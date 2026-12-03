ALTER TABLE "Delivery" ADD COLUMN "replayKey" TEXT NOT NULL DEFAULT 'automatic', ADD COLUMN "replayOfId" TEXT;
DROP INDEX "Delivery_endpointId_eventId_key";
CREATE UNIQUE INDEX "Delivery_endpointId_eventId_replayKey_key" ON "Delivery"("endpointId", "eventId", "replayKey");
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_replay_check" CHECK (("replayKey" = 'automatic' AND "replayOfId" IS NULL) OR ("replayKey" <> 'automatic' AND "replayOfId" IS NOT NULL));
