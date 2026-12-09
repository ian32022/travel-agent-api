import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axiosInstance';
import { getErrorMessage } from '../../utils/apiError';
import MetricCard from '../../components/staff/MetricCard';
import StaffIcon from '../../components/staff/StaffIcon';
import Spinner from '../../components/common/Spinner';
import AlertError from '../../components/common/AlertError';

const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchDashboard = async () => {
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await api.get('/admin/dashboard');
      if (res.data?.sukses) {
        setData(res.data.data || {});
      } else {
        setErrorMsg(res.data?.pesan || 'Gagal memuat dashboard admin.');
      }
    } catch (err) {
      console.error('Error memuat dashboard admin:', err);
      setErrorMsg(getErrorMessage(err, 'Gagal memuat dashboard admin.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const metrics = [
    {
      key: 'jumlah_menunggu_verifikasi',
      label: 'Pembayaran Menunggu Verifikasi',
      hint: 'Bukti transfer yang perlu diperiksa admin.',
      icon: 'clock',
      accent: 'amber',
      to: '/admin/booking',
    },
    {
      key: 'jumlah_booking_menunggu',
      label: 'Booking Menunggu',
      hint: 'Pemesanan berstatus MENUNGGU konfirmasi.',
      icon: 'booking',
      accent: 'blue',
      to: '/admin/booking?status=MENUNGGU',
    },
    {
      key: 'jumlah_pemesanan_hari_ini',
      label: 'Pemesanan Hari Ini',
      hint: 'Pemesanan baru yang dibuat hari ini.',
      icon: 'users',
      accent: 'purple',
      to: '/admin/booking',
    },
    {
      key: 'jumlah_paket_tersedia',
      label: 'Paket Tersedia',
      hint: 'Paket aktif yang dapat dipesan pelanggan.',
      icon: 'package',
      accent: 'emerald',
      to: '/admin/paket',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Ringkasan Operasional
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Pantau aktivitas booking, verifikasi pembayaran, dan ketersediaan paket.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/booking"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-blue-600 hover:bg-brand-blue-700 shadow-sm transition"
          >
            <StaffIcon name="booking" className="w-4 h-4" />
            Kelola Booking
          </Link>
          <Link
            to="/admin/paket"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition"
          >
            <StaffIcon name="package" className="w-4 h-4" />
            Kelola Paket
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft">
          <Spinner size="lg" text="Memuat dashboard admin..." />
        </div>
      ) : errorMsg ? (
        <AlertError message={errorMsg} onRetry={fetchDashboard} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {metrics.map((metric) => (
            <MetricCard
              key={metric.key}
              label={metric.label}
              value={Number(data?.[metric.key] || 0).toLocaleString('id-ID')}
              hint={metric.hint}
              icon={metric.icon}
              accent={metric.accent}
              to={metric.to}
            />
          ))}
        </div>
      )}

      {!loading && !errorMsg && (
        <div className="bg-gradient-to-r from-slate-900 to-brand-blue-900 rounded-3xl p-6 sm:p-8 text-white shadow-soft">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="max-w-xl">
              <span className="text-[10px] font-bold uppercase tracking-widest text-brand-blue-100">
                Alur Kerja Admin
              </span>
              <h3 className="text-xl font-extrabold mt-1">
                Periksa pembayaran, konfirmasi booking, lalu selesaikan pesanan.
              </h3>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                Gunakan menu Booking untuk melihat detail pelanggan, membuka bukti transfer,
                memverifikasi pembayaran, dan mengubah status booking sesuai alur yang berlaku.
              </p>
            </div>
            <Link
              to="/admin/booking"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-slate-900 text-sm font-bold hover:bg-slate-100 transition flex-shrink-0"
            >
              Buka Daftar Booking
              <StaffIcon name="arrowRight" className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
