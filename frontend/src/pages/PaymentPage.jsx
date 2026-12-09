import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axiosInstance';
import { formatRupiah, formatTanggal } from '../utils/formatters';
import { getErrorMessage } from '../utils/apiError';
import { loadSnap } from '../utils/snap';
import { PaymentBadge, BookingBadge } from '../components/common/Badge';
import Spinner from '../components/common/Spinner';
import AlertError from '../components/common/AlertError';
import Toast from '../components/common/Toast';

const MAX_POLL_ATTEMPTS = 4;
const POLL_INTERVAL_MS = 3000;

const PaymentPage = () => {
  const { pemesananId } = useParams();

  const [pemesanan, setPemesanan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // State proses Midtrans, sinkronisasi, & polling
  const [payLoading, setPayLoading] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [pollingState, setPollingState] = useState({ active: false, attempt: 0 });
  const [payError, setPayError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const isMountedRef = useRef(true);
  const pollTimerRef = useRef(null);

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (isMountedRef.current) {
      setPollingState({ active: false, attempt: 0 });
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (pollTimerRef.current) {
        window.clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    if (!isMountedRef.current) return;
    setToast({ show: true, message, type });
  }, []);

  const refreshOrderSilent = useCallback(async () => {
    const orderRes = await api.get(`/pemesanan/${pemesananId}`);
    if (orderRes.data?.sukses && isMountedRef.current) {
      setPemesanan(orderRes.data.data);
      return orderRes.data.data;
    }
    return null;
  }, [pemesananId]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      await refreshOrderSilent();
    } catch (err) {
      console.error('Error memuat halaman pembayaran:', err);
      if (isMountedRef.current) {
        setErrorMsg(
          getErrorMessage(err, 'Pemesanan tidak ditemukan atau Anda tidak berwenang.')
        );
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [refreshOrderSilent]);

  useEffect(() => {
    clearPollTimer();
    setPayError('');
    setInfoMsg('');
    fetchData();
  }, [fetchData, clearPollTimer]);

  const applyBackendStatusFeedback = useCallback(
    (statusPembayaran, fromPolling = false) => {
      if (!isMountedRef.current) return;

      if (statusPembayaran === 'LUNAS') {
        setInfoMsg('');
        showToast('Pembayaran terkonfirmasi lunas oleh server!', 'success');
      } else if (statusPembayaran === 'DITOLAK') {
        setInfoMsg('');
        showToast('Pembayaran gagal atau kedaluwarsa. Silakan lakukan bayar ulang.', 'error');
      } else if (statusPembayaran === 'BELUM_BAYAR' && !fromPolling) {
        setInfoMsg(
          'Pembayaran masih menunggu penyelesaian atau konfirmasi dari Midtrans. Sistem sedang memeriksa status terbaru...'
        );
      }
    },
    [showToast]
  );

  const schedulePolling = useCallback(
    (attempt) => {
      if (!isMountedRef.current) return;

      if (attempt > MAX_POLL_ATTEMPTS) {
        setPollingState({ active: false, attempt: 0 });
        setInfoMsg(
          'Status pembayaran masih menunggu konfirmasi Midtrans. Jika Anda sudah membayar, silakan tekan "Periksa Status" beberapa saat lagi.'
        );
        return;
      }

      setPollingState({ active: true, attempt });
      pollTimerRef.current = window.setTimeout(async () => {
        if (!isMountedRef.current) return;
        try {
          const syncRes = await api.post(`/pembayaran/${pemesananId}/midtrans/sinkron`);
          const backendStatus = syncRes.data?.data?.status_pembayaran;
          await refreshOrderSilent();

          if (!isMountedRef.current) return;

          if (backendStatus === 'LUNAS' || backendStatus === 'DITOLAK') {
            clearPollTimer();
            applyBackendStatusFeedback(backendStatus, true);
            return;
          }

          schedulePolling(attempt + 1);
        } catch (err) {
          console.error('Error saat polling sinkron Midtrans:', err);
          if (!isMountedRef.current) return;
          clearPollTimer();
          setPayError(
            getErrorMessage(err, 'Gagal memeriksa pembaruan status pembayaran.')
          );
        }
      }, POLL_INTERVAL_MS);
    },
    [pemesananId, refreshOrderSilent, clearPollTimer, applyBackendStatusFeedback]
  );

  const syncWithBackend = useCallback(
    async ({ enablePolling = true } = {}) => {
      clearPollTimer();
      setPayError('');
      setSyncLoading(true);

      try {
        const syncRes = await api.post(`/pembayaran/${pemesananId}/midtrans/sinkron`);
        const backendStatus = syncRes.data?.data?.status_pembayaran;
        await refreshOrderSilent();

        if (!isMountedRef.current) return;

        applyBackendStatusFeedback(backendStatus, false);

        if (backendStatus === 'BELUM_BAYAR' && enablePolling) {
          schedulePolling(1);
        }
      } catch (err) {
        console.error('Error sinkronisasi status Midtrans:', err);
        if (!isMountedRef.current) return;
        await refreshOrderSilent().catch(() => null);
        setPayError(
          getErrorMessage(err, 'Gagal menyinkronkan status pembayaran dengan server.')
        );
      } finally {
        if (isMountedRef.current) {
          setSyncLoading(false);
        }
      }
    },
    [pemesananId, clearPollTimer, refreshOrderSilent, applyBackendStatusFeedback, schedulePolling]
  );

  const handlePayNow = async () => {
    clearPollTimer();
    setPayError('');
    setInfoMsg('');
    setPayLoading(true);

    try {
      const res = await api.post(`/pembayaran/${pemesananId}/midtrans`);
      const { token, client_key: clientKey } = res.data?.data || {};

      if (!token) {
        throw new Error('Token pembayaran Midtrans tidak diterima dari server.');
      }

      const snap = await loadSnap(clientKey);
      if (!isMountedRef.current) return;

      setPayLoading(false);

      // Pastikan satu sesi pop-up hanya memicu satu panggilan sinkron awal.
      let syncTriggered = false;
      const triggerSyncOnce = () => {
        if (syncTriggered || !isMountedRef.current) return;
        syncTriggered = true;
        syncWithBackend({ enablePolling: true });
      };

      snap.pay(token, {
        onSuccess: () => {
          // Jangan anggap onSuccess sebagai bukti lunas; selalu verifikasi ke backend.
          triggerSyncOnce();
        },
        onPending: () => {
          triggerSyncOnce();
        },
        onError: () => {
          triggerSyncOnce();
        },
        onClose: () => {
          triggerSyncOnce();
        }
      });
    } catch (err) {
      console.error('Error memulai pembayaran Midtrans:', err);
      if (isMountedRef.current) {
        setPayLoading(false);
        setPayError(
          getErrorMessage(err, err.message || 'Gagal memulai pembayaran Midtrans.')
        );
      }
    }
  };

  if (loading) {
    return <Spinner size="lg" text="Memuat rincian pembayaran..." />;
  }

  if (errorMsg || !pemesanan) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <AlertError message={errorMsg || 'Data pemesanan tidak ditemukan.'} onRetry={fetchData} />
        <div className="text-center mt-6">
          <Link to="/histori" className="text-sm font-bold text-brand-blue-600 hover:underline">
            &larr; Lihat Histori Pemesanan Saya
          </Link>
        </div>
      </div>
    );
  }

  const statusPembayaran = pemesanan.pembayaran?.status_pembayaran || 'BELUM_BAYAR';
  const statusBooking = pemesanan.status_booking || 'MENUNGGU';
  const hasMidtransOrder = Boolean(pemesanan.pembayaran?.midtrans_order_id);
  const canPayStatus = statusPembayaran === 'BELUM_BAYAR' || statusPembayaran === 'DITOLAK';
  const isBookingWaiting = statusBooking === 'MENUNGGU';
  const isPayDisabled =
    !canPayStatus || !isBookingWaiting || payLoading || syncLoading;

  const metodeLabel =
    pemesanan.metode_pembayaran === 'MIDTRANS'
      ? 'Midtrans Snap'
      : pemesanan.metode_pembayaran || 'Midtrans Snap';

  const payButtonLabel = (() => {
    if (payLoading) return 'Menyiapkan Pembayaran...';
    if (syncLoading) return 'Menyinkronkan Status...';
    if (statusPembayaran === 'LUNAS') return 'Pembayaran Sudah Lunas';
    if (statusPembayaran === 'DITOLAK') return 'Bayar Ulang';
    return 'Bayar Sekarang';
  })();

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-12">
      <Toast
        show={toast.show}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, show: false }))}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
            Kode Booking:
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-brand-blue-700 tracking-tight font-mono">
            {pemesanan.kode}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <BookingBadge status={statusBooking} />
          <PaymentBadge status={statusPembayaran} />
        </div>
      </div>

      {/* Status Alert Banner */}
      {statusPembayaran === 'BELUM_BAYAR' && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900 flex items-start gap-3">
          <span className="text-xl" aria-hidden="true">💳</span>
          <div>
            <span className="font-bold block">Menunggu Pembayaran</span>
            <p className="text-xs text-amber-700 mt-0.5">
              Tekan tombol &ldquo;Bayar Sekarang&rdquo; untuk memilih metode pembayaran melalui Midtrans Snap (Virtual Account, QRIS, e-wallet, atau kartu). Status lunas akan diperbarui otomatis setelah dikonfirmasi server.
            </p>
          </div>
        </div>
      )}

      {statusPembayaran === 'SEDANG_DIKONFIRMASI' && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-sm text-blue-900 flex items-start gap-3">
          <span className="text-xl" aria-hidden="true">⏳</span>
          <div>
            <span className="font-bold block">Pembayaran Sedang Dikonfirmasi</span>
            <p className="text-xs text-blue-700 mt-0.5">
              Pembayaran untuk pesanan ini sedang dalam tahap verifikasi oleh admin.
            </p>
          </div>
        </div>
      )}

      {statusPembayaran === 'DITOLAK' && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-sm text-rose-900 flex items-start gap-3">
          <span className="text-xl" aria-hidden="true">❌</span>
          <div>
            <span className="font-bold block">Pembayaran Gagal atau Kedaluwarsa</span>
            <p className="text-xs text-rose-700 mt-0.5">
              Transaksi pembayaran sebelumnya ditolak, dibatalkan, atau melewati batas waktu. Silakan tekan tombol &ldquo;Bayar Ulang&rdquo; untuk membuat transaksi baru.
            </p>
          </div>
        </div>
      )}

      {statusPembayaran === 'LUNAS' && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-sm text-emerald-900 flex items-start gap-3">
          <span className="text-xl" aria-hidden="true">✅</span>
          <div>
            <span className="font-bold block">Pembayaran Lunas</span>
            <p className="text-xs text-emerald-700 mt-0.5">
              Pembayaran telah terkonfirmasi lunas oleh server. Pemesanan Anda telah resmi dikonfirmasi oleh Sahabat Wisata.
            </p>
          </div>
        </div>
      )}

      {/* Ringkasan Pesanan */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-soft space-y-5">
        <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
          Ringkasan Pesanan &amp; Tagihan
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-xs text-slate-400 block font-semibold">Paket Layanan:</span>
            <span className="font-bold text-slate-800">{pemesanan.paket?.nama || '-'}</span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block font-semibold">Jumlah Peserta:</span>
            <span className="font-bold text-slate-800">{pemesanan.jumlah_peserta} Orang</span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block font-semibold">Tanggal Kegiatan:</span>
            <span className="font-bold text-slate-800">{formatTanggal(pemesanan.tanggal_kegiatan)}</span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block font-semibold">Metode Pembayaran:</span>
            <span className="font-bold text-slate-800">{metodeLabel}</span>
          </div>
          {pemesanan.pembayaran?.midtrans_payment_type && (
            <div>
              <span className="text-xs text-slate-400 block font-semibold">Kanal Pembayaran:</span>
              <span className="font-bold text-slate-800 uppercase">
                {pemesanan.pembayaran.midtrans_payment_type.replace(/_/g, ' ')}
              </span>
            </div>
          )}
          {pemesanan.pembayaran?.verified_at && (
            <div>
              <span className="text-xs text-slate-400 block font-semibold">Waktu Terkonfirmasi:</span>
              <span className="font-bold text-slate-800">
                {formatTanggal(pemesanan.pembayaran.verified_at, true)}
              </span>
            </div>
          )}
        </div>

        {pemesanan.catatan && (
          <div className="pt-2">
            <span className="text-xs text-slate-400 block font-semibold">Catatan Khusus:</span>
            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl mt-1 border border-slate-100">
              {pemesanan.catatan}
            </p>
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
          <span className="text-sm font-bold text-slate-600">Total Tagihan Final (Server):</span>
          <span className="text-2xl font-black text-brand-blue-700">
            {formatRupiah(pemesanan.total_biaya)}
          </span>
        </div>
      </div>

      {/* Panel Aksi Pembayaran Midtrans */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-soft space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Pembayaran Online (Midtrans)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Status akhir pembayaran diverifikasi langsung oleh server kami.
            </p>
          </div>
          <PaymentBadge status={statusPembayaran} />
        </div>

        <AlertError message={payError} />

        {(syncLoading || pollingState.active) && (
          <div className="bg-brand-blue-50 border border-brand-blue-200 rounded-2xl p-4 flex items-center gap-3 text-xs text-brand-blue-800">
            <Spinner size="sm" text="" />
            <span className="font-semibold">
              {syncLoading
                ? 'Menyinkronkan status pembayaran dengan server...'
                : `Memeriksa pembaruan status pembayaran (${pollingState.attempt}/${MAX_POLL_ATTEMPTS})...`}
            </span>
          </div>
        )}

        {infoMsg && !pollingState.active && !syncLoading && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-700 leading-relaxed">
            {infoMsg}
          </div>
        )}

        {!isBookingWaiting && statusPembayaran !== 'LUNAS' && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-600">
            Pembayaran tidak dapat dilanjutkan karena status booking saat ini adalah{' '}
            <strong>{statusBooking}</strong>.
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handlePayNow}
            disabled={isPayDisabled}
            className="flex-1 py-3.5 px-6 rounded-2xl font-bold text-white bg-gradient-to-r from-brand-blue-600 to-brand-purple-600 hover:from-brand-blue-700 hover:to-brand-purple-700 shadow-md shadow-brand-blue-500/20 transition active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {payButtonLabel}
          </button>

          {hasMidtransOrder && canPayStatus && (
            <button
              type="button"
              onClick={() => syncWithBackend({ enablePolling: false })}
              disabled={syncLoading || payLoading}
              className="py-3.5 px-5 rounded-2xl text-sm font-bold text-brand-blue-700 bg-brand-blue-50 hover:bg-brand-blue-100 border border-brand-blue-200 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {syncLoading ? 'Memeriksa...' : 'Periksa Status'}
            </button>
          )}
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 border-t border-slate-100">
          <span>Butuh memantau seluruh pesanan Anda?</span>
          <Link
            to="/histori"
            className="font-bold text-brand-blue-600 hover:underline"
          >
            Buka Histori Pesanan &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
};

export default PaymentPage;
