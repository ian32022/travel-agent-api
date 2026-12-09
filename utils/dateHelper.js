/**
 * Helper tanggal dan rentang periode untuk statistik dan pelaporan
 * Seluruh kalkulasi diselaraskan dengan zona waktu Asia/Jakarta (WIB / UTC+7)
 */

const getWIBNow = () => {
  const now = new Date();
  const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
  return new Date(utc + (3600000 * 7));
};

const formatDateYMD = (date) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatDateYM = (date) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
};

const getLastDayOfMonth = (year, monthIndex) => {
  return new Date(year, monthIndex + 1, 0).getDate();
};

const resolvePeriode = (periode = 'bulan_ini', dariParam, sampaiParam, intervalParam) => {
  const validPeriode = ['bulan_ini', 'bulan_lalu', 'tiga_bulan', 'tahun_ini', 'kustom'];
  if (!validPeriode.includes(periode)) {
    throw new Error('Periode tidak valid. Pilihan: bulan_ini, bulan_lalu, tiga_bulan, tahun_ini, kustom.');
  }

  const now = getWIBNow();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0 - 11

  let dariStr = '';
  let sampaiStr = '';
  let defaultInterval = 'harian';

  if (periode === 'bulan_ini') {
    dariStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
    const lastDay = getLastDayOfMonth(currentYear, currentMonth);
    sampaiStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    defaultInterval = 'harian';
  } else if (periode === 'bulan_lalu') {
    const prevMonthDate = new Date(currentYear, currentMonth - 1, 1);
    const prevYear = prevMonthDate.getFullYear();
    const prevMonth = prevMonthDate.getMonth();
    const lastDay = getLastDayOfMonth(prevYear, prevMonth);
    dariStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-01`;
    sampaiStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    defaultInterval = 'harian';
  } else if (periode === 'tiga_bulan') {
    // 3 bulan terakhir: mulai dari 1 bulan 2 bulan lalu s.d. akhir bulan ini
    const start3m = new Date(currentYear, currentMonth - 2, 1);
    const sYear = start3m.getFullYear();
    const sMonth = start3m.getMonth();
    dariStr = `${sYear}-${String(sMonth + 1).padStart(2, '0')}-01`;
    const lastDay = getLastDayOfMonth(currentYear, currentMonth);
    sampaiStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    defaultInterval = 'bulanan';
  } else if (periode === 'tahun_ini') {
    dariStr = `${currentYear}-01-01`;
    sampaiStr = `${currentYear}-12-31`;
    defaultInterval = 'bulanan';
  } else if (periode === 'kustom') {
    if (!dariParam || !sampaiParam) {
      throw new Error('Parameter dari dan sampai wajib diisi dengan format YYYY-MM-DD untuk periode kustom.');
    }
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(dariParam) || !dateRegex.test(sampaiParam)) {
      throw new Error('Format tanggal dari atau sampai tidak valid (gunakan format YYYY-MM-DD).');
    }

    const d1 = new Date(dariParam);
    const d2 = new Date(sampaiParam);
    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) {
      throw new Error('Tanggal dari atau sampai tidak valid.');
    }

    if (dariParam > sampaiParam) {
      throw new Error('Tanggal dari tidak boleh lebih besar dari tanggal sampai.');
    }

    const diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
    if (diffDays > 366) {
      throw new Error('Rentang tanggal kustom maksimal adalah 366 hari.');
    }

    dariStr = dariParam;
    sampaiStr = sampaiParam;
    defaultInterval = diffDays <= 62 ? 'harian' : 'bulanan';
  }

  const interval = intervalParam && ['harian', 'bulanan'].includes(intervalParam)
    ? intervalParam
    : defaultInterval;

  return {
    dari: dariStr,
    sampai: sampaiStr,
    interval
  };
};

const generateTimeSequence = (dariStr, sampaiStr, interval) => {
  const labels = [];
  if (interval === 'harian') {
    const current = new Date(dariStr + 'T00:00:00+07:00');
    const end = new Date(sampaiStr + 'T00:00:00+07:00');

    while (current <= end) {
      labels.push(formatDateYMD(current));
      current.setDate(current.getDate() + 1);
    }
  } else {
    // interval === 'bulanan'
    const [startYear, startMonth] = dariStr.split('-').map(Number);
    const [endYear, endMonth] = sampaiStr.split('-').map(Number);

    let y = startYear;
    let m = startMonth;

    while (y < endYear || (y === endYear && m <= endMonth)) {
      labels.push(`${y}-${String(m).padStart(2, '0')}`);
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
  }
  return labels;
};

module.exports = {
  getWIBNow,
  formatDateYMD,
  formatDateYM,
  resolvePeriode,
  generateTimeSequence
};
