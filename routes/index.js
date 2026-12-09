const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const kategoriRoutes = require('./kategoriRoutes');
const paketRoutes = require('./paketRoutes');
const adminRoutes = require('./adminRoutes');
const metodePembayaranRoutes = require('./metodePembayaranRoutes');
const pemesananRoutes = require('./pemesananRoutes');
const pembayaranRoutes = require('./pembayaranRoutes');
const riwayatRoutes = require('./riwayatRoutes');
const pemilikRoutes = require('./pemilikRoutes');

router.use('/auth', authRoutes);
router.use('/kategori', kategoriRoutes);
router.use('/paket', paketRoutes);
router.use('/metode-pembayaran', metodePembayaranRoutes);
router.use('/pemesanan', pemesananRoutes);
router.use('/pembayaran', pembayaranRoutes);
router.use('/admin', adminRoutes);
router.use('/riwayat', riwayatRoutes);
router.use('/pemilik', pemilikRoutes);

module.exports = router;
