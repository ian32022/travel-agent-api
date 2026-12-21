require('dotenv').config();
const { Op } = require('sequelize');
const { sequelize, User, Pemesanan, Pembayaran } = require('../models');
const { deleteBuktiFiles } = require('./demoBuktiHelper');

async function unseedDemo() {
  console.log('=== MEMULAI PENGHAPUSAN DATA DEMO (UNSEED) ===');
  try {
    await sequelize.authenticate();

    // 1. Cari seluruh user demo bertanda @demo.local
    const demoUsers = await User.findAll({
      where: {
        email: { [Op.iLike]: '%@demo.local' }
      }
    });

    if (demoUsers.length === 0) {
      console.log('Tidak ada akun demo (@demo.local) yang ditemukan. Database bersih dari data demo.');
      return;
    }

    const demoUserIds = demoUsers.map(u => u.id);

    // 2. Cari seluruh pemesanan yang dibuat oleh user demo
    const demoPemesanans = await Pemesanan.findAll({
      where: {
        user_id: { [Op.in]: demoUserIds }
      }
    });

    const demoPemesananIds = demoPemesanans.map(p => p.id);

    // Kumpulkan path bukti sebelum data pembayaran dihapus.
    let buktiPaths = [];
    if (demoPemesananIds.length > 0) {
      const demoPayments = await Pembayaran.findAll({
        where: {
          pemesanan_id: { [Op.in]: demoPemesananIds }
        },
        attributes: ['bukti_path']
      });
      buktiPaths = demoPayments.map(p => p.bukti_path);
    }

    // 3. Hapus data pembayaran terkait dalam transaksi
    const t = await sequelize.transaction();
    try {
      let deletedPembayaranCount = 0;
      if (demoPemesananIds.length > 0) {
        deletedPembayaranCount = await Pembayaran.destroy({
          where: {
            pemesanan_id: { [Op.in]: demoPemesananIds }
          },
          transaction: t
        });
      }

      let deletedPemesananCount = 0;
      if (demoPemesananIds.length > 0) {
        deletedPemesananCount = await Pemesanan.destroy({
          where: {
            id: { [Op.in]: demoPemesananIds }
          },
          transaction: t
        });
      }

      const deletedUserCount = await User.destroy({
        where: {
          id: { [Op.in]: demoUserIds }
        },
        transaction: t
      });

      await t.commit();

      // Hapus objek bukti di Supabase Storage setelah data database berhasil dihapus.
      let deletedBukti = [];
      try {
        ({ deleted: deletedBukti } = await deleteBuktiFiles(buktiPaths));
      } catch (fileError) {
        console.error('Gagal menghapus objek bukti demo:', fileError.message);
      }

      console.log('--- RINGKASAN PENGHAPUSAN DATA DEMO ---');
      console.log(`- Akun demo terhapus: ${deletedUserCount}`);
      console.log(`- Pemesanan demo terhapus: ${deletedPemesananCount}`);
      console.log(`- Pembayaran demo terhapus: ${deletedPembayaranCount}`);
      console.log(`- Objek bukti demo terhapus: ${deletedBukti.length}`);
      console.log('- demo_bukti.png dipertahankan sebagai placeholder.');
      console.log('Data asli (admin, pemilik, paket, pelanggan asli) TETAP AMAN.');
      console.log('========================================');
    } catch (err) {
      await t.rollback();
      throw err;
    }
  } catch (error) {
    console.error('Gagal menghapus data demo:', error);
    if (require.main === module) {
      process.exit(1);
    } else {
      throw error;
    }
  }
}

if (require.main === module) {
  unseedDemo().finally(() => sequelize.close());
}

module.exports = unseedDemo;
