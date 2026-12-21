const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const authController = require('../controllers/authController');
const validate = require('../middlewares/validate');

router.post(
  '/register',
  [
    body('nama_lengkap').trim().notEmpty().withMessage('Nama lengkap wajib diisi.'),
    body('email').trim().toLowerCase().isEmail().withMessage('Format email tidak valid.').normalizeEmail(),
    body('no_telepon').trim().notEmpty().withMessage('Nomor telepon wajib diisi.'),
    body('password').isLength({ min: 8 }).withMessage('Kata sandi minimal 8 karakter.')
  ],
  validate,
  authController.register
);

router.post(
  '/login',
  [
    body('email').trim().toLowerCase().isEmail().withMessage('Format email tidak valid.').normalizeEmail(),
    body('password').notEmpty().withMessage('Kata sandi wajib diisi.')
  ],
  validate,
  authController.login
);

module.exports = router;
