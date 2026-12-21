-- ============================================================================
-- 002_supabase_schema_rls.sql
-- Skema PostgreSQL Supabase yang cocok dengan model Sequelize + RLS ketat.
--
-- PENTING:
-- - File ini idempotent dan TIDAK menghapus/mengubah data yang sudah ada.
-- - Semua tabel mengaktifkan Row Level Security TANPA policy publik.
-- - anon/authenticated tidak diberi akses tabel maupun sequence.
-- - Backend mengakses database memakai kredensial server (postgres/service_role)
--   yang tidak terkena RLS, bukan memakai publishable/anon key.
-- - Jalankan manual lewat Supabase SQL Editor setelah direview.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- Enum types (nama mengikuti default Sequelize)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  CREATE TYPE public.enum_users_role AS ENUM ('PELANGGAN', 'ADMIN', 'PEMILIK');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.enum_pemesanan_status_booking AS ENUM (
    'MENUNGGU',
    'DIKONFIRMASI',
    'SELESAI',
    'DIBATALKAN'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.enum_pembayaran_status_pembayaran AS ENUM (
    'BELUM_BAYAR',
    'SEDANG_DIKONFIRMASI',
    'LUNAS',
    'DITOLAK'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ----------------------------------------------------------------------------
-- Tabel: users (model User)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id SERIAL PRIMARY KEY,
  nama_lengkap VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  no_telepon VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role public.enum_users_role NOT NULL DEFAULT 'PELANGGAN',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- ----------------------------------------------------------------------------
-- Tabel: kategori (model Kategori)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.kategori (
  id SERIAL PRIMARY KEY,
  nama VARCHAR(255) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- ----------------------------------------------------------------------------
-- Tabel: paket (model Paket)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.paket (
  id SERIAL PRIMARY KEY,
  kategori_id INTEGER NOT NULL
    REFERENCES public.kategori (id) ON DELETE CASCADE ON UPDATE CASCADE,
  nama VARCHAR(255) NOT NULL,
  deskripsi TEXT NOT NULL,
  harga DECIMAL(12, 2),
  satuan VARCHAR(255) NOT NULL DEFAULT 'per orang',
  fasilitas TEXT NOT NULL,
  tersedia BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_paket_kategori_id
  ON public.paket (kategori_id);

-- ----------------------------------------------------------------------------
-- Tabel: pemesanan (model Pemesanan)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pemesanan (
  id SERIAL PRIMARY KEY,
  kode VARCHAR(255) NOT NULL UNIQUE,
  user_id INTEGER NOT NULL
    REFERENCES public.users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  paket_id INTEGER NOT NULL
    REFERENCES public.paket (id) ON DELETE CASCADE ON UPDATE CASCADE,
  jumlah_peserta INTEGER NOT NULL,
  tanggal_kegiatan DATE NOT NULL,
  catatan TEXT,
  metode_pembayaran VARCHAR(255),
  total_biaya DECIMAL(12, 2) NOT NULL,
  status_booking public.enum_pemesanan_status_booking NOT NULL DEFAULT 'MENUNGGU',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pemesanan_created_at
  ON public.pemesanan (created_at);

CREATE INDEX IF NOT EXISTS idx_pemesanan_user_id
  ON public.pemesanan (user_id);

CREATE INDEX IF NOT EXISTS idx_pemesanan_status_booking
  ON public.pemesanan (status_booking);

CREATE INDEX IF NOT EXISTS idx_pemesanan_paket_id
  ON public.pemesanan (paket_id);

-- ----------------------------------------------------------------------------
-- Tabel: pembayaran (model Pembayaran)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pembayaran (
  id SERIAL PRIMARY KEY,
  pemesanan_id INTEGER NOT NULL
    REFERENCES public.pemesanan (id) ON DELETE CASCADE ON UPDATE CASCADE,
  status_pembayaran public.enum_pembayaran_status_pembayaran NOT NULL DEFAULT 'BELUM_BAYAR',
  bukti_path VARCHAR(255),
  uploaded_at TIMESTAMP WITH TIME ZONE,
  verified_at TIMESTAMP WITH TIME ZONE,
  diverifikasi_oleh VARCHAR(255),
  midtrans_order_id VARCHAR(255),
  snap_token VARCHAR(255),
  midtrans_transaction_id VARCHAR(255),
  midtrans_payment_type VARCHAR(255),
  midtrans_status VARCHAR(255),
  midtrans_raw JSON,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pembayaran_status
  ON public.pembayaran (status_pembayaran);

CREATE INDEX IF NOT EXISTS idx_pembayaran_verified_at
  ON public.pembayaran (verified_at);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_pembayaran_pemesanan_id
  ON public.pembayaran (pemesanan_id);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_pembayaran_midtrans_order_id
  ON public.pembayaran (midtrans_order_id);

-- ----------------------------------------------------------------------------
-- Row Level Security: aktif di semua tabel, tanpa policy publik.
-- RLS tanpa policy = semua akses anon/authenticated ditolak.
-- Backend memakai role server (pemilik tabel/service_role) yang melewati RLS.
-- ----------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kategori ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.paket ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pemesanan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pembayaran ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Pencabutan hak akses anon/authenticated.
-- Supabase secara default memberi grant ke anon/authenticated; karena aplikasi
-- tidak memakai Supabase Data API dari frontend, seluruh akses itu dicabut.
-- Role backend (postgres/service_role) tidak terpengaruh.
-- ----------------------------------------------------------------------------
REVOKE ALL PRIVILEGES ON TABLE public.users, public.kategori, public.paket, public.pemesanan, public.pembayaran
  FROM anon, authenticated;

REVOKE ALL PRIVILEGES ON SEQUENCE public.users_id_seq, public.kategori_id_seq, public.paket_id_seq, public.pemesanan_id_seq, public.pembayaran_id_seq
  FROM anon, authenticated;

COMMIT;
