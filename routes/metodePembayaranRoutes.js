const express = require('express');
const router = express.Router();
const { getDaftarMetodePembayaran } = require('../config/metodePembayaran');

// GET /api/metode-pembayaran (Publik)
router.get('/', (req, res) => {
  return res.status(200).json({
    sukses: true,
    pesan: 'Daftar metode pembayaran berhasil diambil.',
    data: getDaftarMetodePembayaran()
  });
});

module.exports = router;
