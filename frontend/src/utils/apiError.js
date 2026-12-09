export const getErrorMessage = (error, fallback = 'Terjadi kesalahan. Silakan coba lagi.') => {
  if (error?.response?.data?.pesan) {
    return error.response.data.pesan;
  }

  if (error?.code === 'ECONNABORTED') {
    return 'Permintaan melebihi batas waktu. Silakan coba lagi.';
  }

  if (!error?.response && error?.message) {
    return 'Tidak dapat terhubung ke server. Periksa koneksi Anda.';
  }

  return fallback;
};
