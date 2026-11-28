CREATE TABLE "FaqConfiguration" (
  "shop" TEXT NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "config" JSONB NOT NULL,
  CONSTRAINT "FaqConfiguration_pkey" PRIMARY KEY ("shop")
);

ALTER TABLE "StorefrontEvent" ADD COLUMN "faqId" TEXT;
