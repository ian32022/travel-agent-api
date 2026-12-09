const { startServer } = require('./server');
const { sequelize, Paket } = require('./models');

const BASE_URL = 'http://127.0.0.1:5000/api';

const fetchJson = async (url, options = {}) => {
  const headers = { ...(options.headers || {}) };
  if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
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

const getTomorrowDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
};

async function runTahap2Verification() {
  console.log('===============================================================');
  console.log('=== MEMULAI VERIFIKASI TAHAP 2 - TRAVEL AGENT API ===');
  console.log('===============================================================\n');

  let server;
  let exitCode = 0;

  try {
    server = await startServer();

    // 0. Uji GET /api/metode-pembayaran
    console.log('0. Menguji GET /api/metode-pembayaran (Publik)...');
    const metodeRes = await fetchJson('/metode-pembayaran');
    console.log(`Status: ${metodeRes.status}`);
    console.log('Metode Pembayaran:', metodeRes.body.data.map(m => m.kode));
    if (metodeRes.status !== 200 || !metodeRes.body.data.some(m => m.kode === 'MIDTRANS')) {
      throw new Error('Gagal mengambil metode pembayaran');
    }
    console.log('-> Berhasil: Metode pembayaran publik terverifikasi.\n');

    // Persiapan Akun
    console.log('Persiapan: Registrasi Pelanggan 1 dan Pelanggan 2...');
    const p1Email = `pelanggan1_${Date.now()}@example.com`;
    const p2Email = `pelanggan2_${Date.now()}@example.com`;

    await fetchJson('/auth/register', {
      method: 'POST',
      body: { nama_lengkap: 'Pelanggan Satu', email: p1Email, no_telepon: '0811111111', password: 'password123' }
    });
    const p1Login = await fetchJson('/auth/login', {
      method: 'POST',
      body: { email: p1Email, password: 'password123' }
    });
    const p1Token = p1Login.body.data.token;

    await fetchJson('/auth/register', {
      method: 'POST',
      body: { nama_lengkap: 'Pelanggan Dua', email: p2Email, no_telepon: '0822222222', password: 'password123' }
    });
    const p2Login = await fetchJson('/auth/login', {
      method: 'POST',
      body: { email: p2Email, password: 'password123' }
    });
    const p2Token = p2Login.body.data.token;

    // Login Admin dan Pemilik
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
    console.log('-> Berhasil: Akun Pelanggan 1, Pelanggan 2, Admin, dan Pemilik siap.\n');

    // Ambil paket "Aneka Kopi" (harga: 20000)
    const paketListRes = await fetchJson('/paket');
    const anekaKopi = paketListRes.body.data.find(p => p.nama === 'Aneka Kopi') || paketListRes.body.data[0];
    console.log(`Paket terpilih: ${anekaKopi.nama} (ID: ${anekaKopi.id}, Harga: ${anekaKopi.harga})`);

    // =========================================================================
    // POIN 1: Pelanggan membuat pemesanan (total_biaya, format kode, status awal)
    // =========================================================================
    console.log('\n--- POIN 1: Pelanggan membuat pemesanan ---');
    const bookingPayload = {
      paket_id: anekaKopi.id,
      jumlah_peserta: 10,
      tanggal_kegiatan: getTomorrowDate(),
      catatan: 'Permintaan kursi depan',
      metode_pembayaran: 'MIDTRANS'
    };

    const createBookingRes = await fetchJson('/pemesanan', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${p1Token}` },
      body: bookingPayload
    });

    console.log(`Status Buat Pemesanan: ${createBookingRes.status}`);
    console.log('Response Pemesanan:', JSON.stringify(createBookingRes.body, null, 2));

    const pemesanan1 = createBookingRes.body.data;
    const expectedTotal = Number(anekaKopi.harga) * 10;

    if (createBookingRes.status !== 201) throw new Error('Poin 1 Gagal: Status bukan 201');
    if (Number(pemesanan1.total_biaya) !== expectedTotal) {
      throw new Error(`Poin 1 Gagal: total_biaya salah. Diharapkan ${expectedTotal}, didapat ${pemesanan1.total_biaya}`);
    }
    const kodeRegex = /^TRV-\d{8}-[A-Z0-9]{4}$/;
    if (!kodeRegex.test(pemesanan1.kode)) {
      throw new Error(`Poin 1 Gagal: Format kode salah: ${pemesanan1.kode}`);
    }
    if (pemesanan1.status_booking !== 'MENUNGGU') {
      throw new Error(`Poin 1 Gagal: status_booking bukan MENUNGGU`);
    }
    if (!pemesanan1.pembayaran || pemesanan1.pembayaran.status_pembayaran !== 'BELUM_BAYAR') {
      throw new Error(`Poin 1 Gagal: status_pembayaran awal bukan BELUM_BAYAR`);
    }
    console.log(`[PASS] Poin 1: Total biaya terhitung Rp ${pemesanan1.total_biaya}, Kode ${pemesanan1.kode}, Status booking ${pemesanan1.status_booking}, Pembayaran ${pemesanan1.pembayaran.status_pembayaran}`);

    // =========================================================================
    // POIN 2: Pemesanan ditolak untuk kondisi tidak valid
    // =========================================================================
    console.log('\n--- POIN 2: Validasi penolakan pemesanan tidak valid ---');

    // 2a. Paket tidak tersedia
    const paketNonAktif = await Paket.create({
      kategori_id: 1,
      nama: 'Paket Non-Aktif',
      deskripsi: 'Paket khusus uji validasi',
      harga: 50000,
      satuan: 'per orang',
      fasilitas: 'None',
      tersedia: false
    });

    const resTolakNonAktif = await fetchJson('/pemesanan', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${p1Token}` },
      body: { ...bookingPayload, paket_id: paketNonAktif.id }
    });
    console.log(`Status Tolak Paket Tidak Tersedia: ${resTolakNonAktif.status} (${resTolakNonAktif.body.pesan})`);
    if (resTolakNonAktif.status !== 400 || resTolakNonAktif.body.sukses !== false) {
      throw new Error('Poin 2a Gagal: Paket tidak tersedia harus ditolak 400');
    }

    // 2b. Jumlah peserta 0
    const resTolakPeserta0 = await fetchJson('/pemesanan', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${p1Token}` },
      body: { ...bookingPayload, jumlah_peserta: 0 }
    });
    console.log(`Status Tolak Peserta 0: ${resTolakPeserta0.status} (${resTolakPeserta0.body.pesan})`);
    if (resTolakPeserta0.status !== 400 || resTolakPeserta0.body.sukses !== false) {
      throw new Error('Poin 2b Gagal: Jumlah peserta 0 harus ditolak 400');
    }

    // 2c. Tanggal lampau
    const resTolakTanggalLampau = await fetchJson('/pemesanan', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${p1Token}` },
      body: { ...bookingPayload, tanggal_kegiatan: '2023-01-01' }
    });
    console.log(`Status Tolak Tanggal Lampau: ${resTolakTanggalLampau.status} (${resTolakTanggalLampau.body.pesan})`);
    if (resTolakTanggalLampau.status !== 400 || resTolakTanggalLampau.body.sukses !== false) {
      throw new Error('Poin 2c Gagal: Tanggal lampau harus ditolak 400');
    }
    console.log('[PASS] Poin 2: Seluruh validasi penolakan pemesanan berfungsi dengan benar.');

    // =========================================================================
    // POIN 3: Unggah bukti valid berhasil (SEDANG_DIKONFIRMASI), .exe & >2MB ditolak
    // =========================================================================
    console.log('\n--- POIN 3: Pengujian unggah bukti pembayaran ---');

    // 3a. Tolak file .exe
    const formExe = new FormData();
    const exeBlob = new Blob(['fake executable binary content'], { type: 'application/x-msdownload' });
    formExe.append('bukti', exeBlob, 'virus.exe');

    const resTolakExe = await fetchJson(`/pembayaran/${pemesanan1.id}/bukti`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${p1Token}` },
      body: formExe
    });
    console.log(`Status Tolak .exe: ${resTolakExe.status} (${resTolakExe.body.pesan})`);
    if (resTolakExe.status !== 400 || resTolakExe.body.sukses !== false) {
      throw new Error('Poin 3a Gagal: File .exe harus ditolak');
    }

    // 3b. Tolak file > 2 MB
    const formBig = new FormData();
    const bigBlob = new Blob([new Uint8Array(2.5 * 1024 * 1024)], { type: 'image/png' });
    formBig.append('bukti', bigBlob, 'foto_besar.png');

    const resTolakBig = await fetchJson(`/pembayaran/${pemesanan1.id}/bukti`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${p1Token}` },
      body: formBig
    });
    console.log(`Status Tolak File > 2MB: ${resTolakBig.status} (${resTolakBig.body.pesan})`);
    if (resTolakBig.status !== 400 || resTolakBig.body.sukses !== false) {
      throw new Error('Poin 3b Gagal: File > 2 MB harus ditolak');
    }

    // 3c. Unggah bukti valid (PNG < 2 MB)
    const formValid = new FormData();
    const validBlob = new Blob(['simulated valid payment proof png image'], { type: 'image/png' });
    formValid.append('bukti', validBlob, 'struk_transfer.png');

    const resUploadValid = await fetchJson(`/pembayaran/${pemesanan1.id}/bukti`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${p1Token}` },
      body: formValid
    });
    console.log(`Status Upload Valid: ${resUploadValid.status} (${resUploadValid.body.pesan})`);
    console.log('Data Pembayaran:', resUploadValid.body.data);

    if (resUploadValid.status !== 200 || resUploadValid.body.data.status_pembayaran !== 'SEDANG_DIKONFIRMASI') {
      throw new Error('Poin 3c Gagal: Status pembayaran harus berubah ke SEDANG_DIKONFIRMASI');
    }
    console.log('[PASS] Poin 3: Validasi file (.exe, >2MB) berhasil ditolak dan file valid berhasil disimpan dengan status SEDANG_DIKONFIRMASI.');

    // =========================================================================
    // POIN 4: Pelanggan lain tidak bisa melihat/unggah bukti pemesanan orang lain
    // =========================================================================
    console.log('\n--- POIN 4: Uji isolasi data antar-pelanggan ---');

    // Pelanggan 2 melihat detail pemesanan Pelanggan 1
    const resP2LihatDetail = await fetchJson(`/pemesanan/${pemesanan1.id}`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${p2Token}` }
    });
    console.log(`Status P2 Akses Pemesanan P1: ${resP2LihatDetail.status} (${resP2LihatDetail.body.pesan})`);
    if (resP2LihatDetail.status !== 404) {
      throw new Error('Poin 4 Gagal: Pelanggan lain harus mendapat 404 saat mengakses pemesanan orang lain');
    }

    // Pelanggan 2 unggah bukti ke pemesanan Pelanggan 1
    const formP2 = new FormData();
    formP2.append('bukti', validBlob, 'p2_hack.png');
    const resP2Upload = await fetchJson(`/pembayaran/${pemesanan1.id}/bukti`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${p2Token}` },
      body: formP2
    });
    console.log(`Status P2 Unggah Bukti P1: ${resP2Upload.status} (${resP2Upload.body.pesan})`);
    if (resP2Upload.status !== 404) {
      throw new Error('Poin 4 Gagal: Pelanggan lain harus mendapat 404 saat unggah bukti ke pemesanan orang lain');
    }

    // Pelanggan 2 mengunduh bukti milik Pelanggan 1
    const resP2GetBukti = await fetchJson(`/pembayaran/${pemesanan1.id}/bukti`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${p2Token}` }
    });
    console.log(`Status P2 Unduh Bukti P1: ${resP2GetBukti.status}`);
    if (resP2GetBukti.status !== 404) {
      throw new Error('Poin 4 Gagal: Pelanggan lain harus mendapat 404 saat mengunduh bukti orang lain');
    }
    console.log('[PASS] Poin 4: Isolasi akses data antar-pelanggan terbukti aman (seluruhnya ditolak 404).');

    // =========================================================================
    // POIN 5: Alur Verifikasi DITOLAK -> Unggah Ulang -> Verifikasi LUNAS (Booking DIKONFIRMASI)
    // =========================================================================
    console.log('\n--- POIN 5: Verifikasi DITOLAK -> Unggah Ulang -> Verifikasi LUNAS ---');
    const pembayaranId = resUploadValid.body.data.id;

    // 5a. Admin verifikasi DITOLAK
    const resVerifTolak = await fetchJson(`/admin/pembayaran/${pembayaranId}/verifikasi`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${adminToken}` },
      body: { status: 'DITOLAK', catatan: 'Nominal transfer kurang Rp 5.000' }
    });
    console.log(`Status Verifikasi Ditolak: ${resVerifTolak.status} (${resVerifTolak.body.pesan})`);
    if (resVerifTolak.status !== 200 || resVerifTolak.body.data.status_pembayaran !== 'DITOLAK') {
      throw new Error('Poin 5a Gagal: Verifikasi DITOLAK gagal');
    }

    // Periksa status_booking pelanggan tetap MENUNGGU
    const resP1CekBooking = await fetchJson(`/pemesanan/${pemesanan1.id}`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${p1Token}` }
    });
    if (resP1CekBooking.body.data.status_booking !== 'MENUNGGU') {
      throw new Error('Poin 5a Gagal: status_booking harus tetap MENUNGGU saat pembayaran DITOLAK');
    }
    console.log('-> Status booking tetap MENUNGGU saat pembayaran DITOLAK.');

    // 5b. Pelanggan unggah ulang bukti baru
    const formReupload = new FormData();
    const reuploadBlob = new Blob(['simulated corrected payment proof'], { type: 'image/jpeg' });
    formReupload.append('bukti', reuploadBlob, 'struk_transfer_revisi.jpg');

    const resReupload = await fetchJson(`/pembayaran/${pemesanan1.id}/bukti`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${p1Token}` },
      body: formReupload
    });
    console.log(`Status Unggah Ulang: ${resReupload.status} (${resReupload.body.pesan})`);
    if (resReupload.status !== 200 || resReupload.body.data.status_pembayaran !== 'SEDANG_DIKONFIRMASI') {
      throw new Error('Poin 5b Gagal: Unggah ulang harus mengubah status ke SEDANG_DIKONFIRMASI');
    }

    // 5c. Admin verifikasi LUNAS
    const resVerifLunas = await fetchJson(`/admin/pembayaran/${pembayaranId}/verifikasi`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${adminToken}` },
      body: { status: 'LUNAS' }
    });
    console.log(`Status Verifikasi Lunas: ${resVerifLunas.status} (${resVerifLunas.body.pesan})`);
    if (resVerifLunas.status !== 200 || resVerifLunas.body.data.status_pembayaran !== 'LUNAS') {
      throw new Error('Poin 5c Gagal: Status pembayaran harus LUNAS');
    }

    // Cek status booking berubah menjadi DIKONFIRMASI
    const resP1CekBookingFinal = await fetchJson(`/pemesanan/${pemesanan1.id}`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${p1Token}` }
    });
    console.log(`Status Pemesanan Akhir: ${resP1CekBookingFinal.body.data.status_booking}`);
    if (resP1CekBookingFinal.body.data.status_booking !== 'DIKONFIRMASI') {
      throw new Error('Poin 5c Gagal: status_booking harus berubah menjadi DIKONFIRMASI saat LUNAS');
    }
    console.log('[PASS] Poin 5: Alur DITOLAK -> Unggah Ulang -> LUNAS dan sinkronisasi status booking DIKONFIRMASI sukses.');

    // =========================================================================
    // POIN 6: Verifikasi pada status yang BUKAN SEDANG_DIKONFIRMASI ditolak
    // =========================================================================
    console.log('\n--- POIN 6: Verifikasi pada status non-SEDANG_DIKONFIRMASI ---');
    // Pembayaran saat ini sudah LUNAS, jika diverifikasi lagi harus ditolak
    const resVerifUlang = await fetchJson(`/admin/pembayaran/${pembayaranId}/verifikasi`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${adminToken}` },
      body: { status: 'LUNAS' }
    });
    console.log(`Status Verifikasi pada Pembayaran LUNAS: ${resVerifUlang.status} (${resVerifUlang.body.pesan})`);
    if (resVerifUlang.status !== 400 || resVerifUlang.body.sukses !== false) {
      throw new Error('Poin 6 Gagal: Verifikasi pembayaran berstatus LUNAS harus ditolak 400');
    }
    console.log('[PASS] Poin 6: Verifikasi pada pembayaran yang bukan SEDANG_DIKONFIRMASI berhasil ditolak.');

    // =========================================================================
    // POIN 7: PEMILIK bisa melihat booking, tapi ditolak 403 saat ubah status booking atau verifikasi
    // =========================================================================
    console.log('\n--- POIN 7: Hak akses peran PEMILIK (Read-Only Booking, Ditolak 403 Mutasi) ---');

    // 7a. PEMILIK melihat daftar booking (GET /api/admin/booking)
    const resPemilikGetBookings = await fetchJson('/admin/booking', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${pemilikToken}` }
    });
    console.log(`Status PEMILIK GET /admin/booking: ${resPemilikGetBookings.status}`);
    console.log(`Total Booking Ditemukan: ${resPemilikGetBookings.body.data.total}`);
    if (resPemilikGetBookings.status !== 200 || !resPemilikGetBookings.body.data.bookings) {
      throw new Error('Poin 7a Gagal: PEMILIK harus bisa melihat daftar booking (200 OK)');
    }

    // 7b. PEMILIK melihat detail booking (GET /api/admin/booking/:id)
    const resPemilikGetDetail = await fetchJson(`/admin/booking/${pemesanan1.id}`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${pemilikToken}` }
    });
    console.log(`Status PEMILIK GET /admin/booking/:id: ${resPemilikGetDetail.status}`);
    if (resPemilikGetDetail.status !== 200 || !resPemilikGetDetail.body.data.kode) {
      throw new Error('Poin 7b Gagal: PEMILIK harus bisa melihat detail booking (200 OK)');
    }

    // 7c. PEMILIK mencoba mengubah status booking (POST /api/admin/booking/:id/status) -> Harap 403
    const resPemilikUbahStatus = await fetchJson(`/admin/booking/${pemesanan1.id}/status`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${pemilikToken}` },
      body: { status_booking: 'SELESAI' }
    });
    console.log(`Status PEMILIK Ubah Status Booking: ${resPemilikUbahStatus.status} (${resPemilikUbahStatus.body.pesan})`);
    if (resPemilikUbahStatus.status !== 403 || resPemilikUbahStatus.body.sukses !== false) {
      throw new Error('Poin 7c Gagal: PEMILIK harus mendapat 403 Forbidden saat mengubah status booking');
    }

    // 7d. PEMILIK mencoba memverifikasi pembayaran (POST /api/admin/pembayaran/:id/verifikasi) -> Harap 403
    const resPemilikVerif = await fetchJson(`/admin/pembayaran/${pembayaranId}/verifikasi`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${pemilikToken}` },
      body: { status: 'LUNAS' }
    });
    console.log(`Status PEMILIK Verifikasi Pembayaran: ${resPemilikVerif.status} (${resPemilikVerif.body.pesan})`);
    if (resPemilikVerif.status !== 403 || resPemilikVerif.body.sukses !== false) {
      throw new Error('Poin 7d Gagal: PEMILIK harus mendapat 403 Forbidden saat memverifikasi pembayaran');
    }
    console.log('[PASS] Poin 7: Peran PEMILIK berhasil melihat booking dan terbukti ditolak (403) saat mutasi data.');

    console.log('\n===============================================================');
    console.log('SEMUA KRITERIA TAHAP 2 BERHASIL DILALUI DENGAN SUKSES 100%!');
    console.log('===============================================================\n');

  } catch (err) {
    console.error('\nGAGAL VERIFIKASI TAHAP 2:', err.message);
    exitCode = 1;
  } finally {
    if (server) {
      server.close();
    }
    await sequelize.close();
    process.exit(exitCode);
  }
}

runTahap2Verification();
