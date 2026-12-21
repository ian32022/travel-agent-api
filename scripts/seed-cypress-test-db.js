/**
 * Menyiapkan database Cypress yang terisolasi.
 * PERINGATAN: skrip ini melakukan sync({ force: true }) pada database
 * yang namanya wajib mengandung "cypress" dan "test".
 */
const path = require('path');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');

dotenv.config({ path: path.join(__dirname, '..', '.env.test') });
process.env.NODE_ENV = 'test';

const { sequelize, dbName } = require('../config/database');
const setupDatabase = require('./setup-database');
const { User, Kategori, Paket, Pemesanan, Pembayaran } = require('../models');

const USERS = [
  {
    nama_lengkap: 'Admin Cypress',
    email: 'admin.cypress@sahabatwisata.test',
    no_telepon: '081300000001',
    password: 'PasswordAdmin123!',
    role: 'ADMIN'
  },
  {
    nama_lengkap: 'Pemilik Cypress',
    email: 'pemilik.cypress@sahabatwisata.test',
    no_telepon: '081300000002',
    password: 'PasswordPemilik123!',
    role: 'PEMILIK'
  },
  {
    nama_lengkap: 'Pelanggan Cypress',
    email: 'pelanggan.cypress@sahabatwisata.test',
    no_telepon: '081300000003',
    password: 'PasswordPelanggan123!',
    role: 'PELANGGAN'
  },
  {
    nama_lengkap: 'Pelanggan Cypress Dua',
    email: 'pelanggan2.cypress@sahabatwisata.test',
    no_telepon: '081300000004',
    password: 'PasswordPelanggan123!',
    role: 'PELANGGAN'
  }
];

const KATEGORI = [
  { key: 'pelatihan', nama: 'Cypress Kategori Pelatihan' },
  { key: 'wisata', nama: 'Cypress Kategori Wisata' }
];

const PAKET = [
  {
    nama: 'Cypress Paket Kopi',
    deskripsi: 'Paket pelatihan barista dan seduh kopi untuk pengujian Cypress.',
    harga: 20000,
    satuan: 'per orang',
    fasilitas: 'Biji kopi, manual brew toolkit, modul, sertifikat',
    tersedia: true,
    kategori: 'pelatihan'
  },
  {
    nama: 'Cypress Paket Outbound',
    deskripsi: 'Paket gathering dan outbound tim untuk pengujian Cypress.',
    harga: 150000,
    satuan: 'per orang',
    fasilitas: 'Fasilitator, peralatan outbound, konsumsi, dokumentasi',
    tersedia: true,
    kategori: 'pelatihan'
  },
  {
    nama: 'Cypress Paket Wisata Keluarga',
    deskripsi: 'Paket wisata keluarga Bromo dua hari satu malam.',
    harga: 750000,
    satuan: 'per orang',
    fasilitas: 'Transportasi, penginapan, tiket masuk, tour guide',
    tersedia: true,
    kategori: 'wisata'
  },
  {
    nama: 'Cypress Paket Tidak Tersedia',
    deskripsi: 'Paket khusus untuk menguji status ketersediaan.',
    harga: 100000,
    satuan: 'per orang',
    fasilitas: 'Contoh fasilitas paket tidak tersedia',
    tersedia: false,
    kategori: 'wisata'
  },
  {
    nama: 'Cypress Paket Tanpa Harga',
    deskripsi: 'Paket khusus untuk menguji tampilan tanpa harga.',
    harga: null,
    satuan: 'per orang',
    fasilitas: 'Contoh fasilitas paket tanpa harga',
    tersedia: true,
    kategori: 'wisata'
  }
];

const main = async () => {
  if (!/test/i.test(dbName) || !/cypress/i.test(dbName)) {
    throw new Error(`Database "${dbName}" bukan database Cypress yang aman untuk di-reset.`);
  }

  console.log(`[seed-cypress] Menyiapkan database ${dbName} ...`);
  // Database ini eksklusif untuk Cypress, jadi aman dibuat ulang dari nol.
  await setupDatabase({ force: true });

  const kategoriMap = {};
  for (const kategori of KATEGORI) {
    const row = await Kategori.create({ nama: kategori.nama });
    kategoriMap[kategori.key] = row;
  }

  for (const user of USERS) {
    const password_hash = await bcrypt.hash(user.password, 10);
    await User.create({
      nama_lengkap: user.nama_lengkap,
      email: user.email,
      no_telepon: user.no_telepon,
      password_hash,
      role: user.role
    });
  }

  for (const paket of PAKET) {
    await Paket.create({
      kategori_id: kategoriMap[paket.kategori].id,
      nama: paket.nama,
      deskripsi: paket.deskripsi,
      harga: paket.harga,
      satuan: paket.satuan,
      fasilitas: paket.fasilitas,
      tersedia: paket.tersedia
    });
  }

  const [userCount, kategoriCount, paketCount] = await Promise.all([
    User.count(),
    Kategori.count(),
    Paket.count()
  ]);

  console.log(
    `[seed-cypress] Selesai. users=${userCount}, kategori=${kategoriCount}, paket=${paketCount}`
  );
  console.log('[seed-cypress] Akun:');
  for (const user of USERS) {
    console.log(`  - ${user.role}: ${user.email} / ${user.password}`);
  }
};

main()
  .catch((error) => {
    console.error('[seed-cypress] Gagal:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sequelize.close().catch(() => {});
  });
