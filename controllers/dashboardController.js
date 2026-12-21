const { QueryTypes, Op } = require('sequelize');
const { sequelize, Pemesanan, Pembayaran, Paket } = require('../models');
const { getWIBNow, formatDateYMD, resolvePeriode } = require('../utils/dateHelper');

const getAdminDashboard = async (req, res) => {
  try {
    const todayStr = formatDateYMD(getWIBNow());
    const startOfToday = new Date(`${todayStr}T00:00:00+07:00`);

    const [jumlah_menunggu_verifikasi, jumlah_booking_menunggu, jumlah_pemesanan_hari_ini, jumlah_paket_tersedia] = await Promise.all([
      Pembayaran.count({ where: { status_pembayaran: 'SEDANG_DIKONFIRMASI' } }),
      Pemesanan.count({ where: { status_booking: 'MENUNGGU' } }),
      Pemesanan.count({ where: { createdAt: { [Op.gte]: startOfToday } } }),
      Paket.count({ where: { tersedia: true } })
    ]);

    return res.status(200).json({
      sukses: true,
      pesan: 'Dashboard admin berhasil diambil.',
      data: {
        jumlah_menunggu_verifikasi,
        jumlah_booking_menunggu,
        jumlah_pemesanan_hari_ini,
        jumlah_paket_tersedia
      }
    });
  } catch (error) {
    console.error('Error saat mengambil dashboard admin:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat memuat dashboard admin.'
    });
  }
};

const getPemilikDashboard = async (req, res) => {
  try {
    const { dari, sampai } = resolvePeriode('bulan_ini');
    const startDateTime = `${dari}T00:00:00+07:00`;
    const endDateTime = `${sampai}T23:59:59.999+07:00`;

    const todayStr = formatDateYMD(getWIBNow());
    const startOfToday = new Date(`${todayStr}T00:00:00+07:00`);

    const [lunasResult, jumlah_menunggu_konfirmasi, jumlah_pemesanan_hari_ini] = await Promise.all([
      sequelize.query(`
        SELECT 
          COALESCE(SUM(pm.total_biaya), 0) AS total_pendapatan,
          COUNT(pb.id) AS jumlah_transaksi
        FROM pembayaran pb
        JOIN pemesanan pm ON pb.pemesanan_id = pm.id
        WHERE pb.status_pembayaran = 'LUNAS'
          AND pb.verified_at >= :startDateTime
          AND pb.verified_at <= :endDateTime
      `, {
        replacements: { startDateTime, endDateTime },
        type: QueryTypes.SELECT
      }),
      Pembayaran.count({ where: { status_pembayaran: 'SEDANG_DIKONFIRMASI' } }),
      Pemesanan.count({ where: { createdAt: { [Op.gte]: startOfToday } } })
    ]);

    const total_pendapatan_bulan_ini = Number(lunasResult[0].total_pendapatan) || 0;
    const jumlah_transaksi_lunas_bulan_ini = Number(lunasResult[0].jumlah_transaksi) || 0;

    return res.status(200).json({
      sukses: true,
      pesan: 'Dashboard pemilik berhasil diambil.',
      data: {
        total_pendapatan_bulan_ini,
        jumlah_transaksi_lunas_bulan_ini,
        jumlah_menunggu_konfirmasi,
        jumlah_pemesanan_hari_ini
      }
    });
  } catch (error) {
    console.error('Error saat mengambil dashboard pemilik:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat memuat dashboard pemilik.'
    });
  }
};

module.exports = {
  getAdminDashboard,
  getPemilikDashboard
};
