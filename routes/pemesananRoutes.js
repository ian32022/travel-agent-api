const express = require('express');
const router = express.Router();
const pemesananController = require('../controllers/pemesananController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

// Seluruh rute pemesanan pelanggan membutuhkan otentikasi role PELANGGAN
router.use(authenticateToken, authorizeRoles('PELANGGAN'));

router.post('/', pemesananController.createPemesanan);
router.get('/saya', pemesananController.getPemesananSaya);
router.get('/:id', pemesananController.getDetailPemesananSaya);

module.exports = router;
