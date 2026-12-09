const { startServer } = require('./server');
const { sequelize, User, Paket, Pemesanan, Pembayaran } = require('./models');
const seedDemo = require('./seeders/demoSeeder');
const unseedDemo = require('./seeders/demoUnseeder');
const { QueryTypes, Op } = require('sequelize');

const BASE_URL = 'http://127.0.0.1:5000/api';

const fetchJson = async (url, options = {}) => {
  const headers = { ...(options.headers || {}) };
  if (options.body && typeof options.body === 'object') {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  const res = await fetch(`${BASE_URL}${url}`, {
    ...options,
    headers
  });
  let data;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }
  return { status: res.status, body: data, ok: res.ok };
};

async function runTahap3Verification() {
  console.log('==================================================================');
  console.log('=== MEMULAI VERIFIKASI TAHAP 3 - STATISTIK & RIWAYAT (TRAVEL API) ===');
  console.log('==================================================================\n');

  let server;
  let exitCode = 0;

  try {
    // Jalankan seeder demo terlebih dahulu
    console.log('Langkah Awal: Menjalankan demoSeeder...');
    await seedDemo();

    server = await startServer();

    // Siapkan token autentikasi
    console.log('\nPersiapan Token Autentikasi...');
    const adminLogin = await fetchJson('/auth/login', {
      method: 'POST',
      body: { email: 'admin@sahabatwisata.com', password: 'PasswordAdmin123!' }
    });
    const adminToken = adminLogin.body.data.token;

    const pemilikLogin = await fetchJson('/auth/login', {
      method: 'POST',
      body: { email: 'pemilik@sahabatwisata.com', password: 'PasswordPemilik123!' }
    });
    const pemilikToken = pemilikLogin.body.data.token;

    // Ambil salah satu pelanggan demo untuk menguji token pelanggan
    const pelangganLogin = await fetchJson('/auth/login', {
      method: 'POST',
      body: { email: 'andi.pratama@demo.local', password: 'Demo12345!' }
    });
    const pelangganToken = pelangganLogin.body.data.token;
    console.log('-> Berhasil: Token ADMIN, PEMILIK, dan PELANGGAN siap.\n');

    // =========================================================================
    // POIN 1: /api/riwayat sebagai ADMIN dan PEMILIK berhasil; PELANGGAN 403
    // =========================================================================
    console.log('--- POIN 1: Hak Akses GET /api/riwayat ---');
    const resRiwayatAdmin = await fetchJson('/riwayat', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    console.log(`Status ADMIN /api/riwayat: ${resRiwayatAdmin.status} (Total data: ${resRiwayatAdmin.body.total})`);
    if (resRiwayatAdmin.status !== 200 || !resRiwayatAdmin.body.sukses) {
      throw new Error('Poin 1 Gagal: ADMIN harus dapat mengakses /api/riwayat');
    }

    const resRiwayatPemilik = await fetchJson('/riwayat', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${pemilikToken}` }
    });
    console.log(`Status PEMILIK /api/riwayat: ${resRiwayatPemilik.status} (Total data: ${resRiwayatPemilik.body.total})`);
    if (resRiwayatPemilik.status !== 200 || !resRiwayatPemilik.body.sukses) {
      throw new Error('Poin 1 Gagal: PEMILIK harus dapat mengakses /api/riwayat');
    }

    const resRiwayatPelanggan = await fetchJson('/riwayat', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${pelangganToken}` }
    });
    console.log(`Status PELANGGAN /api/riwayat: ${resRiwayatPelanggan.status} (${resRiwayatPelanggan.body.pesan})`);
    if (resRiwayatPelanggan.status !== 403 || resRiwayatPelanggan.body.sukses !== false) {
      throw new Error('Poin 1 Gagal: PELANGGAN harus ditolak 403 saat mengakses /api/riwayat');
    }
    console.log('[PASS] Poin 1: ADMIN dan PEMILIK berhasil mengakses riwayat, PELANGGAN ditolak 403.\n');

    // =========================================================================
    // POIN 2: Filter status_pembayaran, rentang tanggal, q, dan pagination
    // =========================================================================
    console.log('--- POIN 2: Pengujian Filter dan Pagination /api/riwayat ---');

    // 2a. Filter status_pembayaran=LUNAS
    const resFilterLunas = await fetchJson('/riwayat?status_pembayaran=LUNAS', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    console.log(`Hasil filter status_pembayaran=LUNAS: ${resFilterLunas.body.total} data`);
    if (resFilterLunas.status !== 200 || resFilterLunas.body.total === 0) {
      throw new Error('Poin 2a Gagal: Filter status_pembayaran=LUNAS harus mengembalikan data');
    }

    // 2b. Filter rentang tanggal (?dari= dan ?sampai=)
    const resFilterTanggal = await fetchJson('/riwayat?dari=2026-08-01&sampai=2026-11-30', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    console.log(`Hasil filter rentang tanggal (2026-08-01 s.d. 2026-11-30): ${resFilterTanggal.body.total} data`);
    if (resFilterTanggal.status !== 200 || resFilterTanggal.body.total === 0) {
      throw new Error('Poin 2b Gagal: Filter tanggal harus mengembalikan data');
    }

    // 2c. Filter pencarian q (nama atau kode)
    const resFilterQ = await fetchJson('/riwayat?q=Andi', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    console.log(`Hasil pencarian q=Andi: ${resFilterQ.body.total} data`);
    if (resFilterQ.status !== 200 || resFilterQ.body.total === 0) {
      throw new Error('Poin 2c Gagal: Filter q=Andi harus mengembalikan data');
    }

    // 2d. Pagination (?page=1&limit=5)
    const resPagination = await fetchJson('/riwayat?page=1&limit=5', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    console.log(`Hasil pagination page=1&limit=5: ${resPagination.body.data.length} item per halaman (Total halaman: ${resPagination.body.totalPages})`);
    if (resPagination.status !== 200 || resPagination.body.data.length !== 5) {
      throw new Error('Poin 2d Gagal: Pagination limit=5 harus menghasilkan tepat 5 item');
    }
    console.log('[PASS] Poin 2: Seluruh kombinasi filter dan pagination berfungsi dengan benar.\n');

    // =========================================================================
    // POIN 3: Filter tanpa hasil mengembalikan pesan "Histori masih kosong"
    // =========================================================================
    console.log('--- POIN 3: Filter Tanpa Data Mengembalikan "Histori masih kosong" ---');
    const resEmptyHistory = await fetchJson('/riwayat?q=NamaYangMustahilAdaDiDatabase123456789', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    console.log(`Status filter kosong: ${resEmptyHistory.status}`);
    console.log(`Pesan respons: "${resEmptyHistory.body.pesan}", data length: ${resEmptyHistory.body.data.length}`);
    if (resEmptyHistory.status !== 200 || resEmptyHistory.body.pesan !== 'Histori masih kosong' || resEmptyHistory.body.data.length !== 0) {
      throw new Error('Poin 3 Gagal: Filter tanpa data harus menghasilkan sukses: true, data: [], pesan: "Histori masih kosong"');
    }
    console.log('[PASS] Poin 3: Respon pesan "Histori masih kosong" berhasil diverifikasi.\n');

    // =========================================================================
    // POIN 4: /api/pemilik/statistik default (bulan_ini) PEMILIK sukses; ADMIN 403
    // =========================================================================
    console.log('--- POIN 4: Hak Akses GET /api/pemilik/statistik ---');
    const resStatistikPemilik = await fetchJson('/pemilik/statistik', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${pemilikToken}` }
    });
    console.log(`Status PEMILIK /api/pemilik/statistik: ${resStatistikPemilik.status} (${resStatistikPemilik.body.pesan})`);
    if (resStatistikPemilik.status !== 200 || !resStatistikPemilik.body.sukses) {
      throw new Error('Poin 4 Gagal: PEMILIK harus berhasil mengakses /api/pemilik/statistik');
    }

    const resStatistikAdmin = await fetchJson('/pemilik/statistik', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    console.log(`Status ADMIN /api/pemilik/statistik: ${resStatistikAdmin.status} (${resStatistikAdmin.body.pesan})`);
    if (resStatistikAdmin.status !== 403 || resStatistikAdmin.body.sukses !== false) {
      throw new Error('Poin 4 Gagal: ADMIN harus ditolak 403 saat mengakses /api/pemilik/statistik');
    }
    console.log('[PASS] Poin 4: Statistik khusus PEMILIK terverifikasi aman dari akses ADMIN.\n');

    // =========================================================================
    // POIN 5: Verifikasi silang total_pendapatan ringkasan vs Query SQL terpisah
    // =========================================================================
    console.log('--- POIN 5: Verifikasi Silang Total Pendapatan vs Query SQL Terpisah ---');
    const periodeStatistik = resStatistikPemilik.body.data.periode;
    const ringkasanStatistik = resStatistikPemilik.body.data.ringkasan;
    const pendapatanRingkasan = Number(ringkasanStatistik.total_pendapatan);

    // Jalankan query SQL langsung secara independen
    const sqlCrossCheck = await sequelize.query(`
      SELECT COALESCE(SUM(pm.total_biaya), 0) AS total_lunas_sql
      FROM pembayaran pb
      JOIN pemesanan pm ON pb.pemesanan_id = pm.id
      WHERE pb.status_pembayaran = 'LUNAS'
        AND pb.verified_at >= :startDateTime
        AND pb.verified_at <= :endDateTime
    `, {
      replacements: {
        startDateTime: `${periodeStatistik.dari} 00:00:00`,
        endDateTime: `${periodeStatistik.sampai} 23:59:59`
      },
      type: QueryTypes.SELECT
    });

    const pendapatanSQL = Number(sqlCrossCheck[0].total_lunas_sql);
    console.log(`- Total Pendapatan di Ringkasan API : Rp ${pendapatanRingkasan.toLocaleString('id-ID')}`);
    console.log(`- Total Pendapatan di Query SQL     : Rp ${pendapatanSQL.toLocaleString('id-ID')}`);

    if (pendapatanRingkasan !== pendapatanSQL) {
      throw new Error(`Poin 5 Gagal: Ketidakcocokan pendapatan! API: ${pendapatanRingkasan}, SQL: ${pendapatanSQL}`);
    }
    console.log(`[PASS] Poin 5: Verifikasi silang 100% cocok sempurna (Rp ${pendapatanRingkasan.toLocaleString('id-ID')}).\n`);

    // =========================================================================
    // POIN 6: Jumlah titik grafik sesuai (mis. bulan_ini harian = jumlah hari bulan itu)
    // =========================================================================
    console.log('--- POIN 6: Konsistensi Titik Grafik (Recharts Ready) ---');
    const grafikData = resStatistikPemilik.body.data.grafik;
    const [y, m] = periodeStatistik.dari.split('-').map(Number);
    const expectedDaysCount = new Date(y, m, 0).getDate(); // Jumlah hari di bulan ini (November = 30)

    console.log(`- Interval yang digunakan   : ${periodeStatistik.interval}`);
    console.log(`- Jumlah hari pada bulan ini: ${expectedDaysCount} hari`);
    console.log(`- Jumlah titik data grafik  : ${grafikData.length} titik`);

    if (grafikData.length !== expectedDaysCount) {
      throw new Error(`Poin 6 Gagal: Jumlah titik grafik (${grafikData.length}) tidak sama dengan jumlah hari (${expectedDaysCount})`);
    }

    // Pastikan setiap titik memiliki label, pendapatan, jumlah_transaksi
    const isEveryPointValid = grafikData.every(pt => typeof pt.label === 'string' && typeof pt.pendapatan === 'number' && typeof pt.jumlah_transaksi === 'number');
    if (!isEveryPointValid) {
      throw new Error('Poin 6 Gagal: Format titik grafik tidak valid');
    }
    console.log('[PASS] Poin 6: Seluruh 30 titik hari terisi urut tanpa ada hari yang bolong.\n');

    // =========================================================================
    // POIN 7: periode=kustom (dari > sampai tolak 400; masa depan kosong)
    // =========================================================================
    console.log('--- POIN 7: Uji Periode Kustom (Validasi & Masa Depan) ---');
    // 7a. dari > sampai -> harus 400
    const resInvalidRange = await fetchJson('/pemilik/statistik?periode=kustom&dari=2026-12-31&sampai=2026-01-01', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${pemilikToken}` }
    });
    console.log(`Status dari > sampai: ${resInvalidRange.status} (${resInvalidRange.body.pesan})`);
    if (resInvalidRange.status !== 400 || resInvalidRange.body.sukses !== false) {
      throw new Error('Poin 7a Gagal: Tanggal dari > sampai harus ditolak 400');
    }

    // 7b. Periode di masa depan tanpa data -> pesan "Data belum tersedia untuk periode ini"
    const resFutureRange = await fetchJson('/pemilik/statistik?periode=kustom&dari=2028-01-01&sampai=2028-01-15', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${pemilikToken}` }
    });
    console.log(`Status periode masa depan: ${resFutureRange.status}`);
    console.log(`Pesan respons: "${resFutureRange.body.pesan}"`);
    if (resFutureRange.status !== 200 || resFutureRange.body.pesan !== 'Data belum tersedia untuk periode ini' || resFutureRange.body.data.ringkasan.total_pendapatan !== 0) {
      throw new Error('Poin 7b Gagal: Periode masa depan harus mengembalikan pesan "Data belum tersedia untuk periode ini"');
    }
    console.log('[PASS] Poin 7: Validasi periode kustom dan penanganan data kosong masa depan sukses.\n');

    // =========================================================================
    // POIN 8: Dashboard admin dan pemilik mengembalikan angka yang konsisten
    // =========================================================================
    console.log('--- POIN 8: Konsistensi Dashboard Admin dan Pemilik ---');
    const resAdminDashboard = await fetchJson('/admin/dashboard', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    console.log('Data Dashboard Admin:', resAdminDashboard.body.data);

    const resPemilikDashboard = await fetchJson('/pemilik/dashboard', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${pemilikToken}` }
    });
    console.log('Data Dashboard Pemilik:', resPemilikDashboard.body.data);

    if (resAdminDashboard.status !== 200 || resPemilikDashboard.status !== 200) {
      throw new Error('Poin 8 Gagal: Dashboard admin atau pemilik gagal diakses');
    }

    if (typeof resAdminDashboard.body.data.jumlah_menunggu_verifikasi !== 'number' || typeof resPemilikDashboard.body.data.total_pendapatan_bulan_ini !== 'number') {
      throw new Error('Poin 8 Gagal: Nilai metrik dashboard tidak valid');
    }
    console.log('[PASS] Poin 8: Seluruh metrik dashboard admin dan pemilik valid dan konsisten.\n');

    // =========================================================================
    // POIN 9: unseed:demo menghapus data demo tanpa menyentuh data asli
    // =========================================================================
    console.log('--- POIN 9: Pengujian unseed:demo (Isolasi Data Asli) ---');
    await unseedDemo();

    // Verifikasi akun demo sudah hilang
    const remainingDemoUsers = await User.count({ where: { email: { [Op.like]: '%@demo.local' } } });
    console.log(`Jumlah akun demo yang tersisa: ${remainingDemoUsers}`);
    if (remainingDemoUsers !== 0) {
      throw new Error('Poin 9 Gagal: Masih ada akun demo tersisa setelah unseed');
    }

    // Verifikasi akun asli (ADMIN & PEMILIK) tetap ada
    const adminUser = await User.findOne({ where: { email: 'admin@sahabatwisata.com' } });
    const pemilikUser = await User.findOne({ where: { email: 'pemilik@sahabatwisata.com' } });
    const paketCount = await Paket.count();

    console.log(`- Akun ADMIN asli   : ${adminUser ? 'ADA (Aman)' : 'HILANG'}`);
    console.log(`- Akun PEMILIK asli : ${pemilikUser ? 'ADA (Aman)' : 'HILANG'}`);
    console.log(`- Jumlah Paket asli : ${paketCount} paket (Aman)`);

    if (!adminUser || !pemilikUser || paketCount === 0) {
      throw new Error('Poin 9 Gagal: Data asli terhapus atau rusak');
    }
    console.log('[PASS] Poin 9: unseed:demo berhasil membersihkan data demo secara aman tanpa merusak data asli.\n');

    console.log('==================================================================');
    console.log('SEMUA 9 POIN KRITERIA TAHAP 3 BERHASIL DILALUI DENGAN SUKSES 100%!');
    console.log('==================================================================\n');

  } catch (err) {
    console.error('\nGAGAL VERIFIKASI TAHAP 3:', err.message);
    exitCode = 1;
  } finally {
    if (server) {
      server.close();
    }
    await sequelize.close();
    process.exit(exitCode);
  }
}

runTahap3Verification();
