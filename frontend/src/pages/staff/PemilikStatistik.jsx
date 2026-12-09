import React, { useEffect, useState } from 'react';
import api from '../../api/axiosInstance';
import { getErrorMessage } from '../../utils/apiError';
import { formatRupiah, formatTanggal } from '../../utils/formatters';
import MetricCard from '../../components/staff/MetricCard';
import StaffIcon from '../../components/staff/StaffIcon';
import Spinner from '../../components/common/Spinner';
import AlertError from '../../components/common/AlertError';
import EmptyState from '../../components/common/EmptyState';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const PERIODE_OPTIONS = [
  { value: 'bulan_ini', label: 'Bulan ini' },
  { value: 'bulan_lalu', label: 'Bulan lalu' },
  { value: 'tiga_bulan', label: 'Tiga bulan terakhir' },
  { value: 'tahun_ini', label: 'Tahun ini' },
  { value: 'kustom', label: 'Rentang kustom' },
];

const INTERVAL_OPTIONS = [
  { value: '', label: 'Otomatis (default)' },
  { value: 'harian', label: 'Harian' },
  { value: 'bulanan', label: 'Bulanan' },
];

const inputClass =
  'w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 transition';

const formatGrafikLabel = (label, interval) => {
  if (!label) {
    return '-';
  }

  if (interval === 'bulanan') {
    const [year, month] = label.split('-').map(Number);
    if (!year || !month) {
      return label;
    }

    return new Intl.DateTimeFormat('id-ID', {
      month: 'short',
      year: '2-digit',
    }).format(new Date(year, month - 1, 1));
  }

  const date = new Date(`${label}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return label;
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
  }).format(date);
};

const formatCompactRupiah = (value) => {
  const num = Number(value) || 0;
  if (num === 0) {
    return 'Rp0';
  }

  return `Rp${new Intl.NumberFormat('id-ID', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(num)}`;
};

const RevenueTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) {
    return null;
  }

  const item = payload[0].payload;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg">
      <p className="text-xs font-bold text-slate-800">{item.labelFormatted}</p>
      <p className="mt-1 text-sm font-black text-emerald-700">
        {formatRupiah(item.pendapatan)}
      </p>
      <p className="text-[11px] text-slate-500">{item.jumlah_transaksi} transaksi</p>
    </div>
  );
};

const PemilikStatistik = () => {
  const [periode, setPeriode] = useState('bulan_ini');
  const [interval, setIntervalValue] = useState('');
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [applied, setApplied] = useState({
    periode: 'bulan_ini',
    interval: '',
    dari: '',
    sampai: '',
  });

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchStatistik = async () => {
    setLoading(true);
    setErrorMsg('');

    try {
      const params = { periode: applied.periode };
      if (applied.interval) params.interval = applied.interval;
      if (applied.periode === 'kustom') {
        params.dari = applied.dari;
        params.sampai = applied.sampai;
      }

      const res = await api.get('/pemilik/statistik', { params });
      if (res.data?.sukses) {
        setData(res.data.data || null);
      } else {
        setErrorMsg(res.data?.pesan || 'Gagal memuat statistik keuangan.');
      }
    } catch (err) {
      console.error('Error memuat statistik pemilik:', err);
      setErrorMsg(getErrorMessage(err, 'Gagal memuat statistik keuangan.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatistik();
  }, [applied]);

  const handleApply = (event) => {
    event.preventDefault();

    if (periode === 'kustom') {
      if (!dari || !sampai) {
        setErrorMsg('Tanggal dari dan sampai wajib diisi untuk rentang kustom.');
        return;
      }
      if (dari > sampai) {
        setErrorMsg('Tanggal dari tidak boleh setelah tanggal sampai.');
        return;
      }
    }

    setErrorMsg('');
    setApplied({ periode, interval, dari, sampai });
  };

  const resetToCurrentMonth = () => {
    setPeriode('bulan_ini');
    setIntervalValue('');
    setDari('');
    setSampai('');
    setErrorMsg('');
    setApplied({ periode: 'bulan_ini', interval: '', dari: '', sampai: '' });
  };

  const ringkasan = data?.ringkasan || {};
  const hasTransactions = Number(ringkasan.jumlah_transaksi_lunas || 0) > 0;
  const periodLabel = data?.periode
    ? `${formatTanggal(data.periode.dari)} - ${formatTanggal(data.periode.sampai)}`
    : '';

  const chartData = (data?.grafik || []).map((item) => ({
    ...item,
    labelFormatted: formatGrafikLabel(item.label, data?.periode?.interval),
  }));
  const topPakets = (data?.paket_terlaris || []).slice(0, 5);

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Statistik Keuangan
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Analisis pendapatan dari pembayaran LUNAS berdasarkan periode verifikasi.
          </p>
        </div>
        {periodLabel && (
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600">
            <StaffIcon name="chart" className="w-4 h-4 text-brand-purple-600" />
            {periodLabel}
          </span>
        )}
      </div>

      <form
        onSubmit={handleApply}
        className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-soft space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div>
            <label htmlFor="stat-periode" className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Periode
            </label>
            <select
              id="stat-periode"
              value={periode}
              onChange={(event) => setPeriode(event.target.value)}
              className={inputClass}
            >
              {PERIODE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="stat-interval" className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Interval Grafik
            </label>
            <select
              id="stat-interval"
              value={interval}
              onChange={(event) => setIntervalValue(event.target.value)}
              className={inputClass}
            >
              {INTERVAL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {periode === 'kustom' ? (
            <>
              <div>
                <label htmlFor="stat-dari" className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Dari Tanggal
                </label>
                <input
                  id="stat-dari"
                  type="date"
                  value={dari}
                  onChange={(event) => setDari(event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="stat-sampai" className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Sampai Tanggal
                </label>
                <input
                  id="stat-sampai"
                  type="date"
                  value={sampai}
                  onChange={(event) => setSampai(event.target.value)}
                  className={inputClass}
                />
              </div>
            </>
          ) : (
            <div className="sm:col-span-2 xl:col-span-2 flex items-end">
              <p className="text-xs text-slate-400 leading-relaxed">
                Rentang tanggal mengikuti periode yang dipilih. Pilih “Rentang kustom” untuk
                menentukan tanggal sendiri (maksimal 366 hari).
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={resetToCurrentMonth}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
          >
            Bulan Ini
          </button>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-purple-600 hover:bg-brand-purple-700 shadow-sm transition"
          >
            <StaffIcon name="refresh" className="w-4 h-4" />
            Terapkan Filter
          </button>
        </div>
      </form>

      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft">
          <Spinner size="lg" text="Memuat statistik keuangan..." />
        </div>
      ) : errorMsg ? (
        <AlertError message={errorMsg} onRetry={fetchStatistik} />
      ) : !data ? (
        <EmptyState
          title="Statistik belum tersedia"
          description="Data statistik keuangan belum dapat ditampilkan untuk periode ini."
          actionText="Tampilkan Bulan Ini"
          onAction={resetToCurrentMonth}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <MetricCard
              label="Total Pendapatan"
              value={formatRupiah(ringkasan.total_pendapatan)}
              hint="Pembayaran LUNAS pada periode terpilih."
              icon="money"
              accent="emerald"
            />
            <MetricCard
              label="Transaksi Lunas"
              value={Number(ringkasan.jumlah_transaksi_lunas || 0).toLocaleString('id-ID')}
              hint="Jumlah pembayaran yang sudah diverifikasi LUNAS."
              icon="check"
              accent="blue"
            />
            <MetricCard
              label="Rata-rata Transaksi"
              value={formatRupiah(ringkasan.rata_rata_nilai_transaksi)}
              hint="Nilai rata-rata per transaksi LUNAS."
              icon="chart"
              accent="purple"
            />
            <MetricCard
              label="Nilai Menunggu Konfirmasi"
              value={formatRupiah(ringkasan.nilai_menunggu_konfirmasi)}
              hint="Total nilai pembayaran yang masih menunggu verifikasi."
              icon="clock"
              accent="amber"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 px-5 py-4 shadow-soft flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Pemesanan Dibuat
                </p>
                <p className="text-xl font-black text-slate-900 mt-1">
                  {Number(ringkasan.jumlah_pemesanan_dibuat || 0).toLocaleString('id-ID')}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-brand-blue-50 text-brand-blue-700 flex items-center justify-center">
                <StaffIcon name="booking" className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 px-5 py-4 shadow-soft flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Pembayaran Ditolak
                </p>
                <p className="text-xl font-black text-slate-900 mt-1">
                  {Number(ringkasan.jumlah_ditolak || 0).toLocaleString('id-ID')}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                <StaffIcon name="close" className="w-5 h-5" />
              </div>
            </div>
          </div>

          {!hasTransactions ? (
            <EmptyState
              title="Belum ada transaksi lunas"
              description={`Tidak ada pembayaran LUNAS pada periode ${periodLabel}. Coba pilih periode lain.`}
              actionText="Tampilkan Bulan Ini"
              onAction={resetToCurrentMonth}
            />
          ) : (
            <>
              <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-soft">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Tren Pendapatan
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Interval {data.periode?.interval === 'bulanan' ? 'bulanan' : 'harian'}.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-3 py-1.5 rounded-xl">
                    Total {formatRupiah(ringkasan.total_pendapatan)}
                  </span>
                </div>

                {chartData.length === 0 ? (
                  <p className="text-sm text-slate-500 mt-5">
                    Data grafik pendapatan belum tersedia pada periode ini.
                  </p>
                ) : (
                  <div className="mt-5 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={chartData}
                        margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#e2e8f0"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="labelFormatted"
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          tickLine={false}
                          axisLine={{ stroke: '#e2e8f0' }}
                          minTickGap={24}
                        />
                        <YAxis
                          tickFormatter={formatCompactRupiah}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          tickLine={false}
                          axisLine={false}
                          width={74}
                        />
                        <Tooltip
                          content={<RevenueTooltip />}
                          cursor={{ stroke: '#cbd5e1', strokeWidth: 1 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="pendapatan"
                          name="Pendapatan"
                          stroke="#9333ea"
                          strokeWidth={3}
                          dot={false}
                          activeDot={{
                            r: 5,
                            strokeWidth: 2,
                            stroke: '#ffffff',
                            fill: '#9333ea',
                          }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-soft">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <h3 className="text-base font-extrabold text-slate-900">
                      Pendapatan per Kategori
                    </h3>
                    <span className="text-[11px] font-bold text-slate-400">
                      {(data.per_kategori || []).length} kategori
                    </span>
                  </div>

                  {(data.per_kategori || []).length === 0 ? (
                    <p className="text-sm text-slate-500 mt-5">
                      Belum ada data pendapatan per kategori pada periode ini.
                    </p>
                  ) : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[420px] text-sm">
                        <thead>
                          <tr className="border-b border-slate-100 text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">
                            <th className="py-2.5 pr-3">Kategori</th>
                            <th className="py-2.5 px-3 text-right">Transaksi</th>
                            <th className="py-2.5 pl-3 text-right">Pendapatan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.per_kategori.map((item) => (
                            <tr
                              key={item.kategori}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="py-3 pr-3 font-semibold text-slate-700">
                                {item.kategori}
                              </td>
                              <td className="py-3 px-3 text-right text-slate-600">
                                {Number(item.jumlah_transaksi || 0).toLocaleString('id-ID')}
                              </td>
                              <td className="py-3 pl-3 text-right font-bold text-slate-900">
                                {formatRupiah(item.pendapatan)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-soft">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <h3 className="text-base font-extrabold text-slate-900">
                      5 Paket Terlaris
                    </h3>
                    <span className="text-[11px] font-bold text-slate-400">Top 5</span>
                  </div>

                  {topPakets.length === 0 ? (
                    <p className="text-sm text-slate-500 mt-5">
                      Belum ada data paket terlaris pada periode ini.
                    </p>
                  ) : (
                    <ol className="mt-4 divide-y divide-slate-100">
                      {topPakets.map((item, index) => (
                        <li key={item.nama_paket} className="py-3.5 flex items-start gap-3">
                          <span className="w-7 h-7 rounded-lg bg-brand-purple-50 text-brand-purple-700 flex items-center justify-center text-xs font-black flex-shrink-0">
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-slate-800 break-words">
                              {item.nama_paket}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {item.jumlah_transaksi} transaksi
                            </p>
                          </div>
                          <span className="text-sm font-bold text-emerald-700 flex-shrink-0">
                            {formatRupiah(item.pendapatan)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default PemilikStatistik;
