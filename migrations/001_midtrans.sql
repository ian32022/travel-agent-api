-- Skema utama kini dibuat sekali jalan dengan `npm run db:setup`
-- (Sequelize sync + RLS aktif pada seluruh tabel).
--
-- File ini hanya untuk menambahkan kolom Midtrans pada database PostgreSQL
-- yang sudah memiliki tabel pembayaran sebelum kolom midtrans_* tersedia.

ALTER TABLE "pembayaran"
  ADD COLUMN IF NOT EXISTS "midtrans_order_id" VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS "snap_token" VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS "midtrans_transaction_id" VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS "midtrans_payment_type" VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS "midtrans_status" VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS "midtrans_raw" JSON NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_pembayaran_midtrans_order_id"
  ON "pembayaran" ("midtrans_order_id");
