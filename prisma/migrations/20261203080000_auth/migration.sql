CREATE TABLE "AuthChallenge" (
  "id" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "chainId" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuthChallenge_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuthChallenge_expiresAt_idx" ON "AuthChallenge"("expiresAt");
CREATE TABLE "AuthSession" (
  "tokenHash" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "chainId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("tokenHash")
);
CREATE INDEX "AuthSession_expiresAt_idx" ON "AuthSession"("expiresAt");
