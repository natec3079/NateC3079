-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CHEF', 'SUPPLIER', 'ADMIN');

-- CreateEnum
CREATE TYPE "SupplierType" AS ENUM ('FARM', 'FOOD_HUB');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "Unit" AS ENUM ('OZ', 'LB', 'G', 'KG', 'EACH', 'DOZEN', 'BUNCH', 'CASE', 'QUART');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('ACTIVE', 'SOLD_OUT');

-- CreateEnum
CREATE TYPE "ParseMethod" AS ENUM ('REGEX', 'LLM', 'MANUAL');

-- CreateEnum
CREATE TYPE "LineStatus" AS ENUM ('OK', 'NO_MATCH', 'PARTIAL', 'SUBSTITUTE', 'LOW_CONFIDENCE');

-- CreateEnum
CREATE TYPE "MatchKind" AS ENUM ('SINGLE_SUPPLIER', 'SPLIT');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('SENT', 'ACCEPTED', 'ADJUSTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "RequestLineStatus" AS ENUM ('PENDING', 'ACCEPTED', 'ADJUSTED', 'DECLINED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "emailVerified" TIMESTAMP(3),
    "image" TEXT,
    "role" "Role",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("provider","providerAccountId")
);

-- CreateTable
CREATE TABLE "Session" (
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "Restaurant" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Baltimore',
    "state" TEXT NOT NULL DEFAULT 'MD',
    "zip" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "phone" TEXT,
    "deliveryDays" TEXT[],
    "approvalStatus" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Restaurant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrepList" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT,
    "weekStart" DATE NOT NULL,
    "rawText" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrepList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrepListLine" (
    "id" TEXT NOT NULL,
    "prepListId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "rawText" TEXT NOT NULL,
    "parsedItem" TEXT,
    "quantity" DECIMAL(12,2),
    "unit" "Unit",
    "parseMethod" "ParseMethod",
    "confidence" DOUBLE PRECISION,
    "catalogItemId" TEXT,
    "status" "LineStatus",
    "debugJson" JSONB,

    CONSTRAINT "PrepListLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchResult" (
    "id" TEXT NOT NULL,
    "prepListLineId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "kind" "MatchKind" NOT NULL,
    "rank" INTEGER NOT NULL,
    "allocatedQty" DECIMAL(12,2) NOT NULL,
    "allocatedUnit" "Unit" NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "distanceMi" DOUBLE PRECISION NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "isSubstitute" BOOLEAN NOT NULL DEFAULT false,
    "explanation" TEXT NOT NULL,
    "featuresJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "SupplierType" NOT NULL DEFAULT 'FARM',
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Baltimore',
    "state" TEXT NOT NULL DEFAULT 'MD',
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "phone" TEXT,
    "certifications" TEXT[],
    "photos" TEXT[],
    "deliveryRadiusMi" DOUBLE PRECISION NOT NULL DEFAULT 40,
    "minOrderCents" INTEGER NOT NULL DEFAULT 0,
    "deliveryDays" TEXT[],
    "approvalStatus" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Listing" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "catalogItemId" TEXT NOT NULL,
    "weekStart" DATE NOT NULL,
    "quantity" DECIMAL(12,2) NOT NULL,
    "unit" "Unit" NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "priceUnit" "Unit" NOT NULL,
    "readyDate" DATE NOT NULL,
    "photoUrl" TEXT,
    "variety" TEXT,
    "certifications" TEXT[],
    "status" "ListingStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CatalogItem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "baseUnit" "Unit" NOT NULL,
    "parentId" TEXT,

    CONSTRAINT "CatalogItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CatalogSynonym" (
    "id" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "catalogItemId" TEXT NOT NULL,

    CONSTRAINT "CatalogSynonym_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CatalogConversion" (
    "id" TEXT NOT NULL,
    "catalogItemId" TEXT,
    "fromUnit" "Unit" NOT NULL,
    "toUnit" "Unit" NOT NULL,
    "factor" DECIMAL(12,6) NOT NULL,

    CONSTRAINT "CatalogConversion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Favorite" (
    "restaurantId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Favorite_pkey" PRIMARY KEY ("restaurantId","supplierId")
);

-- CreateTable
CREATE TABLE "Request" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "prepListId" TEXT,
    "status" "RequestStatus" NOT NULL DEFAULT 'SENT',
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),

    CONSTRAINT "Request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequestLine" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "quantity" DECIMAL(12,2) NOT NULL,
    "unit" "Unit" NOT NULL,
    "unitPriceCents" INTEGER NOT NULL,
    "status" "RequestLineStatus" NOT NULL DEFAULT 'PENDING',
    "adjustedQty" DECIMAL(12,2),

    CONSTRAINT "RequestLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

-- CreateIndex
CREATE UNIQUE INDEX "Restaurant_userId_key" ON "Restaurant"("userId");

-- CreateIndex
CREATE INDEX "PrepList_restaurantId_weekStart_idx" ON "PrepList"("restaurantId", "weekStart");

-- CreateIndex
CREATE INDEX "PrepListLine_prepListId_idx" ON "PrepListLine"("prepListId");

-- CreateIndex
CREATE INDEX "MatchResult_prepListLineId_idx" ON "MatchResult"("prepListLineId");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_userId_key" ON "Supplier"("userId");

-- CreateIndex
CREATE INDEX "Listing_weekStart_catalogItemId_idx" ON "Listing"("weekStart", "catalogItemId");

-- CreateIndex
CREATE INDEX "Listing_supplierId_weekStart_idx" ON "Listing"("supplierId", "weekStart");

-- CreateIndex
CREATE UNIQUE INDEX "CatalogItem_name_key" ON "CatalogItem"("name");

-- CreateIndex
CREATE UNIQUE INDEX "CatalogSynonym_term_key" ON "CatalogSynonym"("term");

-- CreateIndex
CREATE UNIQUE INDEX "CatalogConversion_catalogItemId_fromUnit_toUnit_key" ON "CatalogConversion"("catalogItemId", "fromUnit", "toUnit");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Restaurant" ADD CONSTRAINT "Restaurant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrepList" ADD CONSTRAINT "PrepList_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrepListLine" ADD CONSTRAINT "PrepListLine_prepListId_fkey" FOREIGN KEY ("prepListId") REFERENCES "PrepList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrepListLine" ADD CONSTRAINT "PrepListLine_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "CatalogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_prepListLineId_fkey" FOREIGN KEY ("prepListLineId") REFERENCES "PrepListLine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "CatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogItem" ADD CONSTRAINT "CatalogItem_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "CatalogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogSynonym" ADD CONSTRAINT "CatalogSynonym_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "CatalogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogConversion" ADD CONSTRAINT "CatalogConversion_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "CatalogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Request" ADD CONSTRAINT "Request_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Request" ADD CONSTRAINT "Request_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Request" ADD CONSTRAINT "Request_prepListId_fkey" FOREIGN KEY ("prepListId") REFERENCES "PrepList"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestLine" ADD CONSTRAINT "RequestLine_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "Request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestLine" ADD CONSTRAINT "RequestLine_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
