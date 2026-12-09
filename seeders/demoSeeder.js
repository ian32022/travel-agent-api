require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { sequelize, User, Paket, Pemesanan, Pembayaran } = require('../models');
const {
  DEMO_BUKTI_RELATIVE_PATH,
  ensureDemoBuktiFile,
  deleteBuktiFiles
} = require('./demoBuktiHelper');

async function seedDemo() {
  console.log('=== MEMULAI GENERASI DATA DEMO (SEED:DEMO) ===');
  try {
    await sequelize.authenticate();

    if (ensureDemoBuktiFile()) {
      console.log(`File placeholder bukti demo dibuat: ${DEMO_BUKTI_RELATIVE_PATH}`);
    }

    // 1. Bersihkan data demo lama jika sudah ada agar aman dijalankan ulang (idempotent)
    const existingDemoUsers = await User.findAll({
      where: { email: { [Op.like]: '%@demo.local' } }
    });

    if (existingDemoUsers.length > 0) {
      console.log(`Membersihkan ${existingDemoUsers.length} akun demo lama...`);
      const userIds = existingDemoUsers.map(u => u.id);
      const orders = await Pemesanan.findAll({ where: { user_id: { [Op.in]: userIds } } });
      const orderIds = orders.map(o => o.id);
      let oldBuktiPaths = [];

      if (orderIds.length > 0) {
        const oldPayments = await Pembayaran.findAll({
          where: { pemesanan_id: { [Op.in]: orderIds } },
          attributes: ['bukti_path']
        });
        oldBuktiPaths = oldPayments.map(p => p.bukti_path);

        await Pembayaran.destroy({ where: { pemesanan_id: { [Op.in]: orderIds } } });
        await Pemesanan.destroy({ where: { id: { [Op.in]: orderIds } } });
      }
      await User.destroy({ where: { id: { [Op.in]: userIds } } });

      const { deleted } = deleteBuktiFiles(oldBuktiPaths);
      if (deleted.length > 0) {
        console.log(`Menghapus ${deleted.length} berkas bukti demo lama (demo_bukti.png dipertahankan).`);
      }
    }

    // 2. Buat akun pelanggan demo
    const defaultPasswordHash = await bcrypt.hash('Demo12345!', 10);
    const demoUsersData = [
      { nama_lengkap: 'Andi Pratama', email: 'andi.pratama@demo.local', no_telepon: '08121111001' },
      { nama_lengkap: 'Siti Rahma', email: 'siti.rahma@demo.local', no_telepon: '08121111002' },
      { nama_lengkap: 'Dewi Lestari', email: 'dewi.lestari@demo.local', no_telepon: '08121111003' },
      { nama_lengkap: 'Reza Firmansyah', email: 'reza.firmansyah@demo.local', no_telepon: '08121111004' },
      { nama_lengkap: 'Maya Kartika', email: 'maya.kartika@demo.local', no_telepon: '08121111005' }
    ];

    const demoUsers = await User.bulkCreate(
      demoUsersData.map(u => ({ ...u, password_hash: defaultPasswordHash, role: 'PELANGGAN' }))
    );
    console.log(`Berhasil membuat ${demoUsers.length} akun pelanggan demo.`);

    // 3. Ambil paket yang tersedia dan admin
    const pakets = await Paket.findAll({ where: { tersedia: true } });
    if (pakets.length === 0) {
      throw new Error('Tidak ada paket aktif di database. Jalankan server terlebih dahulu untuk menjalankan seeder awal.');
    }

    const admin = await User.findOne({ where: { role: 'ADMIN' } });
    const adminId = admin ? String(admin.id) : '1';

    // 4. Susun 40 pemesanan selama 3 bulan terakhir (mis. September, Oktober, November 2026)
    // Campuran: 26 LUNAS (dominan), 6 SEDANG_DIKONFIRMASI, 4 DITOLAK, 4 BELUM_BAYAR
    const statusPlan = [
      ...Array(26).fill('LUNAS'),
      ...Array(6).fill('SEDANG_DIKONFIRMASI'),
      ...Array(4).fill('DITOLAK'),
      ...Array(4).fill('BELUM_BAYAR')
    ];

    // Acak urutan status agar terdistribusi merata
    statusPlan.sort(() => Math.random() - 0.5);

    const now = new Date();
    let totalLunasRevenue = 0;
    let countLunas = 0;
    let countSedang = 0;
    let countDitolak = 0;
    let countBelum = 0;

    for (let i = 0; i < statusPlan.length; i++) {
      const statusPembayaran = statusPlan[i];
      const user = demoUsers[i % demoUsers.length];
      const paket = pakets[i % pakets.length];

      // Tanggal dibuat mundur antara 1 hingga 85 hari yang lalu
      const daysAgo = Math.floor((85 / statusPlan.length) * (statusPlan.length - 1 - i)) + Math.floor(Math.random() * 2);
      const createdAt = new Date(now.getTime() - (daysAgo * 24 * 60 * 60 * 1000));
      
      const tanggalKegiatan = new Date(createdAt.getTime() + (7 * 24 * 60 * 60 * 1000)).toISOString().split('T')[0];
      const jumlahPeserta = Math.floor(Math.random() * 5) + 2; // 2 - 6 peserta
      const hargaSatuan = Number(paket.harga) || 50000;
      const totalBiaya = hargaSatuan * jumlahPeserta;

      const yyyy = createdAt.getFullYear();
      const mm = String(createdAt.getMonth() + 1).padStart(2, '0');
      const dd = String(createdAt.getDate()).padStart(2, '0');
      const randomSuffix = String(i + 1).padStart(4, '0');
      const kode = `TRV-${yyyy}${mm}${dd}-D${randomSuffix}`;

      let statusBooking = 'MENUNGGU';
      let verifiedAt = null;
      let uploadedAt = null;
      let verifikator = null;
      let buktiPath = null;

      if (statusPembayaran === 'LUNAS') {
        statusBooking = 'DIKONFIRMASI';
        uploadedAt = new Date(createdAt.getTime() + (2 * 60 * 60 * 1000));
        verifiedAt = new Date(uploadedAt.getTime() + (4 * 60 * 60 * 1000));
        verifikator = adminId;
        buktiPath = DEMO_BUKTI_RELATIVE_PATH;
        totalLunasRevenue += totalBiaya;
        countLunas++;
      } else if (statusPembayaran === 'SEDANG_DIKONFIRMASI') {
        statusBooking = 'MENUNGGU';
        uploadedAt = new Date(createdAt.getTime() + (1 * 60 * 60 * 1000));
        buktiPath = DEMO_BUKTI_RELATIVE_PATH;
        countSedang++;
      } else if (statusPembayaran === 'DITOLAK') {
        statusBooking = 'MENUNGGU';
        uploadedAt = new Date(createdAt.getTime() + (2 * 60 * 60 * 1000));
        verifiedAt = new Date(uploadedAt.getTime() + (3 * 60 * 60 * 1000));
        verifikator = adminId;
        buktiPath = DEMO_BUKTI_RELATIVE_PATH;
        countDitolak++;
      } else {
        // BELUM_BAYAR
        statusBooking = 'MENUNGGU';
        countBelum++;
      }

      const pemesanan = await Pemesanan.create({
        kode,
        user_id: user.id,
        paket_id: paket.id,
        jumlah_peserta: jumlahPeserta,
        tanggal_kegiatan: tanggalKegiatan,
        catatan: `Catatan pemesanan demo #${i + 1}`,
        metode_pembayaran: i % 2 === 0 ? 'TRANSFER_BANK' : 'QRIS',
        total_biaya: totalBiaya,
        status_booking: statusBooking,
        createdAt,
        updatedAt: verifiedAt || uploadedAt || createdAt
      }, { silent: true });

      await Pembayaran.create({
        pemesanan_id: pemesanan.id,
        status_pembayaran: statusPembayaran,
        bukti_path: buktiPath,
        uploaded_at: uploadedAt,
        verified_at: verifiedAt,
        diverifikasi_oleh: verifikator,
        createdAt,
        updatedAt: verifiedAt || uploadedAt || createdAt
      }, { silent: true });
    }

    console.log('\n--- RINGKASAN DATA DEMO BERHASIL DIBUAT ---');
    console.log(`Total Pemesanan Dibuat    : ${statusPlan.length}`);
    console.log(`- LUNAS (Dominan)         : ${countLunas}`);
    console.log(`- SEDANG_DIKONFIRMASI     : ${countSedang}`);
    console.log(`- DITOLAK                 : ${countDitolak}`);
    console.log(`- BELUM_BAYAR             : ${countBelum}`);
    console.log(`Total Pendapatan LUNAS    : Rp ${totalLunasRevenue.toLocaleString('id-ID')}`);
    console.log('Akun demo bertanda domain : @demo.local');
    console.log('Script ini aman dijalankan ulang kapan saja tanpa menduplikasi data.');
    console.log('============================================\n');

  } catch (error) {
    console.error('Gagal membuat data demo:', error);
    if (require.main === module) {
      process.exit(1);
    } else {
      throw error;
    }
  }
}

if (require.main === module) {
  seedDemo().finally(() => sequelize.close());
}

module.exports = seedDemo;
