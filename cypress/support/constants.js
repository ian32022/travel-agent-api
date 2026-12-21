export const API_URL = 'http://localhost:5000/api';
export const API_ROOT = 'http://localhost:5000';
export const FRONTEND_URL = 'http://localhost:5173';

export const USERS = {
  admin: {
    email: 'admin.cypress@sahabatwisata.test',
    password: 'PasswordAdmin123!'
  },
  pemilik: {
    email: 'pemilik.cypress@sahabatwisata.test',
    password: 'PasswordPemilik123!'
  },
  pelanggan: {
    email: 'pelanggan.cypress@sahabatwisata.test',
    password: 'PasswordPelanggan123!'
  },
  pelanggan2: {
    email: 'pelanggan2.cypress@sahabatwisata.test',
    password: 'PasswordPelanggan123!'
  }
};

export const PAKET = {
  kopi: 'Cypress Paket Kopi',
  outbound: 'Cypress Paket Outbound',
  wisataKeluarga: 'Cypress Paket Wisata Keluarga',
  tidakTersedia: 'Cypress Paket Tidak Tersedia',
  tanpaHarga: 'Cypress Paket Tanpa Harga'
};

export const KATEGORI = {
  pelatihan: 'Cypress Kategori Pelatihan',
  wisata: 'Cypress Kategori Wisata'
};

export const MIDTRANS_SIGNATURE_SECRET = 'cypress_midtrans_signature_secret_2026';
