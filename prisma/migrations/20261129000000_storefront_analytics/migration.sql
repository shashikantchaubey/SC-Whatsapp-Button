CREATE TABLE "StorefrontEvent" (
    "shop" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "visitor" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "device" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "medium" TEXT NOT NULL,
    "campaign" TEXT NOT NULL,
    CONSTRAINT "StorefrontEvent_pkey" PRIMARY KEY ("shop", "key")
);

CREATE INDEX "StorefrontEvent_shop_day_idx" ON "StorefrontEvent"("shop", "day");
