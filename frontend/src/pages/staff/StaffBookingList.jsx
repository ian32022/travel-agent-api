import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axiosInstance';
import { getErrorMessage } from '../../utils/apiError';
import { formatRupiah, formatTanggal } from '../../utils/formatters';
import { PaymentBadge, BookingBadge } from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';
import AlertError from '../../components/common/AlertError';
import EmptyState from '../../components/common/EmptyState';
import StaffIcon from '../../components/staff/StaffIcon';

const STATUS_OPTIONS = [
  { value: '', label: 'Semua status booking' },
  { value: 'MENUNGGU', label: 'Menunggu' },
  { value: 'DIKONFIRMASI', label: 'Dikonfirmasi' },
  { value: 'SELESAI', label: 'Selesai' },
  { value: 'DIBATALKAN', label: 'Dibatalkan' },
];

const StaffBookingList = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const isPemilik = user?.role === 'PEMILIK';
  const basePath = isPemilik ? '/pemilik/booking' : '/admin/booking';

  const initialStatus = searchParams.get('status') || '';
  const [statusFilter, setStatusFilter] = useState(
    STATUS_OPTIONS.some((option) => option.value === initialStatus) ? initialStatus : ''
  );
  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(1);

  const [bookings, setBookings] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchBookings = async () => {
    setLoading(true);
    setErrorMsg('');

    try {
      const params = { page, limit: 10 };
      if (statusFilter) params.status = statusFilter;
      if (appliedQuery) params.q = appliedQuery;

      const res = await api.get('/admin/booking', { params });
      if (res.data?.sukses) {
        const payload = res.data.data || {};
        setBookings(payload.bookings || []);
        setTotalItems(payload.total || 0);
        setTotalPages(Math.max(1, payload.totalPages || 1));
      } else {
        setErrorMsg(res.data?.pesan || 'Gagal memuat daftar booking.');
      }
    } catch (err) {
      console.error('Error memuat daftar booking:', err);
      setErrorMsg(getErrorMessage(err, 'Gagal memuat daftar booking.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const statusFromUrl = searchParams.get('status') || '';
    const nextStatus = STATUS_OPTIONS.some((option) => option.value === statusFromUrl)
      ? statusFromUrl
      : '';

    setStatusFilter(nextStatus);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    fetchBookings();
  }, [page, statusFilter, appliedQuery]);

  const handleSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setAppliedQuery(queryInput.trim());
  };

  const handleStatusChange = (event) => {
    setStatusFilter(event.target.value);
    setPage(1);
  };

  const resetFilters = () => {
    setQueryInput('');
    setAppliedQuery('');
    setStatusFilter('');
    setPage(1);
  };

  const hasFilter = Boolean(statusFilter || appliedQuery);

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {isPemilik ? 'Daftar Booking' : 'Manajemen Booking'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {isPemilik
              ? 'Lihat seluruh pemesanan pelanggan dalam mode baca saja.'
              : 'Cari, periksa detail, dan kelola status seluruh pemesanan pelanggan.'}
          </p>
        </div>

        {isPemilik && (
          <span className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-brand-purple-50 text-brand-purple-700 text-xs font-bold border border-brand-purple-100">
            <StaffIcon name="document" className="w-4 h-4" />
            Mode baca saja
          </span>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-soft">
        <form onSubmit={handleSearch} className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
              <StaffIcon name="search" className="w-5 h-5" />
            </span>
            <input
              type="search"
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              placeholder="Cari kode booking atau nama pelanggan..."
              className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 transition"
            />
          </div>

          <select
            value={statusFilter}
            onChange={handleStatusChange}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 transition"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 lg:flex-none px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-blue-600 hover:bg-brand-blue-700 shadow-sm transition"
            >
              Cari
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
            >
              Reset
            </button>
          </div>
        </form>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft">
          <Spinner size="lg" text="Memuat daftar booking..." />
        </div>
      ) : errorMsg ? (
        <AlertError message={errorMsg} onRetry={fetchBookings} />
      ) : bookings.length === 0 ? (
        <EmptyState
          title={hasFilter ? 'Booking tidak ditemukan' : 'Belum ada booking'}
          description={
            hasFilter
              ? 'Tidak ada pemesanan yang cocok dengan pencarian atau status yang dipilih.'
              : 'Belum ada pelanggan yang membuat pemesanan.'
          }
          actionText={hasFilter ? 'Hapus Filter' : undefined}
          onAction={hasFilter ? resetFilters : undefined}
        />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-[1040px] w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr className="text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  <th className="px-5 py-4">Kode / Dibuat</th>
                  <th className="px-5 py-4">Pelanggan</th>
                  <th className="px-5 py-4">Paket</th>
                  <th className="px-5 py-4">Kegiatan</th>
                  <th className="px-5 py-4">Total</th>
                  <th className="px-5 py-4">Status Booking</th>
                  <th className="px-5 py-4">Pembayaran</th>
                  <th className="px-5 py-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((booking) => {
                  const paymentStatus = booking.pembayaran?.status_pembayaran || 'BELUM_BAYAR';

                  return (
                    <tr key={booking.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4 align-top">
                        <span className="inline-block font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2 py-1 rounded-lg">
                          {booking.kode}
                        </span>
                        <span className="block text-[11px] text-slate-400 mt-1.5">
                          {formatTanggal(booking.createdAt, true)}
                        </span>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <span className="block text-sm font-bold text-slate-800">
                          {booking.user?.nama_lengkap || '-'}
                        </span>
                        <span className="block text-[11px] text-slate-400 mt-0.5">
                          {booking.user?.email || '-'}
                        </span>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <span className="block text-sm font-semibold text-slate-700">
                          {booking.paket?.nama || '-'}
                        </span>
                        <span className="block text-[11px] text-slate-400 mt-0.5">
                          {booking.paket?.satuan || '-'}
                        </span>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <span className="block text-sm font-semibold text-slate-700">
                          {formatTanggal(booking.tanggal_kegiatan)}
                        </span>
                        <span className="block text-[11px] text-slate-400 mt-0.5">
                          {booking.jumlah_peserta} peserta
                        </span>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <span className="text-sm font-bold text-slate-900">
                          {formatRupiah(booking.total_biaya)}
                        </span>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <BookingBadge status={booking.status_booking} />
                      </td>
                      <td className="px-5 py-4 align-top">
                        <PaymentBadge status={paymentStatus} />
                      </td>
                      <td className="px-5 py-4 align-top text-right">
                        <Link
                          to={`${basePath}/${booking.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-brand-blue-700 bg-brand-blue-50 hover:bg-brand-blue-100 transition"
                        >
                          {isPemilik ? 'Lihat' : 'Kelola'}
                          <StaffIcon name="arrowRight" className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-t border-slate-100 bg-slate-50/50">
            <p className="text-xs text-slate-500">
              Halaman <strong>{page}</strong> dari <strong>{totalPages}</strong> &bull;{' '}
              <strong>{totalItems}</strong> booking
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50 transition"
              >
                <StaffIcon name="arrowLeft" className="w-3.5 h-3.5" />
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50 transition"
              >
                Selanjutnya
                <StaffIcon name="arrowRight" className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StaffBookingList;
