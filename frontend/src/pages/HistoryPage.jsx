import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axiosInstance';
import { formatRupiah, formatTanggal } from '../utils/formatters';
import { PaymentBadge, BookingBadge } from '../components/common/Badge';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import AlertError from '../components/common/AlertError';

const HistoryPage = () => {
  const [pemesanans, setPemesanans] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchHistory = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const params = {
        page,
        limit: 10,
      };
      if (statusFilter) {
        params.status_pembayaran = statusFilter;
      }

      const res = await api.get('/pemesanan/saya', { params });
      if (res.data?.sukses) {
        setPemesanans(res.data.data || []);
        setTotalPages(res.data.totalPages || 1);
        setTotalItems(res.data.total !== undefined ? res.data.total : (res.data.data?.length || 0));
      }
    } catch (err) {
      console.error('Error memuat histori:', err);
      setErrorMsg(err.response?.data?.pesan || 'Gagal memuat histori pesanan Anda.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [page, statusFilter]);

  const handleFilterChange = (status) => {
    setStatusFilter(status);
    setPage(1);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Histori Pemesanan Saya
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Pantau seluruh riwayat pesanan tiket dan status verifikasi pembayaran Anda
        </p>
      </div>

      {/* Filter Status Pembayaran */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {[
          { key: '', label: 'Semua Status' },
          { key: 'BELUM_BAYAR', label: 'Belum Bayar' },
          { key: 'SEDANG_DIKONFIRMASI', label: 'Sedang Dikonfirmasi' },
          { key: 'LUNAS', label: 'Lunas' },
          { key: 'DITOLAK', label: 'Ditolak' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => handleFilterChange(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              statusFilter === tab.key
                ? 'bg-brand-blue-600 text-white shadow-md shadow-brand-blue-500/20'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AlertError message={errorMsg} onRetry={fetchHistory} />

      {loading ? (
        <Spinner size="lg" text="Memuat riwayat pemesanan..." />
      ) : pemesanans.length === 0 ? (
        <EmptyState
          title="Histori masih kosong"
          description={
            statusFilter
              ? 'Tidak ada pemesanan dengan status pembayaran yang dipilih.'
              : 'Anda belum memiliki riwayat pemesanan. Jelajahi paket kami dan pesan sekarang!'
          }
          actionText="Jelajahi Paket Wisata"
          onAction={() => (window.location.href = '/')}
        />
      ) : (
        <div className="space-y-4">
          {pemesanans.map((order) => {
            const statusBayar = order.pembayaran?.status_pembayaran || 'BELUM_BAYAR';
            const statusBooking = order.status_booking || 'MENUNGGU';
            const needsUpload = statusBayar === 'BELUM_BAYAR' || statusBayar === 'DITOLAK';

            return (
              <div
                key={order.id}
                className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-soft hover:shadow-soft-hover transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2.5 py-1 rounded-lg">
                      {order.kode}
                    </span>
                    <BookingBadge status={statusBooking} />
                    <PaymentBadge status={statusBayar} />
                  </div>

                  <Link to={`/histori/${order.id}`}>
                    <h3 className="text-lg font-bold text-slate-900 hover:text-brand-blue-600 transition">
                      {order.paket?.nama || 'Paket Layanan'}
                    </h3>
                  </Link>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>
                      Total Tagihan: <strong className="text-slate-800 font-bold">{formatRupiah(order.total_biaya)}</strong>
                    </span>
                    {order.jumlah_peserta && <span>&bull; {order.jumlah_peserta} Orang</span>}
                    {order.createdAt && <span>&bull; Dibuat: {formatTanggal(order.createdAt)}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <Link
                    to={`/histori/${order.id}`}
                    className="flex-1 sm:flex-none text-center px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                  >
                    Detail
                  </Link>

                  {needsUpload && (
                    <Link
                      to={`/pembayaran/${order.id}`}
                      className="flex-1 sm:flex-none text-center px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-sm transition"
                    >
                      Unggah Bukti
                    </Link>
                  )}
                </div>
              </div>
            );
          })}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
              <span className="text-slate-500">
                Halaman <strong>{page}</strong> dari <strong>{totalPages}</strong> ({totalItems} pemesanan)
              </span>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50 transition"
                >
                  &larr; Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50 transition"
                >
                  Selanjutnya &rarr;
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HistoryPage;
