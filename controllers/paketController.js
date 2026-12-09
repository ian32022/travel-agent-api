const { Paket, Kategori } = require('../models');

// Konversi eksplisit agar string "false" tidak berubah menjadi true.
const parseTersedia = (value, defaultValue = true) => {
  if (value === undefined) {
    return defaultValue;
  }

  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    return value !== 0;
  }

  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'false' || normalized === '0') {
      return false;
    }
    if (normalized === 'true' || normalized === '1') {
      return true;
    }
  }

  return Boolean(value);
};

const getAllPaket = async (req, res) => {
  try {
    const { kategoriId } = req.query;
    const whereClause = {};

    if (kategoriId) {
      whereClause.kategori_id = kategoriId;
    }

    const pakets = await Paket.findAll({
      where: whereClause,
      include: [
        {
          model: Kategori,
          as: 'kategori',
          attributes: ['id', 'nama']
        }
      ],
      order: [['id', 'ASC']]
    });

    return res.status(200).json({
      sukses: true,
      pesan: 'Daftar paket berhasil diambil.',
      data: pakets
    });
  } catch (error) {
    console.error('Error saat mengambil paket:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil daftar paket.'
    });
  }
};

const getPaketById = async (req, res) => {
  try {
    const { id } = req.params;

    const paket = await Paket.findByPk(id, {
      include: [
        {
          model: Kategori,
          as: 'kategori',
          attributes: ['id', 'nama']
        }
      ]
    });

    if (!paket) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Paket tidak ditemukan.'
      });
    }

    return res.status(200).json({
      sukses: true,
      pesan: 'Detail paket berhasil diambil.',
      data: paket
    });
  } catch (error) {
    console.error('Error saat mengambil detail paket:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil detail paket.'
    });
  }
};

const createPaket = async (req, res) => {
  try {
    const { kategori_id, nama, deskripsi, harga, satuan, fasilitas, tersedia } = req.body;

    if (kategori_id) {
      const kategoriExists = await Kategori.findByPk(kategori_id);
      if (!kategoriExists) {
        return res.status(400).json({
          sukses: false,
          pesan: 'Kategori tidak valid atau tidak ditemukan.'
        });
      }
    }

    const newPaket = await Paket.create({
      kategori_id: kategori_id || 1,
      nama,
      deskripsi,
      harga: harga !== undefined && harga !== null && harga !== '' ? harga : null,
      satuan: satuan || 'per orang',
      fasilitas,
      tersedia: parseTersedia(tersedia, true)
    });

    const createdWithKategori = await Paket.findByPk(newPaket.id, {
      include: [
        {
          model: Kategori,
          as: 'kategori',
          attributes: ['id', 'nama']
        }
      ]
    });

    return res.status(201).json({
      sukses: true,
      pesan: 'Paket berhasil ditambahkan.',
      data: createdWithKategori
    });
  } catch (error) {
    console.error('Error saat membuat paket:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat menambahkan paket.'
    });
  }
};

const updatePaket = async (req, res) => {
  try {
    const { id } = req.params;
    const { kategori_id, nama, deskripsi, harga, satuan, fasilitas, tersedia } = req.body;

    const paket = await Paket.findByPk(id);
    if (!paket) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Paket tidak ditemukan.'
      });
    }

    if (kategori_id) {
      const kategoriExists = await Kategori.findByPk(kategori_id);
      if (!kategoriExists) {
        return res.status(400).json({
          sukses: false,
          pesan: 'Kategori tidak valid atau tidak ditemukan.'
        });
      }
      paket.kategori_id = kategori_id;
    }

    if (nama !== undefined) paket.nama = nama;
    if (deskripsi !== undefined) paket.deskripsi = deskripsi;
    if (harga !== undefined) paket.harga = harga !== null && harga !== '' ? harga : null;
    if (satuan !== undefined) paket.satuan = satuan;
    if (fasilitas !== undefined) paket.fasilitas = fasilitas;
    if (tersedia !== undefined) paket.tersedia = parseTersedia(tersedia, paket.tersedia);

    await paket.save();

    const updatedWithKategori = await Paket.findByPk(paket.id, {
      include: [
        {
          model: Kategori,
          as: 'kategori',
          attributes: ['id', 'nama']
        }
      ]
    });

    return res.status(200).json({
      sukses: true,
      pesan: 'Paket berhasil diperbarui.',
      data: updatedWithKategori
    });
  } catch (error) {
    console.error('Error saat memperbarui paket:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat memperbarui paket.'
    });
  }
};

module.exports = {
  getAllPaket,
  getPaketById,
  createPaket,
  updatePaket
};
