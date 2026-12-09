const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const uploadDir = path.join(__dirname, '..', 'uploads', 'bukti');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const randomName = `bukti-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, randomName);
  }
});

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
    fileSize: 2 * 1024 * 1024 // 2 MB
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
  uploadBuktiMiddleware,
  uploadDir
};
