# Backend API Website Travel Agent - CV Sahabat Nusantara Sejahtera

Backend RESTful API untuk platform Website Travel Agent CV Sahabat Nusantara Sejahtera. Dibangun menggunakan Express.js, Sequelize ORM, dan PostgreSQL (Supabase) dengan arsitektur berlapis (*layered architecture*).

---

## 🛠️ Stack Teknologi

- **Runtime**: Node.js (v20+)
- **Framework**: Express.js (JavaScript, CommonJS)
- **Database ORM**: Sequelize + `pg` + `pg-hstore` (PostgreSQL Supabase)
- **Otentikasi & Keamanan**: JSON Web Token (`jsonwebtoken`), `bcryptjs`, `cors`, `helmet`, `express-rate-limit`
- **Validasi**: `express-validator`
- **Pembayaran**: Midtrans Snap (`midtrans-client`)
- **File Upload Support**: `multer` (`memoryStorage`) + bucket privat Supabase Storage
- **Konfigurasi**: `dotenv`
- **Dev Tool**: `nodemon`

---

## ⚙️ Konfigurasi Environment (`.env`)

Buat berkas `.env` di *root directory* berdasarkan `.env.example`:

```env
PORT=5000
NODE_ENV=development
CORS_ORIGINS=http://localhost:5173
DATABASE_URL=
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=postgres
DB_NAME_TEST=travel_agent_test
DB_USER=postgres
DB_PASS=
DB_SSL=true
SEED_ADMIN_PASSWORD=
SEED_PEMILIK_PASSWORD=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=bukti-pembayaran
JWT_SECRET=
MIDTRANS_SERVER_KEY=
MIDTRANS_CLIENT_KEY=
MIDTRANS_SIGNATURE_SECRET_KEY=
MIDTRANS_IS_PRODUCTION=false
```

> **Catatan**: `DATABASE_URL` (connection string Supabase) bersifat opsional di lokal; jika kosong, koneksi memakai `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, dan `DB_PASS`. Di Vercel Functions, `DATABASE_URL` wajib memakai **Supabase Transaction pooler** (port `6543`) dan divalidasi saat modul dimuat. Mode tes selalu memakai `DB_*` dan `DB_NAME_TEST` yang dijaga guard.

### Variabel Keamanan

- **`NODE_ENV`**: Gunakan `development` saat pengembangan lokal dan `production` saat deploy. Nilai default jika tidak diisi adalah `development`.
- **`CORS_ORIGINS`**: Daftar origin frontend yang diizinkan, dipisahkan koma (contoh: `https://app.example.com,https://admin.example.com`). Jika kosong saat development, default-nya `http://localhost:5173`. Pada production, isi variabel ini secara eksplisit dengan origin frontend Vercel (mis. `https://<project-frontend>.vercel.app`); origin di luar daftar tidak akan mendapatkan header CORS.
- **`DATABASE_URL`**: Di Vercel wajib memakai Transaction pooler Supabase, mis. `postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres`. Koneksi langsung/session pooler port `5432` ditolak di Vercel Functions. Untuk migrasi/seed lokal boleh memakai koneksi langsung atau Session pooler.
- **`JWT_SECRET`**: Pada `NODE_ENV=production`, server menolak berjalan jika `JWT_SECRET` kosong, masih bernilai default, atau kurang dari 32 karakter.
- **`MIDTRANS_SERVER_KEY`**, **`MIDTRANS_CLIENT_KEY`**, **`MIDTRANS_SIGNATURE_SECRET_KEY`**: Wajib diisi. Server menolak startup dengan pesan jelas jika salah satu kosong. Kunci tidak pernah ditampilkan pada log maupun respons API. Pada formula signature standar Midtrans, `MIDTRANS_SIGNATURE_SECRET_KEY` diisi dengan Server Key Midtrans Anda.
- **`MIDTRANS_IS_PRODUCTION`**: `false` untuk sandbox (default) dan `true` untuk production.
- **`SUPABASE_URL`**, **`SUPABASE_SERVICE_ROLE_KEY`**, **`SUPABASE_STORAGE_BUCKET`**: Dipakai server untuk mengunggah/mengunduh bukti pembayaran pada bucket privat Supabase Storage. Service Role Key hanya boleh berada di environment backend, tidak pernah di frontend.

### Penyiapan Skema Database

**Lokal/pengembangan** (sekali jalan, hanya untuk database non-production):

```bash
npm run db:setup
```

Script `scripts/setup-database.js` menyinkronkan seluruh tabel, relasi, indeks, serta mengaktifkan RLS (`ENABLE ROW LEVEL SECURITY`) pada tabel `users`, `kategori`, `paket`, `pemesanan`, dan `pembayaran`. Script ini tidak dijalankan saat startup server maupun di Vercel Functions. Opsi `force`/`alter` ditolak saat `NODE_ENV=production` atau di Vercel.

**Supabase production** (setelah direview, jalankan manual di Supabase SQL Editor):

```text
migrations/002_supabase_schema_rls.sql
```

File tersebut idempotent, tidak menghapus data, mencocokkan tabel/kolom dengan model Sequelize, mengaktifkan RLS di semua tabel **tanpa policy publik**, serta mencabut seluruh hak akses `anon`/`authenticated` pada tabel dan sequence. Backend mengakses database dengan kredensial server (`postgres`/`service_role`) yang melewati RLS. Frontend tetap memakai Express API, bukan Supabase Data API.

Langkah lainnya:

1. Siapkan project Supabase PostgreSQL dan isi environment database.
2. Buat bucket Supabase Storage bersifat **privat** (default nama `bukti-pembayaran`) lalu isi `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, dan `SUPABASE_STORAGE_BUCKET`.
3. Opsional untuk mengisi akun awal, kategori, dan paket bawaan. Isi `SEED_ADMIN_PASSWORD` dan `SEED_PEMILIK_PASSWORD` (masing-masing minimal 12 karakter) terlebih dahulu:

   ```bash
   npm run seed:init
   ```

> Validasi `JWT_SECRET` dan konfigurasi Midtrans dijalankan saat modul server dimuat, sehingga tetap berlaku di Vercel Functions.

> Jika tabel `pembayaran` sudah ada sebelum kolom Midtrans tersedia, jalankan file `migrations/001_midtrans.sql` (mis. `psql "$DATABASE_URL" -f migrations/001_midtrans.sql`). Instalasi baru tidak memerlukannya karena skema sudah membuat kolom `midtrans_*` dan indeks uniknya.

### Deploy Vercel (Dua Project)

- **Project backend**: Root Directory = root repo. Vercel mendeteksi `server.js` sebagai Express app. Isi environment variable backend di dashboard Vercel (jangan commit ke Git): `NODE_ENV=production`, `DATABASE_URL` (Transaction pooler port `6543`), `CORS_ORIGINS=https://<project-frontend>.vercel.app`, `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SIGNATURE_SECRET_KEY`, `MIDTRANS_IS_PRODUCTION`. `SEED_ADMIN_PASSWORD` dan `SEED_PEMILIK_PASSWORD` hanya diperlukan saat menjalankan seeder, bukan untuk runtime.
- **Project frontend**: Root Directory = `frontend`. Build Command = `npm run build`, Output Directory = `dist`. Isi `VITE_API_URL=https://<project-backend>.vercel.app/api`, `VITE_MIDTRANS_IS_PRODUCTION`, dan `VITE_MIDTRANS_CLIENT_KEY` di dashboard Vercel. `frontend/vercel.json` sudah menangani SPA rewrite. Build production akan gagal dengan pesan jelas jika `VITE_API_URL` kosong.
- Setelah URL frontend diketahui, perbarui `CORS_ORIGINS` backend dan redeploy backend. Untuk preview deployment Vercel, tambahkan URL preview yang memang ingin diizinkan ke `CORS_ORIGINS` (origin dicocokkan persis, bukan wildcard).
- Upload bukti pembayaran diproses di memori (`multer.memoryStorage()`) lalu disimpan ke Supabase Storage, tanpa menulis ke folder project. Batas ukuran file 2 MB, aman di bawah batas body request Vercel Function (4,5 MB).

### Pembatasan Permintaan (Rate Limit)

- **`POST /api/auth/login`** dan **`POST /api/auth/register`**: maksimal **10 request per 15 menit per IP**. Jika terlampaui, server mengembalikan `429 Too Many Requests`.
- **Seluruh `/api`**: maksimal **300 request per 15 menit per IP**.
- **`POST /api/pembayaran/midtrans/notifikasi`**: dikecualikan dari rate limit agar notifikasi/retry dari Midtrans tidak terblokir.

Respons rate limit tetap memakai format JSON `{ "sukses": false, "pesan": "..." }`.

---

## 👥 Akun Awal (Seeder Awal)

Setelah menjalankan `npm run seed:init`, sistem membuat akun default berikut jika belum ada. Kata sandi diambil dari environment variable dan wajib diisi minimal 12 karakter:

| Role | Nama Lengkap | Email | Kata Sandi | No. Telepon |
| :--- | :--- | :--- | :--- | :--- |
| **ADMIN** | Administrator Sahabat Wisata | `admin@sahabatwisata.com` | `SEED_ADMIN_PASSWORD` | `081234567890` |
| **PEMILIK** | Pemilik CV Sahabat Nusantara Sejahtera | `pemilik@sahabatwisata.com` | `SEED_PEMILIK_PASSWORD` | `081234567899` |

### Kategori & Paket Awal
- **14 Kategori**: MICE, Pelatihan (Education Channel), Seminar, Kunjungan Kerja, Gathering & Outbound, Family Gathering, Study Tour & Kunjungan Industri, Gala Dinner, Kokurikuler, Paket Wisata Keluarga, Paket Wisata Luar Negeri, Tiket Pesawat, Tiket Kereta, Sewa Bus Pariwisata.
- **6 Paket Pelatihan (Education Channel)** (satuan "per orang"):
  1. *3 Soft Drink* - Rp 50.000
  2. *Aneka Kopi* - Rp 20.000
  3. *Tradisional* - Rp 10.000
  4. *Western* - Rp 75.000
  5. *Pariwisata* - Rp 50.000
  6. *Kerajinan* - Rp 50.000

---

## 🚀 Cara Menjalankan Server & Data Demo

1. **Instal Dependensi**:
   ```bash
   npm install
   ```

2. **Jalankan Mode Pengembangan (Development)**:
   ```bash
   npm run dev
   ```

3. **Jalankan Mode Produksi**:
   ```bash
   npm start
   ```

4. **Kelola Data Demo Pengujian**:
   - **Buat Data Demo (40 Pemesanan, Campuran Status, Rentang 3 Bulan)**:
     ```bash
     npm run seed:demo
     ```
     *Aman dijalankan berulang kali (idempotent, tidak menggandakan data). Seluruh akun demo bertanda domain `@demo.local`.*
   - **Hapus Data Demo Bersih**:
     ```bash
     npm run unseed:demo
     ```
     *Menghapus pemesanan, pembayaran, dan akun demo `@demo.local` tanpa menyentuh akun admin, pemilik, pelanggan asli, dan paket asli.*

5. **Menjalankan Pengujian Otomatis (Jest + Supertest)**:
   ```bash
   npm test
   ```
   - Tes berjalan pada mode `NODE_ENV=test` dan memakai database PostgreSQL terpisah (`DB_NAME_TEST`, default `travel_agent_test`) sehingga database utama tidak tersentuh. Siapkan database tes khusus (bukan database production).
   - Server menolak menjalankan tes jika nama database tes tidak berpola database tes (mis. diset ke `travel_agent`).
   - `midtrans-client` di-mock pada suite Midtrans sehingga tidak melakukan request jaringan ke Midtrans.
   - Sebelum setiap suite integrasi, tabel database tes dikosongkan dan diisi ulang dengan data minimum (1 admin, 1 pemilik, 1 pelanggan, 1 kategori, 1 paket).

6. **Menjalankan Skrip Verifikasi Terminal Lama**:
   > Pastikan `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, dan `MIDTRANS_SIGNATURE_SECRET_KEY` sudah diisi karena konfigurasi divalidasi saat modul server dimuat. Skrip pengujian di bawah menulis data ke database, jadi jalankan hanya pada database pengembangan.
   ```bash
   # Verifikasi Tahap 1 (Auth, Paket, Kategori, Seeder)
   node test-verification.js

   # Verifikasi Tahap 2 (Metode Pembayaran, Pemesanan, Upload Bukti, Staf Booking, Verifikasi Admin)
   node test-tahap2.js

   # Verifikasi Tahap 3 (Riwayat Staf, Statistik Aliran Keuangan Pemilik, Dashboard)
   node test-tahap3.js
   ```

---

## 📡 Daftar Lengkap Endpoint API

Sesuai aturan arsitektur, seluruh rute hanya menggunakan metode **GET** dan **POST** dengan format respon JSON konsisten:
- Sukses: `{ "sukses": true, "pesan": "...", "data": ... }`
- Error: `{ "sukses": false, "pesan": "..." }`

---

### 1. Autentikasi (`/api/auth`)

#### `POST /api/auth/register`
- **Akses**: Publik
- **Keterangan**: Mendaftarkan akun pelanggan baru (role selalu diatur sebagai `PELANGGAN`).

#### `POST /api/auth/login`
- **Akses**: Publik
- **Keterangan**: Otentikasi pengguna, menghasilkan token JWT dan mengembalikan role.

---

### 2. Publik Tanpa Login

#### `GET /api/kategori`
- **Akses**: Publik
- **Keterangan**: Mengambil daftar seluruh kategori layanan.

#### `GET /api/paket`
- **Akses**: Publik
- **Query Params**: `?kategoriId=<id>` (opsional)
- **Keterangan**: Mengambil daftar paket wisata / pelatihan beserta data kategorinya.

#### `GET /api/paket/:id`
- **Akses**: Publik
- **Keterangan**: Mengambil informasi detail satu paket berdasarkan ID.

#### `GET /api/metode-pembayaran`
- **Akses**: Publik
- **Keterangan**: Mengambil daftar metode pembayaran yang tersedia. Saat ini hanya mengembalikan satu metode, yaitu `MIDTRANS` (Midtrans Snap). Data rekening/QRIS dummy sudah dihapus; pesanan lama dengan kode metode lain tetap dapat dibaca.

---

### 3. Pemesanan Pelanggan (`/api/pemesanan`)
*Memerlukan header:* `Authorization: Bearer <TOKEN_PELANGGAN>`

#### `POST /api/pemesanan`
- **Akses**: Pelanggan (Role `PELANGGAN`)
- **Keterangan**: Membuat pemesanan paket baru. Total biaya dihitung di server (`harga x jumlah_peserta`). Kode pemesanan otomatis dibuat dengan format `TRV-YYYYMMDD-XXXX`.
- **Body JSON**:
  ```json
  {
    "paket_id": 2,
    "jumlah_peserta": 10,
    "tanggal_kegiatan": "2026-11-20",
    "catatan": "Permintaan baris depan",
    "metode_pembayaran": "MIDTRANS"
  }
  ```

#### `GET /api/pemesanan/saya`
- **Akses**: Pelanggan (Role `PELANGGAN`)
- **Query Params**: `?status_pembayaran=&page=&limit=` (opsional)
- **Keterangan**: Mengambil riwayat pemesanan milik sendiri, urut terbaru.

#### `GET /api/pemesanan/:id`
- **Akses**: Pelanggan (Role `PELANGGAN`)
- **Keterangan**: Mengambil detail pemesanan milik sendiri. Jika milik pengguna lain, dikembalikan status `404 Not Found`.

---

### 4. Pembayaran (`/api/pembayaran`)

#### `POST /api/pembayaran/:pemesananId/midtrans`
- **Akses**: Pelanggan Pemilik Pemesanan (Role `PELANGGAN`)
- **Keterangan**: Membuat transaksi Midtrans Snap. Hanya berlaku jika status pembayaran `BELUM_BAYAR` atau `DITOLAK` dan status booking `MENUNGGU`. Jika masih ada token pending yang belum kedaluwarsa, token yang sama dikembalikan. `order_id` dibuat unik dengan suffix percobaan, misalnya `TRV-20261209-AB12-2`.
- **Respons**:
  ```json
  {
    "sukses": true,
    "pesan": "Transaksi Midtrans berhasil dibuat.",
    "data": {
      "token": "snap-token",
      "redirect_url": "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token",
      "client_key": "SB-Mid-client-..."
    }
  }
  ```

#### `POST /api/pembayaran/midtrans/notifikasi`
- **Akses**: Publik (tanpa JWT, dikecualikan dari rate limit)
- **Keterangan**: Menerima notifikasi HTTP dari Midtrans. Signature diverifikasi dengan `SHA512(order_id + status_code + gross_amount + MIDTRANS_SIGNATURE_SECRET_KEY)`. Jika signature tidak cocok, respons `403` dan data tidak diubah. Nominal harus sama dengan `total_biaya`; jika berbeda, respons `400`. Notifikasi valid selalu dibalas `200` agar Midtrans tidak mengulang tanpa henti.
- **Pemetaan status**:
  - `settlement`, atau `capture` dengan `fraud_status=accept` → pembayaran `LUNAS`; booking `MENUNGGU` otomatis menjadi `DIKONFIRMASI`.
  - `pending` → pembayaran tetap `BELUM_BAYAR`.
  - `deny`, `cancel`, `expire`, `failure` → pembayaran `DITOLAK` (pelanggan boleh membuat transaksi baru).
  - Status `LUNAS` tidak pernah diturunkan oleh notifikasi berulang/terlambat.
- **Contoh cURL dengan signature dihitung manual**:
  ```bash
  ORDER_ID="TRV-20261209-AB12-2"
  STATUS_CODE="200"
  GROSS_AMOUNT="100000.00"
  SIGNATURE=$(node -e "const crypto=require('crypto'); console.log(crypto.createHash('sha512').update(process.argv[1]+process.argv[2]+process.argv[3]+process.argv[4]).digest('hex'))" "$ORDER_ID" "$STATUS_CODE" "$GROSS_AMOUNT" "$MIDTRANS_SIGNATURE_SECRET_KEY")

  curl -X POST http://localhost:5000/api/pembayaran/midtrans/notifikasi \
    -H "Content-Type: application/json" \
    -d "{\"order_id\":\"$ORDER_ID\",\"status_code\":\"$STATUS_CODE\",\"gross_amount\":\"$GROSS_AMOUNT\",\"signature_key\":\"$SIGNATURE\",\"transaction_status\":\"settlement\",\"transaction_id\":\"midtrans-test-1\",\"payment_type\":\"bank_transfer\",\"fraud_status\":\"accept\"}"
  ```

#### `POST /api/pembayaran/:pemesananId/midtrans/sinkron`
- **Akses**: Pelanggan Pemilik Pemesanan (Role `PELANGGAN`)
- **Keterangan**: Mengambil status terbaru langsung dari Midtrans berdasarkan `midtrans_order_id` terakhir, lalu menerapkan pemetaan status yang sama. Berguna sebagai cadangan jika notifikasi terlambat datang.

#### `POST /api/pembayaran/:pemesananId/bukti` (manual/legacy)
- **Akses**: Pelanggan Pemilik Pemesanan (Role `PELANGGAN`)
- **Format**: `multipart/form-data`, field: `"bukti"`
- **Keterangan**: Mengunggah file bukti pembayaran manual (format JPG, JPEG, PNG, PDF; maks 2 MB). File diproses di memori (`multer.memoryStorage()`) lalu disimpan ke bucket privat Supabase Storage. Hanya dapat dilakukan saat status pembayaran `BELUM_BAYAR` atau `DITOLAK`. Jika unggah ulang, objek bukti lama dihapus dari bucket. Kontrak endpoint (field `"bukti"`, format respons, dan hak akses) tetap sama; alur utama sekarang memakai Midtrans.

#### `GET /api/pembayaran/:pemesananId/bukti`
- **Akses**: Pelanggan Pemilik Pemesanan, `ADMIN`, dan `PEMILIK`
- **Keterangan**: Mengunduh file bukti pembayaran dari bucket privat Supabase Storage lalu mengirimkannya secara aman melalui server (khusus pesanan manual/legacy).

---

### 5. Riwayat Pemesanan & Pembayaran Staf (`/api/riwayat`)
*Memerlukan header:* `Authorization: Bearer <TOKEN_STAF>`

#### `GET /api/riwayat`
- **Akses**: `ADMIN` dan `PEMILIK` (Role `PELANGGAN` ditolak `403 Forbidden`)
- **Query Params**:
  - `?status_pembayaran=` (`BELUM_BAYAR`, `SEDANG_DIKONFIRMASI`, `LUNAS`, `DITOLAK`)
  - `?status_booking=` (`MENUNGGU`, `DIKONFIRMASI`, `SELESAI`, `DIBATALKAN`)
  - `?dari=YYYY-MM-DD` & `?sampai=YYYY-MM-DD` (rentang tanggal pemesanan dibuat)
  - `?q=` (kata kunci pencarian kode booking atau nama pelanggan)
  - `?page=` (default 1) & `?limit=` (default 10, maks 50)
- **Keterangan**: Mengambil daftar seluruh riwayat pemesanan beserta status pembayarannya. Jika filter tidak menghasilkan data, mengembalikan `data: []` dengan pesan `"Histori masih kosong"`.

#### `GET /api/riwayat/:id`
- **Akses**: `ADMIN` dan `PEMILIK`
- **Keterangan**: Mengambil detail riwayat pemesanan beserta data pelanggan, paket, rincian pembayaran, nama admin verifikator, dan tautan bukti pembayaran.

---

### 6. Statistik Aliran Keuangan Khusus Pemilik (`/api/pemilik`)
*Memerlukan header:* `Authorization: Bearer <TOKEN_PEMILIK>`

#### `GET /api/pemilik/statistik`
- **Akses**: Khusus `PEMILIK` (`ADMIN` dan `PELANGGAN` ditolak `403 Forbidden`)
- **Query Params**:
  - `?periode=`: `bulan_ini` (default), `bulan_lalu`, `tiga_bulan`, `tahun_ini`, atau `kustom`.
  - `?dari=` & `?sampai=`: wajib diisi format `YYYY-MM-DD` jika `periode=kustom` (maksimal rentang 366 hari, dari tidak boleh setelah sampai).
  - `?interval=`: `harian` atau `bulanan`. (Default: otomatis disesuaikan dengan panjang periode).
- **Aturan Perhitungan**: Pendapatan hanya dihitung dari pembayaran berstatus `LUNAS` yang dikelompokkan berdasarkan `verified_at` dalam zona waktu Asia/Jakarta (+07:00). Menggunakan query agregasi basis data (`GROUP BY`).

#### Contoh Respon `GET /api/pemilik/statistik`:
```json
{
  "sukses": true,
  "pesan": "Statistik keuangan berhasil diambil.",
  "data": {
    "periode": {
      "dari": "2026-11-01",
      "sampai": "2026-11-30",
      "interval": "harian"
    },
    "ringkasan": {
      "total_pendapatan": 9405000,
      "jumlah_transaksi_lunas": 26,
      "rata_rata_nilai_transaksi": 361731,
      "jumlah_pemesanan_dibuat": 40,
      "nilai_menunggu_konfirmasi": 1250000,
      "jumlah_ditolak": 4
    },
    "grafik": [
      { "label": "2026-11-01", "pendapatan": 0, "jumlah_transaksi": 0 },
      { "label": "2026-11-02", "pendapatan": 450000, "jumlah_transaksi": 2 },
      { "label": "2026-11-03", "pendapatan": 200000, "jumlah_transaksi": 1 },
      "...seluruh 30 hari terisi urut tanpa bolong (siap pakai Recharts)..."
    ],
    "per_kategori": [
      {
        "kategori": "Pelatihan (Education Channel)",
        "pendapatan": 7555000,
        "jumlah_transaksi": 21
      },
      {
        "kategori": "MICE",
        "pendapatan": 1850000,
        "jumlah_transaksi": 5
      }
    ],
    "paket_terlaris": [
      {
        "nama_paket": "Western",
        "jumlah_transaksi": 7,
        "pendapatan": 2625000
      },
      {
        "nama_paket": "3 Soft Drink",
        "jumlah_transaksi": 6,
        "pendapatan": 1800000
      },
      {
        "nama_paket": "Pariwisata",
        "jumlah_transaksi": 5,
        "pendapatan": 1500000
      }
    ]
  }
}
```

#### `GET /api/pemilik/dashboard`
- **Akses**: Khusus `PEMILIK`
- **Keterangan**: Mengambil ringkasan data metrik eksekutif bulan ini (total pendapatan bulan ini, jumlah transaksi lunas bulan ini, jumlah pembayaran menunggu konfirmasi, jumlah pemesanan hari ini).

---

### 7. Manajemen Staf & Booking (`/api/admin`)
*Memerlukan header:* `Authorization: Bearer <TOKEN_STAF>`

#### `GET /api/admin/dashboard`
- **Akses**: Khusus `ADMIN`
- **Keterangan**: Mengambil ringkasan operasional harian (jumlah menunggu verifikasi, jumlah booking menunggu, jumlah pemesanan hari ini, jumlah paket tersedia).

#### `GET /api/admin/booking`
- **Akses**: `ADMIN` dan `PEMILIK`
- **Query Params**: `?status=&q=&page=&limit=`
- **Keterangan**: Mengambil seluruh daftar booking dengan fitur filter status, pencarian (kode / nama pelanggan), dan pagination.

#### `GET /api/admin/booking/:id`
- **Akses**: `ADMIN` dan `PEMILIK`
- **Keterangan**: Detail booking lengkap beserta informasi pemesan, paket, dan status pembayaran.

#### `POST /api/admin/booking/:id/status`
- **Akses**: Khusus `ADMIN` (`PEMILIK` ditolak `403 Forbidden`)
- **Body JSON**: `{ "status_booking": "DIKONFIRMASI" }`

#### `POST /api/admin/pembayaran/:id/verifikasi`
- **Akses**: Khusus `ADMIN` (`PEMILIK` ditolak `403 Forbidden`)
- **Body JSON**: `{ "status": "LUNAS", "catatan": "Transfer valid" }`
- **Keterangan**: Memverifikasi pembayaran berstatus `SEDANG_DIKONFIRMASI` menjadi `LUNAS` atau `DITOLAK`. Jika `LUNAS`, status booking yang masih `MENUNGGU` otomatis diubah menjadi `DIKONFIRMASI`. Dilakukan dalam satu transaksi basis data.

#### `POST /api/admin/paket` & `POST /api/admin/paket/:id/update`
- **Akses**: Khusus `ADMIN`
- **Keterangan**: Menambah dan memperbarui paket wisata.

---

## 🧪 Hasil Pengujian & Verifikasi Terminal

Seluruh kriteria Tahap 1, Tahap 2, dan Tahap 3 berhasil diverifikasi 100% menggunakan skrip otomatis:
- `node test-verification.js` (Tahap 1: Auth, Kategori, Paket, Seeder)
- `node test-tahap2.js` (Tahap 2: Pemesanan, Upload Bukti, Staf Booking, Verifikasi Admin)
- `node test-tahap3.js` (Tahap 3: Riwayat Staf, Statistik Aliran Keuangan Pemilik, Dashboard)
