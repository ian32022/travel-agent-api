const express = require('express');
const router = express.Router();
const pembayaranController = require('../controllers/pembayaranController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const { uploadBuktiMiddleware } = require('../middlewares/upload');

// POST /api/pembayaran/midtrans/notifikasi (PUBLIK, tanpa JWT, dikecualikan dari rate limit)
router.post('/midtrans/notifikasi', pembayaranController.midtransNotifikasi);

// POST /api/pembayaran/:pemesananId/midtrans (PELANGGAN pemilik pesanan)
router.post(
  '/:pemesananId/midtrans',
  authenticateToken,
  authorizeRoles('PELANGGAN'),
  pembayaranController.createMidtransTransaction
);

// POST /api/pembayaran/:pemesananId/midtrans/sinkron (PELANGGAN pemilik pesanan)
router.post(
  '/:pemesananId/midtrans/sinkron',
  authenticateToken,
  authorizeRoles('PELANGGAN'),
  pembayaranController.sinkronMidtrans
);

// POST /api/pembayaran/:pemesananId/bukti (PELANGGAN)
router.post(
  '/:pemesananId/bukti',
  authenticateToken,
  authorizeRoles('PELANGGAN'),
  uploadBuktiMiddleware,
  pembayaranController.uploadBukti
);

// GET /api/pembayaran/:pemesananId/bukti (PELANGGAN pemilik, ADMIN, PEMILIK)
router.get(
  '/:pemesananId/bukti',
  authenticateToken,
  authorizeRoles('PELANGGAN', 'ADMIN', 'PEMILIK'),
  pembayaranController.getBukti
);

module.exports = router;
