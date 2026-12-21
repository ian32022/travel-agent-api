require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { sequelize } = require('./config/database');
const { validateMidtransConfig } = require('./config/midtrans');
const routes = require('./routes');

const app = express();
app.set('trust proxy', 1);

const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';
const isTest = NODE_ENV === 'test';

const DEFAULT_JWT_SECRET = 'super_secret_jwt_key_travel_agent_cv_sahabat_2026';
const MIN_JWT_SECRET_LENGTH = 32;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

const allowedOrigins = (() => {
  const fromEnv = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (fromEnv.length > 0) {
    return fromEnv;
  }

  // Default hanya untuk development; production wajib mengisi CORS_ORIGINS
  // dengan origin frontend (mis. https://<project-frontend>.vercel.app).
  return isProduction ? [] : ['http://localhost:5173'];
})();

if (isProduction && allowedOrigins.length === 0) {
  console.warn(
    'PERINGATAN: CORS_ORIGINS belum diisi. Tidak ada origin lintas domain yang diizinkan.'
  );
}

const authLimiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  message: {
    sukses: false,
    pesan: 'Terlalu banyak percobaan. Silakan coba lagi dalam 15 menit.'
  }
});

const apiLimiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  // Notifikasi Midtrans tidak boleh terkena rate limit agar retry tidak terblokir.
  // Saat NODE_ENV=test, rate limit dilewati agar suite integrasi dapat berjalan penuh.
  skip: (req) =>
    isTest || (req.method === 'POST' && req.path === '/pembayaran/midtrans/notifikasi'),
  message: {
    sukses: false,
    pesan: 'Terlalu banyak permintaan. Silakan coba lagi dalam 15 menit.'
  }
});

// Middleware keamanan
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Request tanpa Origin (mis. Postman, server-to-server) tetap diizinkan.
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    methods: ['GET', 'POST', 'OPTIONS']
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Batas longgar untuk seluruh API, lalu batas ketat untuk autentikasi.
app.use('/api', apiLimiter);
app.post('/api/auth/login', authLimiter);
app.post('/api/auth/register', authLimiter);

// Root route
app.get('/', (req, res) => {
  res.status(200).json({
    sukses: true,
    pesan: 'API Website Travel Agent CV Sahabat Nusantara Sejahtera aktif.'
  });
});

// Mount API routes
app.use('/api', routes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    sukses: false,
    pesan: 'Endpoint tidak ditemukan.'
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err);

  const status = err.status || err.statusCode || 500;
  const isServerError = status >= 500;

  // Di production, jangan pernah bocorkan pesan internal/stack trace untuk error server.
  const pesan =
    isProduction && isServerError
      ? 'Terjadi kesalahan pada server.'
      : err.message || 'Terjadi kesalahan pada server.';

  res.status(status).json({
    sukses: false,
    pesan
  });
});

const validateProductionConfig = () => {
  if (!isProduction) {
    return;
  }

  const jwtSecret = (process.env.JWT_SECRET || '').trim();

  if (
    !jwtSecret ||
    jwtSecret === DEFAULT_JWT_SECRET ||
    jwtSecret.length < MIN_JWT_SECRET_LENGTH
  ) {
    console.error(
      'KONFIGURASI TIDAK AMAN: NODE_ENV=production memerlukan JWT_SECRET yang bukan nilai default dan minimal 32 karakter. Perbarui berkas .env sebelum menjalankan server.'
    );
    process.exit(1);
  }
};

// Validasi konfigurasi wajib saat modul dimuat agar juga berlaku di Vercel Functions.
validateProductionConfig();
validateMidtransConfig();

// Inisialisasi koneksi database dan server lokal.
// Skema dan RLS disiapkan sekali lewat `npm run db:setup`, bukan saat startup.
const startServer = async () => {
  try {
    console.log('Menghubungkan ke database...');
    await sequelize.authenticate();
    console.log('Koneksi database berhasil.');

    const server = app.listen(PORT, () => {
      console.log(`Server berjalan di http://localhost:${PORT}`);
    });

    return server;
  } catch (error) {
    console.error('Gagal menjalankan server:', error);
    process.exit(1);
  }
};

// Listener hanya berjalan di lokal (bukan di Vercel Functions).
const isVercelRuntime = Boolean(process.env.VERCEL);
if (require.main === module && !isVercelRuntime) {
  startServer();
}

// Ekspor Express app sebagai default untuk Vercel, sambil mempertahankan
// bentuk { app, startServer } yang dipakai test dan script lokal.
module.exports = app;
module.exports.app = app;
module.exports.startServer = startServer;
