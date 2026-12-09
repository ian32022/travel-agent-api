-- Migrasi Midtrans untuk database yang sudah ada.
-- Jalankan sekali sebelum/ketika men-deploy kode yang memakai kolom midtrans_*.
-- Contoh: mysql -u root -p travel_agent < migrations/001_midtrans.sql
--
-- Catatan: sequelize.sync() hanya membuat tabel baru, bukan menambah kolom
-- pada tabel pembayaran yang sudah ada, sehingga migrasi ini wajib dijalankan
-- pada instalasi lama.

ALTER TABLE `pembayaran`
  ADD COLUMN `midtrans_order_id` VARCHAR(255) NULL AFTER `diverifikasi_oleh`,
  ADD COLUMN `snap_token` VARCHAR(255) NULL AFTER `midtrans_order_id`,
  ADD COLUMN `midtrans_transaction_id` VARCHAR(255) NULL AFTER `snap_token`,
  ADD COLUMN `midtrans_payment_type` VARCHAR(100) NULL AFTER `midtrans_transaction_id`,
  ADD COLUMN `midtrans_status` VARCHAR(50) NULL AFTER `midtrans_payment_type`,
  ADD COLUMN `midtrans_raw` JSON NULL AFTER `midtrans_status`;

ALTER TABLE `pembayaran`
  ADD UNIQUE KEY `uniq_pembayaran_midtrans_order_id` (`midtrans_order_id`);
