require('dotenv').config();
const { sequelize } = require('../config/database');
const { User, Kategori, Paket, Pemesanan, Pembayaran } = require('../models');

const TABLES_WITH_RLS = ['users', 'kategori', 'paket', 'pemesanan', 'pembayaran'];

/**
 * Membuat/menyinkronkan skema sekali jalan dan mengaktifkan RLS pada seluruh tabel.
 * Tidak dipanggil saat startup server; jalankan lewat `npm run db:setup`.
 *
 * `force` dan `alter` DILARANG di production/Vercel karena berpotensi menghapus
 * atau mengubah data. Untuk production, jalankan migrations/002_supabase_schema_rls.sql
 * lewat Supabase SQL Editor.
 */
const setupDatabase = async ({ force = false, alter = false } = {}) => {
  const isProductionOrVercel =
    process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

  if (isProductionOrVercel && (force || alter)) {
    throw new Error(
      'PENOLAKAN KEAMANAN: sequelize.sync({ force/alter }) dilarang di production/Vercel. ' +
        'Gunakan migrations/002_supabase_schema_rls.sql untuk menyiapkan skema production.'
    );
  }

  await sequelize.authenticate();
  await sequelize.sync({ force, alter });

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
