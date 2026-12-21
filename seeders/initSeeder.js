require('dotenv').config();
const bcrypt = require('bcryptjs');
const { sequelize, User, Kategori, Paket } = require('../models');

const daftarKategori = [
  'MICE',
  'Pelatihan (Education Channel)',
  'Seminar',
  'Kunjungan Kerja',
  'Gathering & Outbound',
  'Family Gathering',
  'Study Tour & Kunjungan Industri',
  'Gala Dinner',
  'Kokurikuler',
  'Paket Wisata Keluarga',
  'Paket Wisata Luar Negeri',
  'Tiket Pesawat',
  'Tiket Kereta',
  'Sewa Bus Pariwisata'
];

const paketAwal = [
  {
    nama: '3 Soft Drink',
    deskripsi: 'Pelatihan meracik 3 varian soft drink segar, kekinian, dan bernilai komersial tinggi.',
    harga: 50000,
    satuan: 'per orang',
    fasilitas: 'Bahan dan sirup minuman, gelas & sedotan ramah lingkungan, instruktur profesional, sertifikat pelatihan, resep racikan',
    tersedia: true
  },
  {
    nama: 'Aneka Kopi',
    deskripsi: 'Pelatihan teknik dasar barista dan aneka metode seduh kopi nusantara.',
    harga: 20000,
    satuan: 'per orang',
    fasilitas: 'Biji kopi single origin pilihan, manual brew toolkit, cup tester, modul teknik seduh',
    tersedia: true
  },
  {
    nama: 'Tradisional',
    deskripsi: 'Pelatihan pembuatan minuman herbal dan racikan jamu tradisional khas nusantara.',
    harga: 10000,
    satuan: 'per orang',
    fasilitas: 'Rempah-rempah alami, wadah higienis, buku resep jamu tradisional, tester racikan',
    tersedia: true
  },
  {
    nama: 'Western',
    deskripsi: 'Pelatihan memasak aneka menu hidangan ala western secara profesional.',
    harga: 75000,
    satuan: 'per orang',
    fasilitas: 'Bahan masakan western pilihan, celemek, peralatan masak lengkap, panduan resep, sertifikat',
    tersedia: true
  },
  {
    nama: 'Pariwisata',
    deskripsi: 'Pelatihan pemanduan wisata dan standar pelayanan industri pariwisata nusantara.',
    harga: 50000,
    satuan: 'per orang',
    fasilitas: 'Buku panduan pemandu wisata, lanyard & ID card peserta, simulasi tour guiding, sertifikat',
    tersedia: true
  },
  {
    nama: 'Kerajinan',
    deskripsi: 'Pelatihan keterampilan kreasi kerajinan tangan lokal bernilai seni dan ekonomi tinggi.',
    harga: 50000,
    satuan: 'per orang',
    fasilitas: 'Bahan baku kerajinan lengkap, alat kreasi kerajinan, hasil karya dapat dibawa pulang, mentor berpengalaman',
    tersedia: true
  }
];

const MIN_SEED_PASSWORD_LENGTH = 12;

const readSeedPassword = (envName, roleLabel) => {
  const value = String(process.env[envName] || '').trim();

  if (!value) {
    throw new Error(
      `${envName} wajib diisi untuk membuat akun awal ${roleLabel}. Isi minimal ${MIN_SEED_PASSWORD_LENGTH} karakter.`
    );
  }

  if (value.length < MIN_SEED_PASSWORD_LENGTH) {
    throw new Error(
      `${envName} minimal ${MIN_SEED_PASSWORD_LENGTH} karakter untuk membuat akun awal ${roleLabel}.`
    );
  }

  return value;
};

const seedDatabase = async () => {
  // Validasi password sebelum menyentuh database agar tidak ada data yang tertulis saat konfigurasi belum lengkap.
  const adminPassword = readSeedPassword('SEED_ADMIN_PASSWORD', 'ADMIN');
  const pemilikPassword = readSeedPassword('SEED_PEMILIK_PASSWORD', 'PEMILIK');

  try {
    // 1. Pastikan akun awal ADMIN dan PEMILIK tersedia (tanpa menimpa data yang sudah ada).
    const adminPasswordHash = await bcrypt.hash(adminPassword, 10);
    const pemilikPasswordHash = await bcrypt.hash(pemilikPassword, 10);

    const akunAwal = [
      {
        nama_lengkap: 'Administrator Sahabat Wisata',
        email: 'admin@sahabatwisata.com',
        no_telepon: '081234567890',
        password_hash: adminPasswordHash,
        role: 'ADMIN'
      },
      {
        nama_lengkap: 'Pemilik CV Sahabat Nusantara Sejahtera',
        email: 'pemilik@sahabatwisata.com',
        no_telepon: '081234567899',
        password_hash: pemilikPasswordHash,
        role: 'PEMILIK'
      }
    ];

    for (const akun of akunAwal) {
      const [user, created] = await User.findOrCreate({
        where: { email: akun.email },
        defaults: akun
      });

      if (created) {
        console.log(`Akun ${akun.role} berhasil dibuat (${akun.email}).`);
      } else if (user.role !== akun.role) {
        console.warn(`Akun ${akun.email} sudah ada dengan role ${user.role}; role tidak diubah.`);
      }
    }

    // 2. Pastikan seluruh kategori awal tersedia.
    for (const nama of daftarKategori) {
      const [, created] = await Kategori.findOrCreate({
        where: { nama },
        defaults: { nama }
      });

      if (created) {
        console.log(`Kategori "${nama}" berhasil dibuat.`);
      }
    }

    // 3. Pastikan seluruh paket Education Channel tersedia.
    const eduKategori = await Kategori.findOne({
      where: { nama: 'Pelatihan (Education Channel)' }
    });

    if (!eduKategori) {
      throw new Error('Kategori "Pelatihan (Education Channel)" tidak ditemukan.');
    }

    for (const paket of paketAwal) {
      const [, created] = await Paket.findOrCreate({
        where: {
          nama: paket.nama,
          kategori_id: eduKategori.id
        },
        defaults: {
          ...paket,
          kategori_id: eduKategori.id
        }
      });

      if (created) {
        console.log(`Paket "${paket.nama}" berhasil dibuat.`);
      }
    }

    console.log('Seeder awal selesai. Data yang sudah ada tidak ditimpa.');
  } catch (error) {
    console.error('Error saat menjalankan seeder:', error);
    if (require.main === module) {
      process.exitCode = 1;
    }
  }
};

if (require.main === module) {
  seedDatabase()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}

module.exports = seedDatabase;
