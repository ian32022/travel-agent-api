# LAPORAN KESELURUHAN PROGRAM

## Travel Agent API & Web App — CV Sahabat Nusantara Sejahtera

| Item | Keterangan |
| :--- | :--- |
| **Nama program** | Travel Agent API / Sahabat Wisata Purwokerto |
| **Pemilik produk** | CV Sahabat Nusantara Sejahtera |
| **Direktori** | `D:\cv.sahabat.wisata.v.Java\travel-agent-api` |
| **Tanggal laporan** | 9 Desember 2026 |
| **Metode audit** | Pembacaan kode statis (backend, frontend, seeder, skrip uji), pemeriksaan struktur dan konfigurasi, `node --check` terhadap 38 berkas JavaScript backend |
| **Batas audit** | Skrip pengujian integrasi tidak dijalankan ulang karena membutuhkan MySQL aktif dan akan menulis data ke database |

---

## 1. Ringkasan Eksekutif

Program ini adalah aplikasi web travel agent dengan dua bagian utama:

1. **Backend REST API** berbasis **Node.js + Express.js + Sequelize + MySQL**.
2. **Frontend React** berbasis **React 18 + Vite + Tailwind CSS**.

Fitur inti yang sudah tersedia:

- Registrasi dan login pelanggan dengan JWT.
- Katalog kategori dan paket wisata/pelatihan.
- Pemesanan paket dengan perhitungan biaya di sisi server.
- Instruksi pembayaran dan unggah bukti transfer.
- Verifikasi pembayaran oleh admin.
- Riwayat pemesanan pelanggan.
- Manajemen booking dan paket oleh admin.
- Statistik keuangan dan dashboard khusus pemilik.
- Seeder akun awal, kategori, paket, serta data demo 40 pemesanan.

**Status keseluruhan:** aplikasi sudah berada pada tahap **MVP/prototipe lanjutan yang berjalan**, dengan alur pelanggan yang lengkap. Namun **belum siap digunakan di produksi** tanpa perbaikan pada beberapa area: antarmuka staf/pemilik yang masih placeholder, data pembayaran QRIS yang masih dummy, penguatan keamanan, migrasi database, dan perbaikan bug pada seeder demo.

### Penilaian indikatif kesiapan

| Area | Status | Catatan |
| :--- | :--- | :--- |
| Backend fitur inti | **Siap MVP** | 22 endpoint API, RBAC, transaksi database |
| Frontend pelanggan | **Siap MVP** | Alur katalog → booking → pembayaran → histori |
| Frontend staf/pemilik | **Belum** | Hanya halaman placeholder |
| Pembayaran | **Sebagian** | Transfer manual + bukti; QRIS belum dapat dipindai |
| Keamanan | **Perlu penguatan** | CORS terbuka, belum ada rate limit/helmet |
| Pengujian | **Cukup** | Skrip integrasi tersedia, belum ada unit test/CI |
| Deployment | **Belum** | Belum ada Docker/CI, konfigurasi masih manual |

---

## 2. Tujuan dan Ruang Lingkup

### 2.1 Tujuan

Menyediakan platform pemesanan paket perjalanan dan pelatihan yang memungkinkan:

- Pelanggan melihat paket, memesan, membayar, dan memantau status pesanan.
- Admin mengelola paket, memantau booking, dan memverifikasi pembayaran.
- Pemilik memantau kinerja keuangan dan operasional tanpa mengubah data transaksi.

### 2.2 Ruang lingkup

- **Publik:** katalog kategori, paket, detail paket, metode pembayaran.
- **Pelanggan:** registrasi, login, pemesanan, unggah bukti, histori, detail histori.
- **Admin:** dashboard operasional, manajemen paket, daftar/detail booking, ubah status booking, verifikasi pembayaran.
- **Pemilik:** dashboard eksekutif, statistik aliran keuangan, daftar/detail booking (read-only).

---

## 3. Stack Teknologi dan Arsitektur

### 3.1 Teknologi

| Lapisan | Teknologi |
| :--- | :--- |
| Runtime | Node.js 20+ |
| Framework backend | Express.js 4 (CommonJS) |
| ORM / Database | Sequelize 6 + `mysql2`, MySQL |
| Autentikasi | JSON Web Token (`jsonwebtoken`), `bcryptjs` |
| Validasi | `express-validator` |
| Upload file | `multer` (disk storage) |
| Konfigurasi | `dotenv` |
| Frontend | React 18, React Router 6, Axios, Vite 5, Tailwind CSS 3 |
| Utilitas | `cors`, `nodemon` (dev) |

### 3.2 Pola arsitektur

Aplikasi menggunakan **layered architecture**:

```text
React Client
    │  Axios + JWT Bearer
    ▼
Express Routes
    │
    ▼
Middleware: authenticateToken → authorizeRoles → validate → upload
    │
    ▼
Controllers (logika bisnis)
    │
    ▼
Sequelize Models / Raw SQL
    │
    ▼
MySQL
```

Prinsip yang diterapkan:

- Rute hanya menggunakan **GET** dan **POST**.
- Respons JSON konsisten:
  - Sukses: `{ "sukses": true, "pesan": "...", "data": ... }`
  - Gagal: `{ "sukses": false, "pesan": "..." }`
- Perhitungan total biaya dilakukan di server, bukan di client.
- Operasi kritis (buat pemesanan, verifikasi pembayaran, unseed demo) menggunakan transaksi database.
- Otorisasi berbasis peran diperiksa di middleware dan/atau rute.

### 3.3 Struktur direktori

```text
travel-agent-api/
├── config/
│   ├── database.js              # Koneksi Sequelize + auto-create database
│   └── metodePembayaran.js      # Daftar metode pembayaran (masih placeholder)
├── controllers/                 # 9 controller logika bisnis
├── middlewares/
│   ├── auth.js                  # authenticateToken & authorizeRoles
│   ├── upload.js                # Multer + validasi file
│   └── validate.js              # Formatter error express-validator
├── models/                      # 5 model Sequelize + relasi
├── routes/                      # 10 berkas rute
├── seeders/
│   ├── initSeeder.js            # Akun awal, kategori, paket
│   ├── demoSeeder.js            # Data demo 40 pemesanan
│   └── demoUnseeder.js          # Pembersih data demo
├── uploads/bukti/               # Penyimpanan fisik bukti pembayaran
├── utils/dateHelper.js          # Helper periode & zona waktu WIB
├── frontend/                    # Aplikasi React + Vite
├── server.js                    # Entry point backend
├── test-verification.js         # Uji Tahap 1
├── test-tahap2.js               # Uji Tahap 2
├── test-tahap3.js               # Uji Tahap 3
└── README.md                    # Dokumentasi utama
```

### 3.4 Entry point backend

`server.js` melakukan urutan berikut:

1. Memuat `.env`.
2. Mengaktifkan `cors()`, `express.json()`, dan `express.urlencoded()`.
3. Menyediakan `GET /` sebagai health check.
4. Memasang seluruh rute di `/api`.
5. Menangani 404 dan error global.
6. Saat dijalankan:
   - `ensureDatabaseExists()` — membuat database jika belum ada.
   - `sequelize.authenticate()` — menguji koneksi.
   - `sequelize.sync()` — menyinkronkan tabel.
   - `seedDatabase()` — mengisi data awal.
   - `app.listen(PORT)` — menjalankan server.

---

## 4. Model Data dan Relasi

### 4.1 Daftar model

| Model | Tabel | Field penting | Catatan |
| :--- | :--- | :--- | :--- |
| `User` | `users` | `id`, `nama_lengkap`, `email` (unique), `no_telepon`, `password_hash`, `role` | Role: `PELANGGAN`, `ADMIN`, `PEMILIK` |
| `Kategori` | `kategori` | `id`, `nama` | 14 kategori awal |
| `Paket` | `paket` | `id`, `kategori_id`, `nama`, `deskripsi`, `harga`, `satuan`, `fasilitas`, `tersedia` | Harga `DECIMAL(12,2)`, boleh `NULL` (hubungi kami) |
| `Pemesanan` | `pemesanan` | `id`, `kode` (unique), `user_id`, `paket_id`, `jumlah_peserta`, `tanggal_kegiatan`, `catatan`, `metode_pembayaran`, `total_biaya`, `status_booking` | Status booking: `MENUNGGU`, `DIKONFIRMASI`, `SELESAI`, `DIBATALKAN` |
| `Pembayaran` | `pembayaran` | `id`, `pemesanan_id`, `status_pembayaran`, `bukti_path`, `uploaded_at`, `verified_at`, `diverifikasi_oleh` | Status: `BELUM_BAYAR`, `SEDANG_DIKONFIRMASI`, `LUNAS`, `DITOLAK` |

### 4.2 Relasi

```text
Kategori 1 ──── N Paket
User     1 ──── N Pemesanan
Paket    1 ──── N Pemesanan
Pemesanan 1 ─── 1 Pembayaran
```

Implementasi relasi ada di `models/index.js`:

- `Kategori.hasMany(Paket, { as: 'paket' })`
- `Paket.belongsTo(Kategori, { as: 'kategori' })`
- `User.hasMany(Pemesanan, { as: 'pemesanan' })`
- `Pemesanan.belongsTo(User, { as: 'user' })`
- `Paket.hasMany(Pemesanan, { as: 'pemesanan' })`
- `Pemesanan.belongsTo(Paket, { as: 'paket' })`
- `Pemesanan.hasOne(Pembayaran, { as: 'pembayaran' })`
- `Pembayaran.belongsTo(Pemesanan, { as: 'pemesanan' })`

### 4.3 Index database

| Tabel | Index |
| :--- | :--- |
| `pemesanan` | `created_at`, `user_id`, `status_booking`, `paket_id` |
| `pembayaran` | `status_pembayaran`, `verified_at`, `pemesanan_id` |
| `users` | `email` (unique) |

### 4.4 Zona waktu dan timestamp

- Sequelize dikonfigurasi dengan `timezone: '+07:00'`.
- `define.timestamps = true` dan `underscored = true`, sehingga kolom fisik menjadi `created_at` dan `updated_at`.
- Helper `getWIBNow()` digunakan untuk kalkulasi periode statistik dalam WIB.

---

## 5. Alur Bisnis Utama

### 5.1 Alur pelanggan

```text
Buka katalog
   │
   ├─ Belum login → klik "Pesan" → modal login/register
   │
   ▼
Form pemesanan
   │  pilih jumlah peserta, tanggal, catatan, metode pembayaran
   ▼
POST /api/pemesanan
   │  validasi paket, harga, tanggal, metode
   │  total = harga × jumlah peserta (di server)
   │  buat Pemesanan + Pembayaran dalam transaksi
   ▼
Halaman pembayaran
   │  tampilkan instruksi transfer/QRIS
   │  unggah bukti (JPG/JPEG/PNG/PDF, maks 2 MB)
   ▼
Status SEDANG_DIKONFIRMASI
   │
   ├─ Admin menolak → DITOLAK → pelanggan unggah ulang
   │
   └─ Admin menyetujui → LUNAS
          └─ Booking otomatis DIKONFIRMASI (jika masih MENUNGGU)
```

Detail penting:

- Kode pemesanan: `TRV-YYYYMMDD-XXXX` (4 karakter heksadesimal acak).
- Status awal booking: `MENUNGGU`.
- Status awal pembayaran: `BELUM_BAYAR`.
- Pelanggan hanya dapat melihat/mengunggah bukti untuk pemesanan miliknya.
- Jika pelanggan lain mengakses, sistem mengembalikan **404** (bukan 403) untuk menyembunyikan keberadaan data.
- Unggah ulang hanya diperbolehkan saat status `BELUM_BAYAR` atau `DITOLAK`.
- File bukti lama dihapus dari disk saat unggah ulang.

### 5.2 Alur admin

1. Login sebagai `ADMIN`.
2. Melihat dashboard operasional:
   - jumlah pembayaran menunggu verifikasi,
   - jumlah booking menunggu,
   - jumlah pemesanan hari ini,
   - jumlah paket tersedia.
3. Melihat daftar booking dengan filter status, pencarian kode/nama pelanggan, dan pagination.
4. Melihat detail booking.
5. Mengubah status booking (`MENUNGGU`, `DIKONFIRMASI`, `SELESAI`, `DIBATALKAN`).
6. Memverifikasi pembayaran:
   - hanya dari status `SEDANG_DIKONFIRMASI`,
   - hasil `LUNAS` atau `DITOLAK`,
   - jika `LUNAS`, booking `MENUNGGU` otomatis menjadi `DIKONFIRMASI`,
   - seluruh proses dalam satu transaksi.
7. Menambah dan memperbarui paket.

### 5.3 Alur pemilik

1. Login sebagai `PEMILIK`.
2. Melihat dashboard eksekutif bulan ini:
   - total pendapatan bulan ini,
   - jumlah transaksi lunas bulan ini,
   - jumlah pembayaran menunggu konfirmasi,
   - jumlah pemesanan hari ini.
3. Melihat statistik keuangan dengan periode:
   - `bulan_ini`, `bulan_lalu`, `tiga_bulan`, `tahun_ini`, atau `kustom`,
   - interval `harian` atau `bulanan`.
4. Statistik mencakup:
   - ringkasan pendapatan dan transaksi,
   - grafik waktu yang terisi penuh tanpa hari/bulan bolong,
   - pendapatan per kategori,
   - 5 paket terlaris.
5. Pemilik dapat melihat daftar/detail booking, tetapi **tidak boleh** mengubah status booking atau memverifikasi pembayaran (403).

### 5.4 State machine status

**Pembayaran:**

```text
BELUM_BAYAR ──unggah bukti──► SEDANG_DIKONFIRMASI
      ▲                              │
      │                              ├── admin setujui ──► LUNAS
      │                              │
      └──── unggah ulang ◄── DITOLAK ◄┘
```

**Booking:**

```text
MENUNGGU ──pembayaran LUNAS──► DIKONFIRMASI ──admin──► SELESAI
    │
    └──admin──► DIBATALKAN
```

Catatan: controller admin saat ini menerima semua nilai status yang valid tanpa aturan transisi, sehingga secara teknis status bisa melompat (misalnya `DIBATALKAN` → `SELESAI`). Ini perlu diperketat bila aturan bisnis menghendaki.

---

## 6. Daftar Endpoint API

Seluruh endpoint berada di bawah `/api`. Total ada **22 endpoint API** plus `GET /` sebagai health check.

### 6.1 Autentikasi

| Metode | Path | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| POST | `/api/auth/register` | Publik | Registrasi pelanggan; role selalu `PELANGGAN` |
| POST | `/api/auth/login` | Publik | Login; mengembalikan JWT (berlaku 1 hari) dan data user |

### 6.2 Publik

| Metode | Path | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| GET | `/api/kategori` | Publik | Daftar seluruh kategori |
| GET | `/api/paket` | Publik | Daftar paket; query opsional `?kategoriId=` |
| GET | `/api/paket/:id` | Publik | Detail satu paket |
| GET | `/api/metode-pembayaran` | Publik | Daftar metode pembayaran resmi |

### 6.3 Pemesanan pelanggan

| Metode | Path | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| POST | `/api/pemesanan` | `PELANGGAN` | Membuat pemesanan baru |
| GET | `/api/pemesanan/saya` | `PELANGGAN` | Histori pemesanan sendiri; filter `status_pembayaran`, `page`, `limit` |
| GET | `/api/pemesanan/:id` | `PELANGGAN` | Detail pemesanan milik sendiri |

### 6.4 Bukti pembayaran

| Metode | Path | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| POST | `/api/pembayaran/:pemesananId/bukti` | `PELANGGAN` pemilik | Unggah bukti (`multipart/form-data`, field `bukti`) |
| GET | `/api/pembayaran/:pemesananId/bukti` | Pemilik, `ADMIN`, `PEMILIK` | Mengirim file bukti secara aman |

### 6.5 Riwayat staf

| Metode | Path | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| GET | `/api/riwayat` | `ADMIN`, `PEMILIK` | Daftar seluruh riwayat; filter status pembayaran/booking, tanggal, pencarian, pagination |
| GET | `/api/riwayat/:id` | `ADMIN`, `PEMILIK` | Detail riwayat + data pelanggan, paket, pembayaran, verifikator |

Query `GET /api/riwayat`:

- `status_pembayaran`: `BELUM_BAYAR`, `SEDANG_DIKONFIRMASI`, `LUNAS`, `DITOLAK`
- `status_booking`: `MENUNGGU`, `DIKONFIRMASI`, `SELESAI`, `DIBATALKAN`
- `dari`, `sampai`: `YYYY-MM-DD`
- `q`: kode booking atau nama pelanggan
- `page` (default 1), `limit` (default 10, maks 50)

### 6.6 Pemilik

| Metode | Path | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| GET | `/api/pemilik/statistik` | `PEMILIK` | Statistik aliran keuangan |
| GET | `/api/pemilik/dashboard` | `PEMILIK` | Ringkasan metrik eksekutif bulan ini |

Query `GET /api/pemilik/statistik`:

- `periode`: `bulan_ini` (default), `bulan_lalu`, `tiga_bulan`, `tahun_ini`, `kustom`
- `dari`, `sampai`: wajib untuk `kustom`, format `YYYY-MM-DD`, maksimal 366 hari
- `interval`: `harian` atau `bulanan`

### 6.7 Admin

| Metode | Path | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| GET | `/api/admin/dashboard` | `ADMIN` | Ringkasan operasional harian |
| GET | `/api/admin/booking` | `ADMIN`, `PEMILIK` | Daftar booking; filter `status`, `q`, pagination |
| GET | `/api/admin/booking/:id` | `ADMIN`, `PEMILIK` | Detail booking |
| POST | `/api/admin/booking/:id/status` | `ADMIN` | Ubah status booking |
| POST | `/api/admin/pembayaran/:id/verifikasi` | `ADMIN` | Verifikasi pembayaran `LUNAS`/`DITOLAK` |
| POST | `/api/admin/paket` | `ADMIN` | Tambah paket |
| POST | `/api/admin/paket/:id/update` | `ADMIN` | Perbarui paket |

### 6.8 Matriks otorisasi

| Resource | `PELANGGAN` | `ADMIN` | `PEMILIK` |
| :--- | :---: | :---: | :---: |
| Katalog & metode pembayaran | ✅ | ✅ | ✅ |
| Pemesanan sendiri | ✅ | ❌ | ❌ |
| Unggah bukti | ✅ (milik sendiri) | ❌ | ❌ |
| Lihat bukti | ✅ (milik sendiri) | ✅ | ✅ |
| Riwayat semua booking | ❌ | ✅ | ✅ |
| Ubah status booking | ❌ | ✅ | ❌ |
| Verifikasi pembayaran | ❌ | ✅ | ❌ |
| Kelola paket | ❌ | ✅ | ❌ |
| Statistik keuangan | ❌ | ❌ | ✅ |
| Dashboard admin | ❌ | ✅ | ❌ |
| Dashboard pemilik | ❌ | ❌ | ✅ |

---

## 7. Frontend

### 7.1 Halaman dan rute

| Rute | Halaman | Akses | Status |
| :--- | :--- | :--- | :--- |
| `/` | `Home` | Publik | Lengkap |
| `/paket/:id` | `PackageDetail` | Publik | Lengkap |
| `/staf/login` | `StaffLogin` | Publik | Lengkap |
| `/pesan/:paketId` | `BookingForm` | `PELANGGAN` | Lengkap |
| `/pembayaran/:pemesananId` | `PaymentPage` | `PELANGGAN` | Lengkap (QRIS masih placeholder) |
| `/histori` | `HistoryPage` | `PELANGGAN` | Lengkap |
| `/histori/:id` | `HistoryDetailPage` | `PELANGGAN` | Lengkap |
| `/admin` | `StaffDashboardPlaceholder` | `ADMIN` | **Placeholder** |
| `/pemilik` | `StaffDashboardPlaceholder` | `PEMILIK` | **Placeholder** |
| `*` | `NotFound` | Publik | Lengkap |

### 7.2 Komponen utama

- **Layout:** `Navbar`, `Footer`.
- **Auth:** `AuthModal` (tab masuk/daftar), `RequirePelanggan`, `RequireStaff`.
- **Common:** `Badge`, `Modal`, `Toast`, `Spinner`, `AlertError`, `EmptyState`.
- **Utilitas:** `formatRupiah`, `formatTanggal`, `mapStatusPembayaran`, `mapStatusBooking`.

### 7.3 State dan keamanan sesi

- `AuthContext` menyimpan `user`, `token`, dan status loading.
- Token dan data user disimpan di `localStorage`.
- `axiosInstance` menyisipkan header `Authorization: Bearer <token>`.
- Respons 401 memicu event `auth:unauthorized`; aplikasi menghapus sesi dan mengarahkan pengguna ke login/beranda.
- Guard `RequirePelanggan` mengarahkan admin/pemilik ke area masing-masing.
- Guard `RequireStaff` memeriksa role dan mencegah pelanggan masuk area staf.

### 7.4 Pengalaman pengguna yang sudah ada

- Desain responsif dengan Tailwind CSS.
- Pencarian dan filter kategori di beranda (sisi klien).
- Kartu paket dengan status tersedia/tidak tersedia.
- Form pemesanan dengan estimasi total biaya.
- Halaman pembayaran dengan instruksi transfer, tombol salin rekening, dan pratinjau bukti.
- Badge status pembayaran dan booking.
- Pagination histori.
- Pratinjau bukti pembayaran (gambar/PDF) melalui request ber-token (blob).
- CTA WhatsApp untuk paket tanpa harga atau tidak tersedia.

### 7.5 Keterbatasan frontend

- **Area admin dan pemilik masih placeholder.** Belum ada UI untuk:
  - daftar/detail booking,
  - verifikasi pembayaran,
  - ubah status booking,
  - CRUD paket,
  - statistik keuangan,
  - dashboard operasional.
- **QRIS belum fungsional.** Halaman pembayaran hanya menampilkan kotak placeholder, bukan gambar QR yang dapat dipindai.
- **Data rekening dan QRIS masih dummy** di `config/metodePembayaran.js`.
- **Build produksi** menggunakan `VITE_API_URL` atau default `http://localhost:5000/api`; nilai ini harus diatur saat build untuk deployment.
- **Belum ada halaman reset password, verifikasi email, atau profil pelanggan.**

---

## 8. Seeder dan Data Awal

### 8.1 `initSeeder.js`

Dijalankan otomatis saat server start. Mengisi:

- **2 akun awal:**
  - `admin@sahabatwisata.com` / `PasswordAdmin123!`
  - `pemilik@sahabatwisata.com` / `PasswordPemilik123!`
- **14 kategori:**
  MICE, Pelatihan (Education Channel), Seminar, Kunjungan Kerja, Gathering & Outbound, Family Gathering, Study Tour & Kunjungan Industri, Gala Dinner, Kokurikuler, Paket Wisata Keluarga, Paket Wisata Luar Negeri, Tiket Pesawat, Tiket Kereta, Sewa Bus Pariwisata.
- **6 paket Education Channel:**
  3 Soft Drink (Rp50.000), Aneka Kopi (Rp20.000), Tradisional (Rp10.000), Western (Rp75.000), Pariwisata (Rp50.000), Kerajinan (Rp50.000).

**Perilaku:** seeder hanya mengisi jika tabel terkait masih kosong (`count() === 0`). Jika tabel sudah berisi data lain tetapi akun admin/pemilik belum ada, akun tersebut tidak akan dibuat. Ini perlu diperbaiki untuk lingkungan yang tidak benar-benar kosong.

### 8.2 `demoSeeder.js`

Membuat data demo:

- **5 akun pelanggan** dengan domain `@demo.local`, password `Demo12345!`.
- **40 pemesanan** dengan distribusi status:
  - 26 `LUNAS`
  - 6 `SEDANG_DIKONFIRMASI`
  - 4 `DITOLAK`
  - 4 `BELUM_BAYAR`
- Tujuannya: menyebar data selama 3 bulan terakhir, dengan bukti pembayaran demo.
- Aman dijalankan berulang kali: data demo lama dibersihkan terlebih dahulu.

### 8.3 `demoUnseeder.js`

Menghapus:

- seluruh user `@demo.local`,
- pemesanan milik user demo,
- pembayaran terkait,

dalam satu transaksi, tanpa menyentuh akun admin, pemilik, pelanggan asli, dan paket asli.

### 8.4 Temuan penting pada seeder demo

1. **Backdate `created_at`/`updated_at` tidak bekerja.**
   - `demoSeeder.js` mengirim `created_at` dan `updated_at` ke `Pemesanan.create()` dan `Pembayaran.create()`.
   - Model Sequelize menggunakan nama atribut `createdAt`/`updatedAt`; `created_at` hanyalah nama kolom fisik.
   - Akibatnya nilai tersebut diabaikan dan seluruh data demo mendapat timestamp saat seeder dijalankan.
   - Dampak: klaim “rentang 3 bulan” tidak terpenuhi; filter tanggal pada `test-tahap3.js` (yang memakai rentang tetap Agustus–November 2026) berpotensi gagal.
   - Bukti: `Pemesanan.build({ ..., created_at: ... })` menghasilkan `createdAt: undefined`.

2. **File bukti demo tidak ada.**
   - Seeder mengisi `bukti_path = 'uploads/bukti/demo_bukti.png'`.
   - File tersebut **tidak ada** di direktori `uploads/bukti/`.
   - Akibatnya `GET /api/pembayaran/:id/bukti` untuk data demo akan mengembalikan 404 “File bukti pembayaran tidak ditemukan di server”.

3. **Data demo memakai satu file bukti yang sama.**
   - Seluruh 36 data demo yang memiliki bukti menunjuk ke file yang sama.
   - Untuk demo visual ini cukup, tetapi tidak merepresentasikan variasi file.

---

## 9. Pengujian dan Verifikasi

### 9.1 Skrip yang tersedia

| Skrip | Cakupan |
| :--- | :--- |
| `test-verification.js` | Registrasi, login, katalog publik, login admin, tambah/update paket, otorisasi pelanggan (403) |
| `test-tahap2.js` | Metode pembayaran, pembuatan pemesanan, validasi input, unggah bukti (format/ukuran), isolasi antar-pelanggan, alur DITOLAK → unggah ulang → LUNAS, verifikasi ganda, hak akses pemilik |
| `test-tahap3.js` | Hak akses riwayat, filter/pencarian/pagination, pesan “Histori masih kosong”, statistik pemilik, cross-check SQL, jumlah titik grafik, periode kustom, dashboard, unseed demo |

### 9.2 Status pengujian

- README menyatakan seluruh kriteria Tahap 1, 2, dan 3 **lulus 100%**.
- Audit ini **tidak menjalankan ulang** skrip tersebut karena membutuhkan MySQL aktif dan akan menulis data ke database.
- Pemeriksaan sintaks `node --check` terhadap **38 berkas JavaScript backend** berhasil tanpa error.

### 9.3 Keterbatasan pengujian

- Tidak ada unit test; seluruhnya integration test yang membutuhkan database dan server.
- Skrip uji menulis data nyata:
  - `test-verification.js` membuat paket baru,
  - `test-tahap2.js` membuat pelanggan dan paket non-aktif,
  - `test-tahap3.js` membuat lalu menghapus data demo.
- Tidak ada mekanisme cleanup otomatis untuk Tahap 1 dan 2.
- `test-tahap3.js` memakai tanggal tetap (`2026-08-01` s.d. `2026-11-30`) dan asumsi bulan berjalan, sehingga **time-dependent**.
- Skrip menggunakan port tetap `5000`, sehingga gagal jika port sedang dipakai.
- Belum ada `npm test`, CI pipeline, atau test database terpisah.

---

## 10. Konfigurasi dan Cara Menjalankan

### 10.1 Variabel `.env`

```env
PORT=5000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=travel_agent
DB_USER=root
DB_PASS=
JWT_SECRET=super_secret_jwt_key_travel_agent_cv_sahabat_2026
```

Catatan:

- `JWT_SECRET` saat ini memakai nilai default yang juga tertulis di `.env.example`. **Wajib diganti** sebelum produksi.
- Database `travel_agent` dibuat otomatis jika belum ada.
- Tabel disinkronkan dengan `sequelize.sync()` (tanpa migrasi).

### 10.2 Perintah backend

```bash
npm install
npm run dev        # nodemon
npm start          # produksi
npm run seed:demo  # buat data demo
npm run unseed:demo# hapus data demo
```

### 10.3 Perintah frontend

```bash
cd frontend
npm install
npm run dev        # Vite di port 5173
npm run build      # build produksi ke dist/
npm run preview
```

### 10.4 URL lokal

- Backend: `http://localhost:5000`
- Frontend: `http://localhost:5173`
- API default frontend: `http://localhost:5000/api`

---

## 11. Kualitas Kode dan Keamanan

### 11.1 Aspek positif

| Aspek | Penilaian |
| :--- | :--- |
| Struktur kode | **Baik** — pemisahan route/controller/model/middleware jelas |
| Konsistensi respons | **Baik** — envelope `sukses`/`pesan`/`data` seragam |
| Otorisasi | **Baik** — role diperiksa di backend, bukan hanya frontend |
| Perhitungan harga | **Baik** — dilakukan di server, mencegah manipulasi client |
| Transaksi database | **Baik** — pemesanan, verifikasi pembayaran, unseed memakai transaksi |
| Upload file | **Cukup baik** — nama acak, allowlist ekstensi/MIME, batas 2 MB, file lama dihapus |
| Index database | **Baik** — kolom filter utama sudah diindeks |
| Zona waktu | **Baik** — statistik memakai WIB dan grafik diisi penuh |
| Dokumentasi | **Baik** — README lengkap dan skrip uji tersedia |

### 11.2 Area yang perlu diperkuat

| Aspek | Kondisi saat ini | Risiko |
| :--- | :--- | :--- |
| CORS | `cors()` tanpa allowlist | Situs mana pun dapat memanggil API dari browser |
| Security headers | Tidak ada `helmet` | Tidak ada proteksi header umum |
| Rate limiting | Tidak ada | Login dan endpoint publik rawan brute force/abuse |
| JWT | 1 hari, tanpa refresh token | Sesi habis dan pengguna harus login ulang |
| Penyimpanan token | `localStorage` | Rentan jika terjadi XSS |
| Validasi tanggal | Hanya regex format | Tanggal seperti `2026-13-45` bisa lolos ke database |
| Validasi status query | Tidak di-whitelist | Nilai sembarang menghasilkan data kosong, bukan 400 |
| Batas pagination admin | `limit` tidak dibatasi | Permintaan besar dapat membebani server |
| Integritas pembayaran | `pemesanan_id` tidak unique | Secara teori bisa ada lebih dari satu baris pembayaran per pesanan |
| Audit trail | Hanya `diverifikasi_oleh` | Perubahan status booking tidak tercatat siapa/kapan |
| Soft delete | Tidak ada | Data yang dihapus hilang permanen |
| Notifikasi | Tidak ada email/WhatsApp | Pelanggan tidak diberi tahu perubahan status |
| Migrasi | `sequelize.sync()` | Perubahan skema tidak otomatis diterapkan ke tabel lama |
| File upload | Hanya cek ekstensi/MIME | Tidak ada pemindaian malware |
| Error handling | Pesan error internal bisa ter-log | Perlu memastikan detail sensitif tidak bocor ke client |

### 11.3 Temuan bug spesifik

| ID | Tingkat | Temuan | Lokasi | Dampak | Rekomendasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| B-01 | **Tinggi** | `created_at`/`updated_at` diabaikan Sequelize | `seeders/demoSeeder.js` | Data demo tidak tersebar 3 bulan; uji tanggal bisa gagal | Gunakan `createdAt`/`updatedAt` atau raw query |
| B-02 | **Tinggi** | File `demo_bukti.png` tidak ada | `seeders/demoSeeder.js`, `uploads/bukti/` | Bukti pembayaran demo 404 | Sediakan file placeholder atau hapus referensi |
| B-03 | **Tinggi** | UI admin/pemilik masih placeholder | `frontend/src/App.jsx`, `StaffDashboardPlaceholder.jsx` | Fitur staf belum dapat digunakan dari web | Implementasikan halaman dashboard, booking, verifikasi, paket, statistik |
| B-04 | **Tinggi** | QRIS hanya kotak placeholder | `frontend/src/pages/PaymentPage.jsx`, `config/metodePembayaran.js` | Pelanggan tidak dapat memindai QRIS | Tambahkan gambar QR asli / integrasi payment gateway |
| B-05 | **Sedang** | `Boolean(tersedia)` mengubah string `"false"` menjadi `true` | `controllers/paketController.js` | Paket bisa tersimpan sebagai tersedia padahal client mengirim false | Gunakan perbandingan eksplisit atau `.toBoolean()` |
| B-06 | **Sedang** | Password minimal server 6, client 8 | `routes/authRoutes.js`, `AuthModal.jsx` | Aturan tidak konsisten | Samakan minimal 8 karakter |
| B-07 | **Sedang** | Seeder hanya berjalan jika tabel kosong | `seeders/initSeeder.js` | Admin/pemilik bisa tidak dibuat pada database yang sudah terisi | Gunakan `findOrCreate`/upsert per record |
| B-08 | **Sedang** | Status booking dapat melompat tanpa aturan transisi | `controllers/adminBookingController.js` | Booking dapat `SELESAI` tanpa `LUNAS` | Terapkan state machine |
| B-09 | **Sedang** | `Pembayaran.pemesanan_id` tidak unique | `models/Pembayaran.js` | Duplikasi pembayaran per pesanan | Tambahkan unique index |
| B-10 | **Sedang** | Tanggal hanya divalidasi format | `controllers/pemesananController.js` | Tanggal tidak valid dapat menyebabkan error 500 | Validasi tanggal kalender |
| B-11 | **Sedang** | `limit` admin tidak dibatasi | `controllers/adminBookingController.js` | Potensi query besar | Batasi maksimal 50/100 |
| B-12 | **Sedang** | File upload tidak dibersihkan saat data dihapus | `seeders/demoUnseeder.js` | File orphan menumpuk | Hapus file terkait saat unseed/delete |
| B-13 | **Rendah** | Blob URL bukti tidak di-revoke dengan benar | `HistoryDetailPage.jsx` | Kebocoran memori kecil | Simpan URL di ref dan revoke saat unmount |
| B-14 | **Rendah** | Duplikasi email race condition | `controllers/authController.js` | Error 500, bukan 400 | Tangani error unique constraint |
| B-15 | **Rendah** | Import/variabel tidak terpakai | Beberapa controller | Kebersihan kode | Bersihkan dengan linter |
| B-16 | **Rendah** | Folder `target/` dan `.github/modernize/java-upgrade/` tidak relevan | Root proyek | Membingungkan struktur | Hapus jika tidak digunakan |
| B-17 | **Rendah** | README mengklaim 100% lulus, tetapi uji bergantung waktu | `test-tahap3.js`, `README.md` | Klaim bisa tidak akurat di bulan lain | Buat tanggal dinamis dan perbarui README |

---

## 12. Kesiapan Produksi dan Rekomendasi

### 12.1 Harus diperbaiki sebelum produksi

1. **Ganti seluruh data placeholder pembayaran** (rekening BCA, QRIS) dengan data asli.
2. **Implementasikan UI admin dan pemilik** agar fitur backend dapat digunakan.
3. **Perbaiki seeder demo** (`createdAt`/`updatedAt`, file bukti placeholder).
4. **Ganti `JWT_SECRET`** dan gunakan manajemen secret yang aman.
5. **Terapkan migrasi database** (misalnya `sequelize-cli`/Umzug), jangan hanya `sync()`.
6. **Amankan API**: `helmet`, CORS allowlist, rate limiting, HTTPS, validasi input yang lebih ketat.
7. **Batasi dan validasi** parameter pagination, status, dan tanggal.
8. **Siapkan backup database dan strategi pemulihan.**

### 12.2 Disarankan untuk versi berikutnya

1. **Audit log** untuk perubahan status booking dan verifikasi pembayaran.
2. **Notifikasi email/WhatsApp** saat status berubah.
3. **Integrasi payment gateway** (Midtrans/Xendit) untuk QRIS dan virtual account.
4. **Soft delete** dan retensi data.
5. **Unit test + integration test di CI** dengan database terpisah.
6. **Monitoring dan logging terstruktur** (misalnya Morgan/Winston).
7. **Halaman profil pelanggan, reset password, verifikasi email.**
8. **Ekspor laporan** (PDF/Excel) untuk pemilik.
9. **Dockerfile/docker-compose** dan pipeline deployment.
10. **Pemindaian malware** untuk file upload.

### 12.3 Rekomendasi prioritas

| Prioritas | Tindakan | Alasan |
| :--- | :--- | :--- |
| P0 | Ganti data pembayaran dummy dan secret JWT | Risiko keuangan dan keamanan |
| P0 | Implementasikan UI admin/pemilik | Fitur inti belum dapat dipakai |
| P1 | Perbaiki seeder demo dan file bukti | Data demo/uji tidak konsisten |
| P1 | Migrasi database + hardening API | Stabilitas dan keamanan produksi |
| P2 | State machine booking + audit log | Integritas proses bisnis |
| P2 | Payment gateway + notifikasi | Pengalaman pelanggan |
| P3 | CI/CD, monitoring, soft delete | Operasional jangka panjang |

---

## 13. Kesimpulan

Program **Travel Agent API & Web App CV Sahabat Nusantara Sejahtera** merupakan aplikasi MVP yang cukup matang di sisi backend dan alur pelanggan. Pemisahan lapisan, otorisasi berbasis peran, transaksi database, validasi upload, serta statistik keuangan sudah dirancang dengan baik. Dokumentasi dan skrip pengujian juga menjadi nilai tambah.

Namun, aplikasi **belum dapat dinyatakan siap produksi** karena:

- antarmuka admin dan pemilik masih placeholder,
- pembayaran QRIS dan data rekening masih dummy,
- seeder demo memiliki bug tanggal dan file bukti yang hilang,
- keamanan API belum diperkuat,
- belum ada migrasi database dan pipeline pengujian/deployment.

Dengan memperbaiki temuan **P0/P1** di atas, aplikasi ini dapat menjadi fondasi yang kuat untuk platform travel agent yang siap digunakan secara operasional.

---

## 14. Lampiran

### 14.1 Statistik kode (tanpa `node_modules`, `dist`, dan `package-lock.json`)

| Area | Jumlah berkas | Baris |
| :--- | ---: | ---: |
| `frontend/src` | 26 | 2.809 |
| `controllers` | 9 | 1.290 |
| `routes` | 10 | 169 |
| `models` | 6 | 256 |
| `middlewares` | 3 | 109 |
| `seeders` | 3 | 352 |
| `config` | 2 | 68 |
| `utils` | 1 | 126 |
| Root (server + test) | 5 | 929 |
| `frontend` (config) | 5 | 99 |
| **Total** | **70** | **±6.207** |

### 14.2 Akun dan data awal

| Role | Email | Password |
| :--- | :--- | :--- |
| ADMIN | `admin@sahabatwisata.com` | `PasswordAdmin123!` |
| PEMILIK | `pemilik@sahabatwisata.com` | `PasswordPemilik123!` |
| Demo pelanggan | `*@demo.local` | `Demo12345!` |

### 14.3 Status yang digunakan

**Status booking:** `MENUNGGU`, `DIKONFIRMASI`, `SELESAI`, `DIBATALKAN`

**Status pembayaran:** `BELUM_BAYAR`, `SEDANG_DIKONFIRMASI`, `LUNAS`, `DITOLAK`

**Role:** `PELANGGAN`, `ADMIN`, `PEMILIK`

### 14.4 Catatan audit

- Laporan ini disusun dari pembacaan kode dan konfigurasi yang ada.
- Skrip pengujian tidak dijalankan ulang; hasil “100%” adalah klaim README.
- Pemeriksaan sintaks backend: 38 berkas JavaScript lolos `node --check`.
- Perubahan database, konfigurasi produksi, dan pengujian end-to-end perlu dilakukan di lingkungan terpisah sebelum go-live.
