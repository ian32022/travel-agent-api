const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const paketController = require('../controllers/paketController');
const adminBookingController = require('../controllers/adminBookingController');
const pembayaranController = require('../controllers/pembayaranController');
const dashboardController = require('../controllers/dashboardController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const validate = require('../middlewares/validate');

const paketValidationRules = [
  body('nama').trim().notEmpty().withMessage('Nama paket wajib diisi.'),
  body('deskripsi').trim().notEmpty().withMessage('Deskripsi paket wajib diisi.'),
  body('harga')
    .optional({ checkFalsy: false, nullable: true })
    .custom((val) => {
      if (val === null || val === undefined || val === '') return true;
      if (isNaN(Number(val))) throw new Error('Harga harus berupa angka atau null.');
      return true;
    }),
  body('fasilitas').trim().notEmpty().withMessage('Fasilitas paket wajib diisi.'),
  body('tersedia').notEmpty().withMessage('Status ketersediaan wajib diisi.').isBoolean().withMessage('Status ketersediaan harus berupa boolean (true/false).')
];

// Seluruh rute /api/admin wajib otentikasi login
router.use(authenticateToken);

/* =========================================================
   0. DASHBOARD ADMIN (Khusus ADMIN)
   ========================================================= */
router.get('/dashboard', authorizeRoles('ADMIN'), dashboardController.getAdminDashboard);

/* =========================================================
   1. MANAJEMEN PAKET (Khusus ADMIN)
   ========================================================= */
router.post('/paket', authorizeRoles('ADMIN'), paketValidationRules, validate, paketController.createPaket);
router.post('/paket/:id/update', authorizeRoles('ADMIN'), paketValidationRules, validate, paketController.updatePaket);

/* =========================================================
   2. TIKET DAN BOOKING (Staf: ADMIN & PEMILIK)
   ========================================================= */
// Melihat daftar dan detail booking boleh diakses oleh ADMIN dan PEMILIK
router.get('/booking', authorizeRoles('ADMIN', 'PEMILIK'), adminBookingController.getAllBooking);
router.get('/booking/:id', authorizeRoles('ADMIN', 'PEMILIK'), adminBookingController.getBookingById);

// Mengubah status booking HANYA boleh dilakukan oleh ADMIN (PEMILIK ditolak 403)
router.post('/booking/:id/status', authorizeRoles('ADMIN'), adminBookingController.updateBookingStatus);

/* =========================================================
   3. VERIFIKASI PEMBAYARAN (Khusus ADMIN)
   ========================================================= */
// Verifikasi pembayaran (LUNAS / DITOLAK) HANYA boleh dilakukan oleh ADMIN (PEMILIK ditolak 403)
router.post('/pembayaran/:id/verifikasi', authorizeRoles('ADMIN'), pembayaranController.verifikasiPembayaran);

module.exports = router;
