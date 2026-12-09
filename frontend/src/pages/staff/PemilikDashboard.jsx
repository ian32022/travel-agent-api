import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axiosInstance';
import { getErrorMessage } from '../../utils/apiError';
import { formatRupiah } from '../../utils/formatters';
import MetricCard from '../../components/staff/MetricCard';
import StaffIcon from '../../components/staff/StaffIcon';
import Spinner from '../../components/common/Spinner';
import AlertError from '../../components/common/AlertError';

const PemilikDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchDashboard = async () => {
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await api.get('/pemilik/dashboard');
      if (res.data?.sukses) {
        setData(res.data.data || {});
      } else {
        setErrorMsg(res.data?.pesan || 'Gagal memuat dashboard pemilik.');
      }
    } catch (err) {
      console.error('Error memuat dashboard pemilik:', err);
      setErrorMsg(getErrorMessage(err, 'Gagal memuat dashboard pemilik.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const metrics = [
    {
      key: 'total_pendapatan_bulan_ini',
      label: 'Pendapatan Bulan Ini',
      hint: 'Total nilai pembayaran LUNAS yang diverifikasi bulan ini.',
      icon: 'money',
      accent: 'emerald',
      format: (value) => formatRupiah(value),
      to: '/pemilik/statistik',
    },
    {
      key: 'jumlah_transaksi_lunas_bulan_ini',
      label: 'Transaksi Lunas',
      hint: 'Jumlah pembayaran LUNAS pada bulan berjalan.',
      icon: 'check',
      accent: 'blue',
      format: (value) => Number(value || 0).toLocaleString('id-ID'),
      to: '/pemilik/statistik',
    },
    {
      key: 'jumlah_menunggu_konfirmasi',
      label: 'Menunggu Konfirmasi',
      hint: 'Pembayaran yang saat ini menunggu verifikasi admin.',
      icon: 'clock',
      accent: 'amber',
      format: (value) => Number(value || 0).toLocaleString('id-ID'),
      to: '/pemilik/booking',
    },
    {
      key: 'jumlah_pemesanan_hari_ini',
      label: 'Pemesanan Hari Ini',
      hint: 'Pemesanan baru yang dibuat hari ini.',
      icon: 'users',
      accent: 'purple',
      format: (value) => Number(value || 0).toLocaleString('id-ID'),
      to: '/pemilik/booking',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Ringkasan Bisnis
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Gambaran singkat pendapatan dan aktivitas pemesanan bulan ini.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/pemilik/statistik"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-purple-600 hover:bg-brand-purple-700 shadow-sm transition"
          >
            <StaffIcon name="chart" className="w-4 h-4" />
            Lihat Statistik
          </Link>
          <Link
            to="/pemilik/booking"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition"
          >
            <StaffIcon name="booking" className="w-4 h-4" />
            Daftar Booking
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft">
          <Spinner size="lg" text="Memuat dashboard pemilik..." />
        </div>
      ) : errorMsg ? (
        <AlertError message={errorMsg} onRetry={fetchDashboard} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {metrics.map((metric) => (
            <MetricCard
              key={metric.key}
              label={metric.label}
              value={metric.format(data?.[metric.key])}
              hint={metric.hint}
              icon={metric.icon}
              accent={metric.accent}
              to={metric.to}
            />
          ))}
        </div>
      )}

      {!loading && !errorMsg && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-brand-purple-600">
                  Akses Cepat
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-1">
                  Laporan keuangan dan operasional
                </h3>
                <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                  Buka statistik untuk melihat tren pendapatan, rincian per kategori, dan paket
                  terlaris. Daftar booking tersedia dalam mode baca saja.
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-brand-purple-50 text-brand-purple-700 flex items-center justify-center flex-shrink-0">
                <StaffIcon name="chart" className="w-6 h-6" />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                to="/pemilik/statistik"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition"
              >
                Buka Statistik
                <StaffIcon name="arrowRight" className="w-4 h-4" />
              </Link>
              <Link
                to="/pemilik/booking"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
              >
                Lihat Booking
              </Link>
            </div>
          </div>

          <div className="bg-gradient-to-br from-brand-purple-700 to-brand-blue-800 rounded-3xl p-6 text-white shadow-soft">
            <span className="text-[10px] font-bold uppercase tracking-widest text-brand-purple-100">
              Catatan
            </span>
            <h3 className="text-lg font-extrabold mt-1">Mode Pemilik</h3>
            <p className="text-sm text-slate-200 mt-2 leading-relaxed">
              Anda dapat melihat seluruh booking dan statistik, tetapi tidak dapat mengubah status
              booking atau memverifikasi pembayaran. Tindakan tersebut merupakan kewenangan admin.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default PemilikDashboard;
