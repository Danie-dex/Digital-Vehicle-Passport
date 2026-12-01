-- CreateEnum
CREATE TYPE "RoleName" AS ENUM ('VISITOR', 'OWNER', 'CONTRIBUTOR', 'REVIEWER', 'ADMIN');

-- CreateEnum
CREATE TYPE "ContributorType" AS ENUM ('SERVICE_CENTER', 'INSPECTION_AGENCY', 'OTHER');

-- CreateEnum
CREATE TYPE "ContributorApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "VehicleStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "VehicleRelationshipType" AS ENUM ('OWNER', 'CO_OWNER', 'AUTHORIZED_AGENT');

-- CreateEnum
CREATE TYPE "VehicleOwnerStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('MAINTENANCE', 'MILEAGE', 'INSPECTION', 'OWNERSHIP_STATUS');

-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "EvidenceStorageProvider" AS ENUM ('SUPABASE', 'CLOUDFLARE_R2');

-- CreateEnum
CREATE TYPE "AnchorStatus" AS ENUM ('PENDING', 'SUBMITTED', 'CONFIRMED', 'FAILED');

-- CreateEnum
CREATE TYPE "AnomalyType" AS ENUM ('MILEAGE_ROLLBACK');

-- CreateEnum
CREATE TYPE "AnomalySeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "AnomalyStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "fullName" VARCHAR(160) NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "phone" VARCHAR(32),
    "passwordHash" VARCHAR(255) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" UUID NOT NULL,
    "name" "RoleName" NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserRole" (
    "userId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserRole_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "ContributorProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "organizationName" VARCHAR(200) NOT NULL,
    "contributorType" "ContributorType" NOT NULL,
    "applicationStatus" "ContributorApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "eventPermissions" "EventType"[] DEFAULT ARRAY[]::"EventType"[],
    "approvedById" UUID,
    "approvedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ContributorProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" UUID NOT NULL,
    "vin" VARCHAR(17) NOT NULL,
    "passportToken" UUID NOT NULL,
    "make" VARCHAR(100) NOT NULL,
    "model" VARCHAR(100) NOT NULL,
    "modelYear" SMALLINT,
    "bodyType" VARCHAR(80),
    "color" VARCHAR(80),
    "registrationNumber" VARCHAR(80),
    "engineNumber" VARCHAR(100),
    "status" "VehicleStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleOwner" (
    "id" UUID NOT NULL,
    "vehicleId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "relationshipType" "VehicleRelationshipType" NOT NULL,
    "status" "VehicleOwnerStatus" NOT NULL DEFAULT 'ACTIVE',
    "validFrom" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validTo" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VehicleOwner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleEvent" (
    "id" UUID NOT NULL,
    "vehicleId" UUID NOT NULL,
    "eventType" "EventType" NOT NULL,
    "eventDate" TIMESTAMPTZ(6) NOT NULL,
    "submittedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedById" UUID NOT NULL,
    "contributorProfileId" UUID,
    "description" TEXT NOT NULL,
    "mileageKm" INTEGER,
    "locationText" VARCHAR(240),
    "status" "EventStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMPTZ(6),
    "rejectionReason" TEXT,
    "supersedesEventId" UUID,
    "canonicalHash" CHAR(64),
    "canonicalSchemaVersion" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "VehicleEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceFile" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "storageProvider" "EvidenceStorageProvider" NOT NULL,
    "objectKey" VARCHAR(512) NOT NULL,
    "originalFileName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(120) NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "checksum" CHAR(64) NOT NULL,
    "uploadedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvidenceFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlockchainAnchor" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "chainId" BIGINT NOT NULL,
    "contractAddress" VARCHAR(42) NOT NULL,
    "transactionHash" VARCHAR(66),
    "blockNumber" BIGINT,
    "recordHash" CHAR(64) NOT NULL,
    "status" "AnchorStatus" NOT NULL DEFAULT 'PENDING',
    "submittedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedAt" TIMESTAMPTZ(6),
    "failureReason" TEXT,

    CONSTRAINT "BlockchainAnchor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventAnomaly" (
    "id" UUID NOT NULL,
    "vehicleId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "anomalyType" "AnomalyType" NOT NULL,
    "severity" "AnomalySeverity" NOT NULL DEFAULT 'MEDIUM',
    "status" "AnomalyStatus" NOT NULL DEFAULT 'OPEN',
    "resolutionNote" TEXT,
    "resolvedById" UUID,
    "resolvedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventAnomaly_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "actorUserId" UUID,
    "action" VARCHAR(120) NOT NULL,
    "entityType" VARCHAR(80) NOT NULL,
    "entityId" VARCHAR(80) NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_isActive_idx" ON "User"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

-- CreateIndex
CREATE INDEX "UserRole_roleId_idx" ON "UserRole"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "ContributorProfile_userId_key" ON "ContributorProfile"("userId");

-- CreateIndex
CREATE INDEX "ContributorProfile_applicationStatus_createdAt_idx" ON "ContributorProfile"("applicationStatus", "createdAt");

-- CreateIndex
CREATE INDEX "ContributorProfile_approvedById_idx" ON "ContributorProfile"("approvedById");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_vin_key" ON "Vehicle"("vin");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_passportToken_key" ON "Vehicle"("passportToken");

-- CreateIndex
CREATE INDEX "Vehicle_createdById_createdAt_idx" ON "Vehicle"("createdById", "createdAt");

-- CreateIndex
CREATE INDEX "Vehicle_status_createdAt_idx" ON "Vehicle"("status", "createdAt");

-- CreateIndex
CREATE INDEX "VehicleOwner_userId_status_idx" ON "VehicleOwner"("userId", "status");

-- CreateIndex
CREATE INDEX "VehicleOwner_vehicleId_status_idx" ON "VehicleOwner"("vehicleId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleOwner_vehicleId_userId_validFrom_key" ON "VehicleOwner"("vehicleId", "userId", "validFrom");

-- CreateIndex
CREATE INDEX "VehicleEvent_vehicleId_eventDate_idx" ON "VehicleEvent"("vehicleId", "eventDate");

-- CreateIndex
CREATE INDEX "VehicleEvent_status_submittedAt_idx" ON "VehicleEvent"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "VehicleEvent_submittedById_submittedAt_idx" ON "VehicleEvent"("submittedById", "submittedAt");

-- CreateIndex
CREATE INDEX "VehicleEvent_reviewedById_reviewedAt_idx" ON "VehicleEvent"("reviewedById", "reviewedAt");

-- CreateIndex
CREATE INDEX "VehicleEvent_contributorProfileId_idx" ON "VehicleEvent"("contributorProfileId");

-- CreateIndex
CREATE INDEX "VehicleEvent_supersedesEventId_idx" ON "VehicleEvent"("supersedesEventId");

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceFile_objectKey_key" ON "EvidenceFile"("objectKey");

-- CreateIndex
CREATE INDEX "EvidenceFile_eventId_createdAt_idx" ON "EvidenceFile"("eventId", "createdAt");

-- CreateIndex
CREATE INDEX "EvidenceFile_uploadedById_createdAt_idx" ON "EvidenceFile"("uploadedById", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BlockchainAnchor_transactionHash_key" ON "BlockchainAnchor"("transactionHash");

-- CreateIndex
CREATE INDEX "BlockchainAnchor_status_submittedAt_idx" ON "BlockchainAnchor"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "BlockchainAnchor_eventId_submittedAt_idx" ON "BlockchainAnchor"("eventId", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "BlockchainAnchor_eventId_attempt_key" ON "BlockchainAnchor"("eventId", "attempt");

-- CreateIndex
CREATE INDEX "EventAnomaly_vehicleId_status_createdAt_idx" ON "EventAnomaly"("vehicleId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "EventAnomaly_resolvedById_idx" ON "EventAnomaly"("resolvedById");

-- CreateIndex
CREATE UNIQUE INDEX "EventAnomaly_eventId_anomalyType_key" ON "EventAnomaly"("eventId", "anomalyType");

-- CreateIndex
CREATE INDEX "AuditLog_actorUserId_createdAt_idx" ON "AuditLog"("actorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_createdAt_idx" ON "AuditLog"("entityType", "entityId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributorProfile" ADD CONSTRAINT "ContributorProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributorProfile" ADD CONSTRAINT "ContributorProfile_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleOwner" ADD CONSTRAINT "VehicleOwner_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleOwner" ADD CONSTRAINT "VehicleOwner_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleEvent" ADD CONSTRAINT "VehicleEvent_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleEvent" ADD CONSTRAINT "VehicleEvent_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleEvent" ADD CONSTRAINT "VehicleEvent_contributorProfileId_fkey" FOREIGN KEY ("contributorProfileId") REFERENCES "ContributorProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleEvent" ADD CONSTRAINT "VehicleEvent_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleEvent" ADD CONSTRAINT "VehicleEvent_supersedesEventId_fkey" FOREIGN KEY ("supersedesEventId") REFERENCES "VehicleEvent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceFile" ADD CONSTRAINT "EvidenceFile_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "VehicleEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceFile" ADD CONSTRAINT "EvidenceFile_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlockchainAnchor" ADD CONSTRAINT "BlockchainAnchor_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "VehicleEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventAnomaly" ADD CONSTRAINT "EventAnomaly_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventAnomaly" ADD CONSTRAINT "EventAnomaly_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "VehicleEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventAnomaly" ADD CONSTRAINT "EventAnomaly_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
