CREATE TABLE "ProjectApiKey" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "ownerAddress" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "prefix" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectApiKey_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProjectApiKey_tokenHash_key" ON "ProjectApiKey"("tokenHash");
CREATE INDEX "ProjectApiKey_projectId_revokedAt_idx" ON "ProjectApiKey"("projectId", "revokedAt");
ALTER TABLE "ProjectApiKey" ADD CONSTRAINT "ProjectApiKey_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
