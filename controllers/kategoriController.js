const { Kategori } = require('../models');

const getAllKategori = async (req, res) => {
  try {
    const kategoriList = await Kategori.findAll({
      order: [['id', 'ASC']]
    });

    return res.status(200).json({
      sukses: true,
      pesan: 'Daftar kategori berhasil diambil.',
      data: kategoriList
    });
  } catch (error) {
    console.error('Error saat mengambil kategori:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil kategori.'
    });
  }
};

module.exports = {
  getAllKategori
};
