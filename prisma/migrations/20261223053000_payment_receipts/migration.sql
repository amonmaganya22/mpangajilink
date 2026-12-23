CREATE TABLE "PaymentReceipt" (
    "id" TEXT NOT NULL,
    "leaseId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "reference" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentReceipt_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Payment" ADD COLUMN "receiptId" TEXT;

CREATE UNIQUE INDEX "PaymentReceipt_leaseId_reference_key" ON "PaymentReceipt"("leaseId", "reference");
CREATE INDEX "PaymentReceipt_leaseId_paidAt_idx" ON "PaymentReceipt"("leaseId", "paidAt");
CREATE INDEX "Payment_receiptId_idx" ON "Payment"("receiptId");

ALTER TABLE "PaymentReceipt" ADD CONSTRAINT "PaymentReceipt_leaseId_fkey"
    FOREIGN KEY ("leaseId") REFERENCES "Lease"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_receiptId_fkey"
    FOREIGN KEY ("receiptId") REFERENCES "PaymentReceipt"("id") ON DELETE SET NULL ON UPDATE CASCADE;
