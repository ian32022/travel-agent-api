const { Op } = require('sequelize');
const { Pemesanan, User, Paket, Pembayaran, Kategori } = require('../models');

const MAX_LIMIT = 50;
const VALID_STATUS_BOOKING = ['MENUNGGU', 'DIKONFIRMASI', 'SELESAI', 'DIBATALKAN'];
const ALLOWED_STATUS_TRANSITIONS = {
  MENUNGGU: ['DIKONFIRMASI', 'DIBATALKAN'],
  DIKONFIRMASI: ['SELESAI', 'DIBATALKAN'],
  SELESAI: [],
  DIBATALKAN: []
};

const getAllBooking = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const { status, q } = req.query;
    const whereClause = {};

    if (status) {
      if (!VALID_STATUS_BOOKING.includes(status)) {
        return res.status(400).json({
          sukses: false,
          pesan: `Status booking tidak valid. Pilihan: ${VALID_STATUS_BOOKING.join(', ')}.`
        });
      }
      whereClause.status_booking = status;
    }

    if (q) {
      whereClause[Op.or] = [
        { kode: { [Op.iLike]: `%${q}%` } },
        { '$user.nama_lengkap$': { [Op.iLike]: `%${q}%` } }
      ];
    }

    const { count, rows } = await Pemesanan.findAndCountAll({
      where: whereClause,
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
          attributes: ['id', 'status_pembayaran', 'bukti_path', 'uploaded_at', 'verified_at']
        }
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
      distinct: true
    });

    return res.status(200).json({
      sukses: true,
      pesan: 'Daftar booking berhasil diambil.',
      data: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit),
        bookings: rows
      }
    });
  } catch (error) {
    console.error('Error saat mengambil daftar booking staf:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil daftar booking.'
    });
  }
};

const getBookingById = async (req, res) => {
  try {
    const { id } = req.params;

    const booking = await Pemesanan.findByPk(id, {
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

    if (!booking) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Booking tidak ditemukan.'
      });
    }

    return res.status(200).json({
      sukses: true,
      pesan: 'Detail booking berhasil diambil.',
      data: booking
    });
  } catch (error) {
    console.error('Error saat mengambil detail booking staf:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil detail booking.'
    });
  }
};

const updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status_booking } = req.body;

    if (!status_booking || !VALID_STATUS_BOOKING.includes(status_booking)) {
      return res.status(400).json({
        sukses: false,
        pesan: `Status booking tidak valid. Pilihan: ${VALID_STATUS_BOOKING.join(', ')}.`
      });
    }

    const booking = await Pemesanan.findByPk(id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'nama_lengkap', 'email']
        },
        {
          model: Pembayaran,
          as: 'pembayaran'
        }
      ]
    });

    if (!booking) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Booking tidak ditemukan.'
      });
    }

    const currentStatus = booking.status_booking;
    const allowedNextStatuses = ALLOWED_STATUS_TRANSITIONS[currentStatus];

    if (!allowedNextStatuses) {
      return res.status(400).json({
        sukses: false,
        pesan: `Status booking saat ini (${currentStatus}) tidak valid.`
      });
    }

    if (!allowedNextStatuses.includes(status_booking)) {
      const pesan = allowedNextStatuses.length === 0
        ? `Booking dengan status ${currentStatus} tidak dapat diubah lagi.`
        : `Transisi status booking dari ${currentStatus} ke ${status_booking} tidak diizinkan.`;

      return res.status(400).json({
        sukses: false,
        pesan
      });
    }

    if (status_booking === 'SELESAI') {
      const statusPembayaran = booking.pembayaran ? booking.pembayaran.status_pembayaran : null;
      if (statusPembayaran !== 'LUNAS') {
        return res.status(400).json({
          sukses: false,
          pesan: 'Status booking SELESAI hanya dapat ditetapkan jika pembayaran sudah LUNAS.'
        });
      }
    }

    booking.status_booking = status_booking;
    await booking.save();

    return res.status(200).json({
      sukses: true,
      pesan: 'Status booking berhasil diperbarui.',
      data: booking
    });
  } catch (error) {
    console.error('Error saat memperbarui status booking:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat memperbarui status booking.'
    });
  }
};

module.exports = {
  getAllBooking,
  getBookingById,
  updateBookingStatus
};
