const bcrypt = require('bcryptjs');
const {
  sequelize,
  ensureDatabaseExists,
  dbName,
  isValidTestDatabaseName
} = require('../../config/database');
const { User, Kategori, Paket, Pemesanan, Pembayaran } = require('../../models');
const { getWIBNow, formatDateYMD } = require('../../utils/dateHelper');

let schemaSynced = false;

const assertTestDatabase = () => {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Suite tes hanya boleh dijalankan saat NODE_ENV=test.');
  }

  if (!isValidTestDatabaseName(dbName)) {
    throw new Error(
      `PENOLAKAN KEAMANAN TES: Database aktif (${dbName}) bukan database khusus tes.`
    );
  }
};

const ensureTestSchema = async () => {
  assertTestDatabase();
  if (schemaSynced) return;

  await ensureDatabaseExists();
  await sequelize.authenticate();
  await sequelize.sync();
  schemaSynced = true;
};

const resetAndSeedTestDb = async () => {
  await ensureTestSchema();

  // Kosongkan seluruh tabel secara berurutan sesuai foreign key.
  await Pembayaran.destroy({ where: {}, force: true });
  await Pemesanan.destroy({ where: {}, force: true });
  await Paket.destroy({ where: {}, force: true });
  await Kategori.destroy({ where: {}, force: true });
  await User.destroy({ where: {}, force: true });

  const adminHash = await bcrypt.hash('PasswordAdmin123!', 6);
  const pemilikHash = await bcrypt.hash('PasswordPemilik123!', 6);
  const pelangganHash = await bcrypt.hash('PasswordPelanggan123!', 6);

  const admin = await User.create({
    nama_lengkap: 'Admin Test',
    email: 'admin.test@sahabatwisata.com',
    no_telepon: '081200000001',
    password_hash: adminHash,
    role: 'ADMIN'
  });

  const pemilik = await User.create({
    nama_lengkap: 'Pemilik Test',
    email: 'pemilik.test@sahabatwisata.com',
    no_telepon: '081200000002',
    password_hash: pemilikHash,
    role: 'PEMILIK'
  });

  const pelanggan = await User.create({
    nama_lengkap: 'Pelanggan Test',
    email: 'pelanggan.test@sahabatwisata.com',
    no_telepon: '081200000003',
    password_hash: pelangganHash,
    role: 'PELANGGAN'
  });

  const kategori = await Kategori.create({
    nama: 'Pelatihan (Education Channel)'
  });

  const paket = await Paket.create({
    kategori_id: kategori.id,
    nama: 'Aneka Kopi',
    deskripsi: 'Pelatihan seduh kopi nusantara.',
    harga: 20000,
    satuan: 'per orang',
    fasilitas: 'Biji kopi, manual brew toolkit, modul',
    tersedia: true
  });

  return {
    admin,
    pemilik,
    pelanggan,
    kategori,
    paket
  };
};

const getRelativeDateYMD = (offsetDays = 7) => {
  const date = getWIBNow();
  date.setDate(date.getDate() + offsetDays);
  return formatDateYMD(date);
};

const closeTestDb = async () => {
  await sequelize.close();
};

module.exports = {
  assertTestDatabase,
  resetAndSeedTestDb,
  getRelativeDateYMD,
  closeTestDb
};
