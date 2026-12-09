/**
 * Konfigurasi metode pembayaran resmi CV Sahabat Nusantara Sejahtera.
 * Pembayaran manual (transfer bank/QRIS dummy) sudah diganti dengan Midtrans Snap.
 * Pesanan lama yang masih menyimpan kode metode lain tetap dapat dibaca karena
 * kolom pemesanan.metode_pembayaran bertipe STRING.
 */

const METODE_PEMBAYARAN = [
  {
    kode: 'MIDTRANS',
    kategori: 'Payment Gateway',
    nama: 'Midtrans',
    instruksi:
      'Pembayaran diproses secara aman melalui Midtrans Snap. Pilih metode pembayaran yang tersedia pada halaman Midtrans (kartu kredit/debit, virtual account, e-wallet, QRIS, dan lainnya).'
  }
];

const getDaftarMetodePembayaran = () => METODE_PEMBAYARAN;

const isValidMetodePembayaran = (kode) => {
  return METODE_PEMBAYARAN.some((m) => m.kode === kode || m.nama === kode);
};

module.exports = {
  METODE_PEMBAYARAN,
  getDaftarMetodePembayaran,
  isValidMetodePembayaran
};
