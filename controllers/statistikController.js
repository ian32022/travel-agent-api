const { QueryTypes, Op } = require('sequelize');
const { sequelize, Pemesanan, Pembayaran, Paket } = require('../models');
const { resolvePeriode, generateTimeSequence, getWIBNow, formatDateYMD } = require('../utils/dateHelper');

const getStatistikPemilik = async (req, res) => {
  try {
    const { periode, dari, sampai, interval } = req.query;

    let resolved;
    try {
      resolved = resolvePeriode(periode, dari, sampai, interval);
    } catch (err) {
      return res.status(400).json({
        sukses: false,
        pesan: err.message
      });
    }

    const startDateTime = `${resolved.dari}T00:00:00+07:00`;
    const endDateTime = `${resolved.sampai}T23:59:59.999+07:00`;

    // 1. Agregasi Ringkasan Utama (LUNAS berdasarkan verified_at)
    const ringkasanLunas = await sequelize.query(`
      SELECT 
        COALESCE(SUM(pm.total_biaya), 0) AS total_pendapatan,
        COUNT(pb.id) AS jumlah_transaksi_lunas
      FROM pembayaran pb
      JOIN pemesanan pm ON pb.pemesanan_id = pm.id
      WHERE pb.status_pembayaran = 'LUNAS'
        AND pb.verified_at >= :startDateTime
        AND pb.verified_at <= :endDateTime
    `, {
      replacements: { startDateTime, endDateTime },
      type: QueryTypes.SELECT
    });

    const total_pendapatan = Number(ringkasanLunas[0].total_pendapatan) || 0;
    const jumlah_transaksi_lunas = Number(ringkasanLunas[0].jumlah_transaksi_lunas) || 0;
    const rata_rata_nilai_transaksi = jumlah_transaksi_lunas > 0
      ? Math.round(total_pendapatan / jumlah_transaksi_lunas)
      : 0;

    // Jumlah pemesanan dibuat pada rentang periode
    const createdOrders = await sequelize.query(`
      SELECT COUNT(*) AS total_dibuat
      FROM pemesanan
      WHERE created_at >= :startDateTime
        AND created_at <= :endDateTime
    `, {
      replacements: { startDateTime, endDateTime },
      type: QueryTypes.SELECT
    });
    const jumlah_pemesanan_dibuat = Number(createdOrders[0].total_dibuat) || 0;

    // Nilai menunggu konfirmasi (total biaya pembayaran SEDANG_DIKONFIRMASI)
    const pendingOrders = await sequelize.query(`
      SELECT COALESCE(SUM(pm.total_biaya), 0) AS nilai_menunggu
      FROM pembayaran pb
      JOIN pemesanan pm ON pb.pemesanan_id = pm.id
      WHERE pb.status_pembayaran = 'SEDANG_DIKONFIRMASI'
        AND pb.updated_at >= :startDateTime
        AND pb.updated_at <= :endDateTime
    `, {
      replacements: { startDateTime, endDateTime },
      type: QueryTypes.SELECT
    });
    const nilai_menunggu_konfirmasi = Number(pendingOrders[0].nilai_menunggu) || 0;

    // Jumlah pembayaran ditolak
    const rejectedPayments = await sequelize.query(`
      SELECT COUNT(*) AS total_ditolak
      FROM pembayaran
      WHERE status_pembayaran = 'DITOLAK'
        AND updated_at >= :startDateTime
        AND updated_at <= :endDateTime
    `, {
      replacements: { startDateTime, endDateTime },
      type: QueryTypes.SELECT
    });
    const jumlah_ditolak = Number(rejectedPayments[0].total_ditolak) || 0;

    // 2. Agregasi Grafik Waktu
    const formatSql = resolved.interval === 'harian' ? 'YYYY-MM-DD' : 'YYYY-MM';
    const grafikRaw = await sequelize.query(`
      SELECT 
        TO_CHAR(pb.verified_at AT TIME ZONE 'Asia/Jakarta', '${formatSql}') AS label,
        COALESCE(SUM(pm.total_biaya), 0) AS pendapatan,
        COUNT(pb.id) AS jumlah_transaksi
      FROM pembayaran pb
      JOIN pemesanan pm ON pb.pemesanan_id = pm.id
      WHERE pb.status_pembayaran = 'LUNAS'
        AND pb.verified_at >= :startDateTime
        AND pb.verified_at <= :endDateTime
      GROUP BY TO_CHAR(pb.verified_at AT TIME ZONE 'Asia/Jakarta', '${formatSql}')
      ORDER BY label ASC
    `, {
      replacements: { startDateTime, endDateTime },
      type: QueryTypes.SELECT
    });

    const grafikMap = {};
    grafikRaw.forEach(item => {
      grafikMap[item.label] = {
        pendapatan: Number(item.pendapatan) || 0,
        jumlah_transaksi: Number(item.jumlah_transaksi) || 0
      };
    });

    const timeLabels = generateTimeSequence(resolved.dari, resolved.sampai, resolved.interval);
    const grafik = timeLabels.map(label => ({
      label,
      pendapatan: grafikMap[label] ? grafikMap[label].pendapatan : 0,
      jumlah_transaksi: grafikMap[label] ? grafikMap[label].jumlah_transaksi : 0
    }));

    // 3. Agregasi Per Kategori
    const perKategoriRaw = await sequelize.query(`
      SELECT 
        k.nama AS kategori,
        COALESCE(SUM(pm.total_biaya), 0) AS pendapatan,
        COUNT(pb.id) AS jumlah_transaksi
      FROM pembayaran pb
      JOIN pemesanan pm ON pb.pemesanan_id = pm.id
      JOIN paket pk ON pm.paket_id = pk.id
      JOIN kategori k ON pk.kategori_id = k.id
      WHERE pb.status_pembayaran = 'LUNAS'
        AND pb.verified_at >= :startDateTime
        AND pb.verified_at <= :endDateTime
      GROUP BY k.id, k.nama
      ORDER BY pendapatan DESC
    `, {
      replacements: { startDateTime, endDateTime },
      type: QueryTypes.SELECT
    });

    const per_kategori = perKategoriRaw.map(row => ({
      kategori: row.kategori,
      pendapatan: Number(row.pendapatan) || 0,
      jumlah_transaksi: Number(row.jumlah_transaksi) || 0
    }));

    // 4. Agregasi Paket Terlaris (Top 5)
    const paketTerlarisRaw = await sequelize.query(`
      SELECT 
        pk.nama AS nama_paket,
        COUNT(pb.id) AS jumlah_transaksi,
        COALESCE(SUM(pm.total_biaya), 0) AS pendapatan
      FROM pembayaran pb
      JOIN pemesanan pm ON pb.pemesanan_id = pm.id
      JOIN paket pk ON pm.paket_id = pk.id
      WHERE pb.status_pembayaran = 'LUNAS'
        AND pb.verified_at >= :startDateTime
        AND pb.verified_at <= :endDateTime
      GROUP BY pk.id, pk.nama
      ORDER BY pendapatan DESC
      LIMIT 5
    `, {
      replacements: { startDateTime, endDateTime },
      type: QueryTypes.SELECT
    });

    const paket_terlaris = paketTerlarisRaw.map(row => ({
      nama_paket: row.nama_paket,
      jumlah_transaksi: Number(row.jumlah_transaksi) || 0,
      pendapatan: Number(row.pendapatan) || 0
    }));

    const pesan = jumlah_transaksi_lunas === 0
      ? 'Data belum tersedia untuk periode ini'
      : 'Statistik keuangan berhasil diambil.';

    return res.status(200).json({
      sukses: true,
      pesan,
      data: {
        periode: {
          dari: resolved.dari,
          sampai: resolved.sampai,
          interval: resolved.interval
        },
        ringkasan: {
          total_pendapatan,
          jumlah_transaksi_lunas,
          rata_rata_nilai_transaksi,
          jumlah_pemesanan_dibuat,
          nilai_menunggu_konfirmasi,
          jumlah_ditolak
        },
        grafik,
        per_kategori,
        paket_terlaris
      }
    });
  } catch (error) {
    console.error('Error saat mengambil statistik keuangan pemilik:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil data statistik keuangan.'
    });
  }
};

module.exports = {
  getStatistikPemilik
};
