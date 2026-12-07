-- Standalone edition: drop the SaaS-only layer (billing, plans, usage, marketing CMS).
-- DESTRUCTIVE. Only for standalone installs. Never run against the hosted SaaS database.

-- DropForeignKey
ALTER TABLE "UsageMonth" DROP CONSTRAINT "UsageMonth_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "InvoiceRequest" DROP CONSTRAINT "InvoiceRequest_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "StripeWebhookEvent" DROP CONSTRAINT "StripeWebhookEvent_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "MarketingPage" DROP CONSTRAINT "MarketingPage_activeDraftId_fkey";

-- DropForeignKey
ALTER TABLE "MarketingPage" DROP CONSTRAINT "MarketingPage_publishedVersionId_fkey";

-- DropForeignKey
ALTER TABLE "MarketingPageVersion" DROP CONSTRAINT "MarketingPageVersion_marketingPageId_fkey";

-- DropForeignKey
ALTER TABLE "MarketingPageVersion" DROP CONSTRAINT "MarketingPageVersion_createdByUserId_fkey";

-- DropForeignKey
ALTER TABLE "MarketingPageVersion" DROP CONSTRAINT "MarketingPageVersion_publishedByUserId_fkey";

-- DropForeignKey
ALTER TABLE "MarketingAsset" DROP CONSTRAINT "MarketingAsset_uploadedByUserId_fkey";

-- AlterTable
ALTER TABLE "Organization" DROP COLUMN "billingContactEmail",
DROP COLUMN "billingContactName",
DROP COLUMN "billingMethod",
DROP COLUMN "billingReference",
DROP COLUMN "cvrNumber",
DROP COLUMN "eanNumber";

-- AlterTable
ALTER TABLE "OrganizationActivation" DROP COLUMN "intendedPlan";

-- DropTable
DROP TABLE "UsageMonth";

-- DropTable
DROP TABLE "InvoiceRequest";

-- DropTable
DROP TABLE "Subscription";

-- DropTable
DROP TABLE "StripeWebhookEvent";

-- DropTable
DROP TABLE "MarketingPage";

-- DropTable
DROP TABLE "MarketingPageVersion";

-- DropTable
DROP TABLE "MarketingAsset";

