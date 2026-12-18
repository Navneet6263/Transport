-- Client feedback (18 Dec 2026): multiple transporter bank accounts, extra LR numbers,
-- transporter-side extra charges, dealer POD and the "Canter" load type.

-- Transporter: one account → a list of accounts. Existing account is carried over first.
ALTER TABLE "Transporter" ADD COLUMN "bankAccounts" JSONB NOT NULL DEFAULT '[]';

UPDATE "Transporter"
SET "bankAccounts" = jsonb_build_array(
  jsonb_build_object('bankName', '', 'accountName', '', 'accountNo', "bankAccountNo", 'ifsc', "bankIfsc")
)
WHERE "bankAccountNo" <> '' OR "bankIfsc" <> '';

ALTER TABLE "Transporter" DROP COLUMN "bankAccountNo",
DROP COLUMN "bankIfsc";

-- Consignment
ALTER TABLE "Consignment" ADD COLUMN     "dealerPodStatus" "PodStatus" NOT NULL DEFAULT 'NOT_RECEIVED',
ADD COLUMN     "extraLrNos" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "transporterDetention" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "transporterExtraRun" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "transporterPayable" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "transporterUnloading" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- Invoice format from the client's sample invoices.
ALTER TABLE "Consignment" ADD COLUMN "internalNo" TEXT NOT NULL DEFAULT '',
ADD COLUMN "invoiceNote" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Invoice" ADD COLUMN "isCash" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Setting" ADD COLUMN "website" TEXT NOT NULL DEFAULT '',
ADD COLUMN "tagline" TEXT NOT NULL DEFAULT '',
ADD COLUMN "invoiceNumberStyle" TEXT NOT NULL DEFAULT 'SIMPLE',
ADD COLUMN "invoiceNextNumber" INTEGER NOT NULL DEFAULT 1;

-- Nothing extra was paid before, so the amount owed is just the freight.
UPDATE "Consignment" SET "transporterPayable" = "freight";

-- New default load type.
INSERT INTO "LoadType" ("id", "name", "sortOrder")
SELECT 'lt_canter', 'Canter', COALESCE(MAX("sortOrder"), 0) + 1 FROM "LoadType"
ON CONFLICT ("name") DO NOTHING;
