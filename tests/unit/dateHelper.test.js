const {
  getWIBNow,
  formatDateYMD,
  formatDateYM,
  resolvePeriode,
  generateTimeSequence
} = require('../../utils/dateHelper');

describe('Unit: Helper dateHelper (Asia/Jakarta)', () => {
  beforeEach(() => {
    // Tetapkan waktu sistem agar tidak bergantung pada tanggal saat ini:
    // 2026-06-15 10:00 UTC = 2026-06-15 17:00 WIB
    jest.useFakeTimers().setSystemTime(new Date('2026-06-15T10:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('getWIBNow, formatDateYMD, dan formatDateYM memformat tanggal dengan benar', () => {
    const wib = getWIBNow();
    expect(formatDateYMD(wib)).toBe('2026-06-15');
    expect(formatDateYM(wib)).toBe('2026-06');
  });

  test('resolvePeriode menghitung bulan_ini, bulan_lalu, tiga_bulan, dan tahun_ini', () => {
    expect(resolvePeriode('bulan_ini')).toEqual({
      dari: '2026-06-01',
      sampai: '2026-06-30',
      interval: 'harian'
    });

    expect(resolvePeriode('bulan_lalu')).toEqual({
      dari: '2026-05-01',
      sampai: '2026-05-31',
      interval: 'harian'
    });

    expect(resolvePeriode('tiga_bulan')).toEqual({
      dari: '2026-04-01',
      sampai: '2026-06-30',
      interval: 'bulanan'
    });

    expect(resolvePeriode('tahun_ini')).toEqual({
      dari: '2026-01-01',
      sampai: '2026-12-31',
      interval: 'bulanan'
    });
  });

  test('resolvePeriode kustom memilih interval otomatis dan memvalidasi parameter', () => {
    expect(resolvePeriode('kustom', '2026-01-01', '2026-01-31')).toEqual({
      dari: '2026-01-01',
      sampai: '2026-01-31',
      interval: 'harian'
    });

    expect(resolvePeriode('kustom', '2026-01-01', '2026-04-30')).toEqual({
      dari: '2026-01-01',
      sampai: '2026-04-30',
      interval: 'bulanan'
    });

    expect(() => resolvePeriode('tidak_ada')).toThrow('Periode tidak valid');
    expect(() => resolvePeriode('kustom', '2026-06-10', '2026-06-01')).toThrow(
      'Tanggal dari tidak boleh lebih besar'
    );
    expect(() => resolvePeriode('kustom', '2025-01-01', '2026-06-01')).toThrow(
      'maksimal adalah 366 hari'
    );
    expect(() => resolvePeriode('kustom', '01-01-2026', '2026-01-10')).toThrow(
      'Format tanggal dari atau sampai tidak valid'
    );
  });

  test('generateTimeSequence mengisi seluruh titik harian dan bulanan lintas tahun', () => {
    expect(generateTimeSequence('2026-02-27', '2026-03-02', 'harian')).toEqual([
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02'
    ]);

    expect(generateTimeSequence('2025-11-01', '2026-02-28', 'bulanan')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02'
    ]);
  });
});
