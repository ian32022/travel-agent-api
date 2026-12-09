/**
 * Helper pemformatan mata uang, tanggal, dan status
 */

export const formatRupiah = (value) => {
  if (value === null || value === undefined || value === '') return 'Rp0';
  const num = Number(value);
  if (isNaN(num)) return 'Rp0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num).replace(/\s+/g, '');
};

export const formatTanggal = (dateString, includeTime = false) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;

  const options = {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  };

  if (includeTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
  }

  return new Intl.DateTimeFormat('id-ID', options).format(date);
};

export const mapStatusPembayaran = (status) => {
  switch (status) {
    case 'BELUM_BAYAR':
      return {
        label: 'Belum bayar',
        color: 'bg-amber-100 text-amber-800 border-amber-300',
        dot: 'bg-amber-500'
      };
    case 'SEDANG_DIKONFIRMASI':
      return {
        label: 'Sedang dikonfirmasi',
        color: 'bg-blue-100 text-blue-800 border-blue-300',
        dot: 'bg-blue-500'
      };
    case 'LUNAS':
      return {
        label: 'Lunas',
        color: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        dot: 'bg-emerald-500'
      };
    case 'DITOLAK':
      return {
        label: 'Ditolak',
        color: 'bg-rose-100 text-rose-800 border-rose-300',
        dot: 'bg-rose-500'
      };
    default:
      return {
        label: status || 'Tidak diketahui',
        color: 'bg-slate-100 text-slate-800 border-slate-300',
        dot: 'bg-slate-400'
      };
  }
};

export const mapStatusBooking = (status) => {
  switch (status) {
    case 'MENUNGGU':
      return {
        label: 'Menunggu',
        color: 'bg-amber-100 text-amber-800 border-amber-300',
        dot: 'bg-amber-500'
      };
    case 'DIKONFIRMASI':
      return {
        label: 'Dikonfirmasi',
        color: 'bg-blue-100 text-blue-800 border-blue-300',
        dot: 'bg-blue-500'
      };
    case 'SELESAI':
      return {
        label: 'Selesai',
        color: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        dot: 'bg-emerald-500'
      };
    case 'DIBATALKAN':
      return {
        label: 'Dibatalkan',
        color: 'bg-rose-100 text-rose-800 border-rose-300',
        dot: 'bg-rose-500'
      };
    default:
      return {
        label: status || 'Tidak diketahui',
        color: 'bg-slate-100 text-slate-800 border-slate-300',
        dot: 'bg-slate-400'
      };
  }
};
