const path = require('path');
const multer = require('multer');

// File diproses di memori lalu diunggah ke Supabase Storage; jangan memakai
// diskStorage karena filesystem Vercel Function tidak persisten/read-only.
const storage = multer.memoryStorage();

// Batas request Vercel Function adalah 4,5 MB. Batas 2 MB ini aman di bawahnya
// dan tetap di bawah batas yang ditampilkan ke pengguna.
const MAX_BUKTI_FILE_SIZE = 2 * 1024 * 1024;

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedExts = ['.jpg', '.jpeg', '.png', '.pdf'];
  const allowedMimes = ['image/jpeg', 'image/png', 'application/pdf'];

  if (!allowedExts.includes(ext) || !allowedMimes.includes(file.mimetype)) {
    return cb(new Error('FORMAT_TIDAK_VALID'));
  }
  cb(null, true);
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_BUKTI_FILE_SIZE
  },
  fileFilter
});

const uploadBuktiMiddleware = (req, res, next) => {
  upload.single('bukti')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          sukses: false,
          pesan: 'Ukuran file bukti pembayaran maksimal 2 MB.'
        });
      }
      if (err.message === 'FORMAT_TIDAK_VALID') {
        return res.status(400).json({
          sukses: false,
          pesan: 'Format file tidak didukung. Hanya file JPG, JPEG, PNG, dan PDF yang diperbolehkan.'
        });
      }
      return res.status(400).json({
        sukses: false,
        pesan: `Gagal mengunggah file: ${err.message}`
      });
    }
    next();
  });
};

module.exports = {
  uploadBuktiMiddleware
};
