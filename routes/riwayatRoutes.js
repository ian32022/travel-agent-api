const express = require('express');
const router = express.Router();
const riwayatController = require('../controllers/riwayatController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

// Rute riwayat staf hanya boleh diakses oleh ADMIN dan PEMILIK
router.use(authenticateToken, authorizeRoles('ADMIN', 'PEMILIK'));

router.get('/', riwayatController.getRiwayatStaf);
router.get('/:id', riwayatController.getDetailRiwayatStaf);

module.exports = router;
