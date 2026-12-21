const { Op } = require('sequelize');
const { Pemesanan, User, Paket, Pembayaran, Kategori } = require('../models');

const MAX_LIMIT = 50;
const VALID_STATUS_BOOKING = ['MENUNGGU', 'DIKONFIRMASI', 'SELESAI', 'DIBATALKAN'];
const VALID_STATUS_PEMBAYARAN = ['BELUM_BAYAR', 'SEDANG_DIKONFIRMASI', 'LUNAS', 'DITOLAK'];

const getRiwayatStaf = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const { status_pembayaran, status_booking, dari, sampai, q } = req.query;
    const wherePemesanan = {};

    if (status_booking) {
      if (!VALID_STATUS_BOOKING.includes(status_booking)) {
        return res.status(400).json({
          sukses: false,
          pesan: `Status booking tidak valid. Pilihan: ${VALID_STATUS_BOOKING.join(', ')}.`
        });
      }
      wherePemesanan.status_booking = status_booking;
    }

    if (dari && sampai) {
      wherePemesanan.createdAt = {
        [Op.between]: [
          new Date(`${dari}T00:00:00+07:00`),
          new Date(`${sampai}T23:59:59.999+07:00`)
        ]
      };
    } else if (dari) {
      wherePemesanan.createdAt = {
        [Op.gte]: new Date(`${dari}T00:00:00+07:00`)
      };
    } else if (sampai) {
      wherePemesanan.createdAt = {
        [Op.lte]: new Date(`${sampai}T23:59:59.999+07:00`)
      };
    }

    if (q) {
      wherePemesanan[Op.or] = [
        { kode: { [Op.iLike]: `%${q}%` } },
        { '$user.nama_lengkap$': { [Op.iLike]: `%${q}%` } }
      ];
    }

    const wherePembayaran = {};
    if (status_pembayaran) {
      if (!VALID_STATUS_PEMBAYARAN.includes(status_pembayaran)) {
        return res.status(400).json({
          sukses: false,
          pesan: `Status pembayaran tidak valid. Pilihan: ${VALID_STATUS_PEMBAYARAN.join(', ')}.`
        });
      }
      wherePembayaran.status_pembayaran = status_pembayaran;
    }

    const { count, rows } = await Pemesanan.findAndCountAll({
      where: wherePemesanan,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'nama_lengkap', 'email', 'no_telepon']
        },
        {
          model: Paket,
          as: 'paket',
          attributes: ['id', 'nama', 'harga', 'satuan']
        },
        {
          model: Pembayaran,
          as: 'pembayaran',
          where: Object.keys(wherePembayaran).length > 0 ? wherePembayaran : undefined,
          required: Object.keys(wherePembayaran).length > 0
        }
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
      distinct: true
    });

    if (rows.length === 0) {
      return res.status(200).json({
        sukses: true,
        pesan: 'Histori masih kosong',
        total: 0,
        page,
        limit,
        totalPages: 0,
        data: []
      });
    }

    const formattedData = rows.map((item) => ({
      kode: item.kode,
      nama_pelanggan: item.user ? item.user.nama_lengkap : null,
      nama_paket: item.paket ? item.paket.nama : null,
      jumlah_peserta: item.jumlah_peserta,
      total_biaya: Number(item.total_biaya),
      status_booking: item.status_booking,
      status_pembayaran: item.pembayaran ? item.pembayaran.status_pembayaran : null,
      created_at: item.createdAt,
      ada_bukti: Boolean(item.pembayaran && item.pembayaran.bukti_path)
    }));

    return res.status(200).json({
      sukses: true,
      pesan: 'Histori pemesanan berhasil diambil.',
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
      data: formattedData
    });
  } catch (error) {
    console.error('Error saat mengambil riwayat staf:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil riwayat pemesanan.'
    });
  }
};

const getDetailRiwayatStaf = async (req, res) => {
  try {
    const { id } = req.params;

    const pemesanan = await Pemesanan.findByPk(id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'nama_lengkap', 'email', 'no_telepon']
        },
        {
          model: Paket,
          as: 'paket',
          include: [{ model: Kategori, as: 'kategori', attributes: ['id', 'nama'] }]
        },
        {
          model: Pembayaran,
          as: 'pembayaran'
        }
      ]
    });

    if (!pemesanan) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Riwayat pemesanan tidak ditemukan.'
      });
    }

    let nama_verifikator = null;
    if (pemesanan.pembayaran && pemesanan.pembayaran.diverifikasi_oleh) {
      const verifikator = await User.findByPk(pemesanan.pembayaran.diverifikasi_oleh, {
        attributes: ['id', 'nama_lengkap']
      });
      if (verifikator) {
        nama_verifikator = verifikator.nama_lengkap;
      }
    }

    const detailData = {
      id: pemesanan.id,
      kode: pemesanan.kode,
      jumlah_peserta: pemesanan.jumlah_peserta,
      tanggal_kegiatan: pemesanan.tanggal_kegiatan,
      catatan: pemesanan.catatan,
      metode_pembayaran: pemesanan.metode_pembayaran,
      total_biaya: Number(pemesanan.total_biaya),
      status_booking: pemesanan.status_booking,
      created_at: pemesanan.createdAt,
      updated_at: pemesanan.updatedAt,
      pelanggan: pemesanan.user,
      paket: pemesanan.paket,
      pembayaran: pemesanan.pembayaran ? {
        id: pemesanan.pembayaran.id,
        status_pembayaran: pemesanan.pembayaran.status_pembayaran,
        bukti_path: pemesanan.pembayaran.bukti_path,
        bukti_url: pemesanan.pembayaran.bukti_path ? `/api/pembayaran/${pemesanan.id}/bukti` : null,
        uploaded_at: pemesanan.pembayaran.uploaded_at,
        verified_at: pemesanan.pembayaran.verified_at,
        diverifikasi_oleh: pemesanan.pembayaran.diverifikasi_oleh,
        nama_verifikator: nama_verifikator
      } : null
    };

    return res.status(200).json({
      sukses: true,
      pesan: 'Detail riwayat pemesanan berhasil diambil.',
      data: detailData
    });
  } catch (error) {
    console.error('Error saat mengambil detail riwayat staf:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil detail riwayat pemesanan.'
    });
  }
};

module.exports = {
  getRiwayatStaf,
  getDetailRiwayatStaf
};
