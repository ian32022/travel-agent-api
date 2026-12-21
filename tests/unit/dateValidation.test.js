const { isValidCalendarDate } = require('../../controllers/pemesananController');
const { getWIBNow, formatDateYMD } = require('../../utils/dateHelper');

describe('Unit: Validasi Tanggal Pemesanan', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test('Menerima tanggal kalender YYYY-MM-DD yang valid', () => {
    expect(isValidCalendarDate('2026-01-15')).toBe(true);
    expect(isValidCalendarDate('2026-02-28')).toBe(true);
    expect(isValidCalendarDate('2024-02-29')).toBe(true); // Tahun kabisat
  });

  test('Menolak tanggal kalender yang tidak ada atau tahun bukan kabisat', () => {
    expect(isValidCalendarDate('2025-02-29')).toBe(false); // 2025 bukan kabisat
    expect(isValidCalendarDate('2026-02-30')).toBe(false);
    expect(isValidCalendarDate('2026-04-31')).toBe(false);
    expect(isValidCalendarDate('2026-13-01')).toBe(false);
    expect(isValidCalendarDate('2026-00-10')).toBe(false);
  });

  test('Menolak format tanggal salah dan tipe non-string', () => {
    expect(isValidCalendarDate('15-01-2026')).toBe(false);
    expect(isValidCalendarDate('2026/01/15')).toBe(false);
    expect(isValidCalendarDate('')).toBe(false);
    expect(isValidCalendarDate(null)).toBe(false);
    expect(isValidCalendarDate(undefined)).toBe(false);
  });

  test('Perbandingan tanggal masa lalu terhadap WIB deterministik dengan waktu tetap', () => {
    // 2026-05-10 23:00 UTC = 2026-05-11 06:00 WIB
    jest.useFakeTimers().setSystemTime(new Date('2026-05-10T23:00:00.000Z'));

    const todayWIB = formatDateYMD(getWIBNow());
    expect(todayWIB).toBe('2026-05-11');
    expect('2026-05-10' < todayWIB).toBe(true);
    expect('2026-05-11' < todayWIB).toBe(false);
    expect('2026-05-12' < todayWIB).toBe(false);
  });
});
