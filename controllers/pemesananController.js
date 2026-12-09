const crypto = require('crypto');
const { Pemesanan, Pembayaran, Paket, Kategori, sequelize } = require('../models');
const { isValidMetodePembayaran } = require('../config/metodePembayaran');
const { getWIBNow, formatDateYMD } = require('../utils/dateHelper');

// Helper membuat kode pemesanan unik TRV-YYYYMMDD-XXXX
const generateKodePemesanan = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const randomChars = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `TRV-${yyyy}${mm}${dd}-${randomChars}`;
};

// Memastikan tanggal benar-benar ada di kalender (menolak 2026-02-30, 2026-13-45, dll).
const isValidCalendarDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const createPemesanan = async (req, res) => {
  try {
    const { paket_id, jumlah_peserta, tanggal_kegiatan, catatan, metode_pembayaran } = req.body;

    // 1. Validasi input dasar
    if (!paket_id) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Paket wajib dipilih.'
      });
    }

    const paket = await Paket.findByPk(paket_id);
    if (!paket || !paket.tersedia) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Paket tidak ditemukan atau sedang tidak tersedia.'
      });
    }

    if (paket.harga === null || paket.harga === undefined) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Harga paket belum tersedia, silakan hubungi kami.'
      });
    }

    const jml = Number(jumlah_peserta);
    if (!Number.isInteger(jml) || jml < 1) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Jumlah peserta harus berupa bilangan bulat minimal 1.'
      });
    }

    if (!tanggal_kegiatan || !isValidCalendarDate(tanggal_kegiatan)) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Tanggal kegiatan tidak valid. Gunakan format YYYY-MM-DD dengan tanggal kalender yang benar.'
      });
    }

    // Bandingkan dengan tanggal hari ini di zona waktu WIB (tidak boleh di masa lalu)
    const today = formatDateYMD(getWIBNow());
    if (tanggal_kegiatan < today) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Tanggal kegiatan tidak boleh di masa lalu.'
      });
    }

    if (!metode_pembayaran || !isValidMetodePembayaran(metode_pembayaran)) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Metode pembayaran tidak valid. Silakan pilih metode pembayaran yang tersedia.'
      });
    }

    // 2. Hitung total biaya di server
    const total_biaya = Number(paket.harga) * jml;

    // 3. Eksekusi dalam transaksi basis data
    let kodePemesanan = generateKodePemesanan();
    let isUnique = false;
    while (!isUnique) {
      const existing = await Pemesanan.findOne({ where: { kode: kodePemesanan } });
      if (!existing) {
        isUnique = true;
      } else {
        kodePemesanan = generateKodePemesanan();
      }
    }

    const t = await sequelize.transaction();
    let pemesananCreated;

    try {
      pemesananCreated = await Pemesanan.create({
        kode: kodePemesanan,
        user_id: req.user.id,
        paket_id: paket.id,
        jumlah_peserta: jml,
        tanggal_kegiatan,
        catatan: catatan || null,
        metode_pembayaran,
        total_biaya,
        status_booking: 'MENUNGGU'
      }, { transaction: t });

      await Pembayaran.create({
        pemesanan_id: pemesananCreated.id,
        status_pembayaran: 'BELUM_BAYAR'
      }, { transaction: t });

      await t.commit();
    } catch (err) {
      await t.rollback();
      throw err;
    }

    // Ambil data lengkap pemesanan beserta paket & pembayaran
    const fullPemesanan = await Pemesanan.findByPk(pemesananCreated.id, {
      include: [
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

    return res.status(201).json({
      sukses: true,
      pesan: 'Pemesanan berhasil dibuat.',
      data: fullPemesanan
    });
  } catch (error) {
    console.error('Error saat membuat pemesanan:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat membuat pemesanan.'
    });
  }
};

const getPemesananSaya = async (req, res) => {
  try {
    const { status_pembayaran, page: pageQuery, limit: limitQuery } = req.query;

    const wherePembayaran = {};
    if (status_pembayaran) {
      wherePembayaran.status_pembayaran = status_pembayaran;
    }

    const hasPagination = pageQuery !== undefined || limitQuery !== undefined;
    const page = Math.max(1, parseInt(pageQuery, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(limitQuery, 10) || 10));
    const offset = (page - 1) * limit;

    const queryOptions = {
      where: { user_id: req.user.id },
      order: [['createdAt', 'DESC']],
      include: [
        {
          model: Paket,
          as: 'paket',
          attributes: ['id', 'nama', 'harga', 'satuan']
        },
        {
          model: Pembayaran,
          as: 'pembayaran',
          attributes: ['id', 'status_pembayaran', 'uploaded_at', 'verified_at'],
          where: Object.keys(wherePembayaran).length > 0 ? wherePembayaran : undefined,
          required: Object.keys(wherePembayaran).length > 0
        }
      ],
      distinct: true
    };

    if (hasPagination) {
      queryOptions.limit = limit;
      queryOptions.offset = offset;
    }

    const { count, rows } = await Pemesanan.findAndCountAll(queryOptions);

    return res.status(200).json({
      sukses: true,
      pesan: rows.length === 0 && (status_pembayaran || hasPagination)
        ? 'Histori masih kosong'
        : 'Daftar pemesanan berhasil diambil.',
      total: count,
      page: hasPagination ? page : 1,
      limit: hasPagination ? limit : count,
      totalPages: hasPagination ? Math.ceil(count / limit) : 1,
      data: rows
    });
  } catch (error) {
    console.error('Error saat mengambil daftar pemesanan saya:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil daftar pemesanan.'
    });
  }
};

const getDetailPemesananSaya = async (req, res) => {
  try {
    const { id } = req.params;

    const pemesanan = await Pemesanan.findOne({
      where: {
        id,
        user_id: req.user.id
      },
      include: [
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
        pesan: 'Pemesanan tidak ditemukan.'
      });
    }

    return res.status(200).json({
      sukses: true,
      pesan: 'Detail pemesanan berhasil diambil.',
      data: pemesanan
    });
  } catch (error) {
    console.error('Error saat mengambil detail pemesanan:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil detail pemesanan.'
    });
  }
};

module.exports = {
  createPemesanan,
  getPemesananSaya,
  getDetailPemesananSaya,
  isValidCalendarDate
};
