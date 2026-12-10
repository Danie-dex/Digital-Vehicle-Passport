-- AlterTable
ALTER TABLE "ContributorProfile"
ADD COLUMN "reviewedById" UUID,
ADD COLUMN "reviewedAt" TIMESTAMPTZ(6),
ADD COLUMN "rejectionReason" TEXT;

-- CreateTable
CREATE TABLE "ContributorApplicationDecision" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "status" "ContributorApplicationStatus" NOT NULL,
    "eventPermissions" "EventType"[] NOT NULL DEFAULT ARRAY[]::"EventType"[],
    "decisionReason" TEXT,
    "decidedById" UUID NOT NULL,
    "decidedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContributorApplicationDecision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ContributorApplicationDecision_applicationId_decidedAt_idx"
ON "ContributorApplicationDecision"("applicationId", "decidedAt");

-- CreateIndex
CREATE INDEX "ContributorApplicationDecision_decidedById_decidedAt_idx"
ON "ContributorApplicationDecision"("decidedById", "decidedAt");

-- AddForeignKey
ALTER TABLE "ContributorProfile"
ADD CONSTRAINT "ContributorProfile_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributorApplicationDecision"
ADD CONSTRAINT "ContributorApplicationDecision_applicationId_fkey"
FOREIGN KEY ("applicationId") REFERENCES "ContributorProfile"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributorApplicationDecision"
ADD CONSTRAINT "ContributorApplicationDecision_decidedById_fkey"
FOREIGN KEY ("decidedById") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
