# Frontend Sahabat Wisata Purwokerto

Frontend React 18 + Vite + Tailwind CSS + React Router v6 untuk platform travel agent CV Sahabat Nusantara Sejahtera.

## Cara Menjalankan

1. Jalankan backend terlebih dahulu dari folder root proyek:

   ```bash
   npm install
   npm run dev
   ```

   Backend berjalan di `http://localhost:5000` dan otomatis menyiapkan database serta seeder.

2. Jalankan frontend dari folder `frontend/`:

   ```bash
   npm install
   npm run dev
   ```

   Buka `http://localhost:5173`.

3. Build produksi:

   ```bash
   npm run build
   ```

## Konfigurasi Environment

Untuk pengembangan lokal, buat file `.env` di folder `frontend/` berdasarkan `.env.example`:

```env
VITE_API_URL=http://localhost:5000/api
VITE_MIDTRANS_IS_PRODUCTION=false
VITE_MIDTRANS_CLIENT_KEY=
```

`VITE_API_URL` adalah alamat dasar API backend dan wajib diisi lewat environment variable. Garis miring di akhir URL dinormalisasi otomatis. Saat deploy sebagai dua project Vercel terpisah, isi `VITE_API_URL` di project frontend dengan URL publik backend ditambah `/api` (misalnya `https://nama-backend.vercel.app/api`), lalu build ulang frontend. Build production (`npm run build`) akan gagal dengan pesan jelas jika `VITE_API_URL` kosong. Di backend, daftarkan origin frontend Vercel tersebut pada `CORS_ORIGINS` (origin dicocokkan persis).

Frontend **tidak** memakai Supabase client atau variabel `VITE_SUPABASE_*`; seluruh data katalog dan transaksi tetap diakses lewat Express API. Jangan menaruh service role key, JWT secret, atau password database di environment frontend.

## Akun Seeder

| Role    | Email                     | Kata Sandi            |
| :------ | :------------------------ | :-------------------- |
| ADMIN   | admin@sahabatwisata.com   | `SEED_ADMIN_PASSWORD` |
| PEMILIK | pemilik@sahabatwisata.com | `SEED_PEMILIK_PASSWORD` |

Kata sandi akun seeder diisi melalui environment variable backend `SEED_ADMIN_PASSWORD` dan `SEED_PEMILIK_PASSWORD` (masing-masing minimal 12 karakter) sebelum menjalankan `npm run seed:init`.

Akun PELANGGAN dibuat melalui tombol "Masuk / Daftar" di navbar.

## Route dan Guard

| Route                    | Halaman                     | Guard                                      |
| :----------------------- | :-------------------------- | :----------------------------------------- |
| `/`                      | Home                        | Publik                                     |
| `/paket/:id`             | PackageDetail               | Publik                                     |
| `/staf/login`            | StaffLogin                  | Publik                                     |
| `/pesan/:paketId`        | BookingForm                 | RequirePelanggan                           |
| `/pembayaran/:pemesananId` | PaymentPage               | RequirePelanggan                           |
| `/histori`               | HistoryPage                 | RequirePelanggan                           |
| `/histori/:id`           | HistoryDetailPage           | RequirePelanggan                           |
| `/admin`                 | AdminDashboard              | RequireStaff (`ADMIN` saja)                |
| `/admin/booking`         | StaffBookingList            | RequireStaff (`ADMIN` saja)                |
| `/admin/booking/:id`     | StaffBookingDetail          | RequireStaff (`ADMIN` saja)                |
| `/admin/paket`           | AdminPaket                  | RequireStaff (`ADMIN` saja)                |
| `/pemilik`               | PemilikDashboard            | RequireStaff (`PEMILIK` saja)              |
| `/pemilik/statistik`     | PemilikStatistik            | RequireStaff (`PEMILIK` saja)              |
| `/pemilik/booking`       | StaffBookingList            | RequireStaff (`PEMILIK` saja)              |
| `/pemilik/booking/:id`   | StaffBookingDetail          | RequireStaff (`PEMILIK` saja)              |
| `*`                      | NotFound                    | Publik                                     |

Area staf memakai `StaffLayout` (sidebar, header, menu sesuai role). Admin dapat mengubah status booking, memverifikasi pembayaran, dan mengelola paket. Pemilik hanya dapat melihat booking dan statistik (mode baca saja).

Perilaku guard:

- **RequirePelanggan**: belum login → buka modal auth lalu ke `/`; ADMIN → `/admin`; PEMILIK → `/pemilik`.
- **RequireStaff**: belum login → `/staf/login`; PELANGGAN → `/`; role staf yang tidak diizinkan → area miliknya sendiri.

## Penanganan Sesi

- Token JWT disimpan di `localStorage` dan disisipkan otomatis oleh `axiosInstance`.
- Respons `401` memicu event `auth:unauthorized`; aplikasi menghapus sesi, menampilkan toast, lalu mengarahkan pengunjung ke `/` (dengan modal login) atau staf ke `/staf/login`.
