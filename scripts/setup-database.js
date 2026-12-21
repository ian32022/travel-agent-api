require('dotenv').config();
const { sequelize } = require('../config/database');
const { User, Kategori, Paket, Pemesanan, Pembayaran } = require('../models');

const TABLES_WITH_RLS = ['users', 'kategori', 'paket', 'pemesanan', 'pembayaran'];

/**
 * Membuat/menyinkronkan skema sekali jalan dan mengaktifkan RLS pada seluruh tabel.
 * Tidak dipanggil saat startup server; jalankan lewat `npm run db:setup`.
 */
const setupDatabase = async ({ force = false } = {}) => {
  await sequelize.authenticate();
  await sequelize.sync({ force });

  for (const table of TABLES_WITH_RLS) {
    await sequelize.query(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY;`);
  }

  return TABLES_WITH_RLS;
};

if (require.main === module) {
  setupDatabase()
    .then((tables) => {
      console.log(
        `Skema database siap. RLS aktif pada tabel: ${tables.join(', ')}.`
      );
    })
    .catch((error) => {
      console.error('Gagal menyiapkan skema database:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await sequelize.close().catch(() => {});
    });
}

module.exports = setupDatabase;
