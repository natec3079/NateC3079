-- AlterTable
ALTER TABLE "PrepList" ADD COLUMN     "matchedAt" TIMESTAMP(3),
ADD COLUMN     "planTotalCents" INTEGER,
ADD COLUMN     "summaryJson" JSONB;

-- AlterTable
ALTER TABLE "PrepListLine" ADD COLUMN     "notes" TEXT;

-- AlterTable
ALTER TABLE "Request" ADD COLUMN     "supplierNote" TEXT;

-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "digestOptIn" BOOLEAN NOT NULL DEFAULT true;
