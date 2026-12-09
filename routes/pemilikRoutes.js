const express = require('express');
const router = express.Router();
const statistikController = require('../controllers/statistikController');
const dashboardController = require('../controllers/dashboardController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

// Seluruh rute pemilik HANYA boleh diakses oleh role PEMILIK (ADMIN dan PELANGGAN ditolak 403)
router.use(authenticateToken, authorizeRoles('PEMILIK'));

// GET /api/pemilik/statistik (Statistik Aliran Keuangan)
router.get('/statistik', statistikController.getStatistikPemilik);

// GET /api/pemilik/dashboard (Ringkasan Dashboard Pemilik)
router.get('/dashboard', dashboardController.getPemilikDashboard);

module.exports = router;
