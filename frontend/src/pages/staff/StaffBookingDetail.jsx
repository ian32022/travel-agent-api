import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axiosInstance';
import { getErrorMessage } from '../../utils/apiError';
import { formatRupiah, formatTanggal, mapStatusPembayaran } from '../../utils/formatters';
import { PaymentBadge, BookingBadge } from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';
import AlertError from '../../components/common/AlertError';
import Modal from '../../components/common/Modal';
import Toast from '../../components/common/Toast';
import StaffIcon from '../../components/staff/StaffIcon';
import useToast from '../../hooks/useToast';

const STATUS_TRANSITIONS = {
  MENUNGGU: ['DIKONFIRMASI', 'DIBATALKAN'],
  DIKONFIRMASI: ['SELESAI', 'DIBATALKAN'],
  SELESAI: [],
  DIBATALKAN: [],
};

const STATUS_LABELS = {
  MENUNGGU: 'Menunggu',
  DIKONFIRMASI: 'Dikonfirmasi',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
};

const InfoItem = ({ label, children, className = '' }) => (
  <div className={className}>
    <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
      {label}
    </span>
    <span className="block mt-1 text-sm font-bold text-slate-800 break-words">{children}</span>
  </div>
);

const StaffBookingDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const basePath = isAdmin ? '/admin/booking' : '/pemilik/booking';
  const { toast, showToast, hideToast } = useToast();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedStatus, setSelectedStatus] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);
  const [verifyModal, setVerifyModal] = useState({ open: false, status: '' });
  const [verifyLoading, setVerifyLoading] = useState(false);

  const [buktiOpen, setBuktiOpen] = useState(false);
  const [buktiLoading, setBuktiLoading] = useState(false);
  const [buktiError, setBuktiError] = useState('');
  const [buktiData, setBuktiData] = useState(null);
  const buktiUrlRef = useRef(null);

  const fetchDetail = async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    setErrorMsg('');

    try {
      const res = await api.get(`/admin/booking/${id}`);
      if (res.data?.sukses) {
        setBooking(res.data.data);
        setSelectedStatus('');
      } else {
        const message = res.data?.pesan || 'Detail booking tidak ditemukan.';
        if (silent) {
          showToast(message, 'error');
        } else {
          setErrorMsg(message);
        }
      }
    } catch (err) {
      console.error('Error memuat detail booking:', err);
      const message = getErrorMessage(err, 'Gagal memuat detail booking.');
      if (silent) {
        showToast(message, 'error');
      } else {
        setErrorMsg(message);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (buktiUrlRef.current) {
      URL.revokeObjectURL(buktiUrlRef.current);
      buktiUrlRef.current = null;
    }
    setBuktiData(null);
    setBuktiOpen(false);
    setBuktiError('');
    setVerifyModal({ open: false, status: '' });
    setSelectedStatus('');
    fetchDetail();
  }, [id]);

  useEffect(
    () => () => {
      if (buktiUrlRef.current) {
        URL.revokeObjectURL(buktiUrlRef.current);
      }
    },
    []
  );

  const handleUpdateStatus = async (event) => {
    event.preventDefault();
    if (!selectedStatus) {
      return;
    }

    setStatusLoading(true);
    try {
      const res = await api.post(`/admin/booking/${id}/status`, {
        status_booking: selectedStatus,
      });

      if (res.data?.sukses) {
        showToast(res.data.pesan || 'Status booking berhasil diperbarui.');
        await fetchDetail(true);
      } else {
        showToast(res.data?.pesan || 'Gagal memperbarui status booking.', 'error');
      }
    } catch (err) {
      console.error('Error memperbarui status booking:', err);
      showToast(getErrorMessage(err, 'Gagal memperbarui status booking.'), 'error');
    } finally {
      setStatusLoading(false);
    }
  };

  const handleVerifyPayment = async () => {
    const payment = booking?.pembayaran;
    if (!payment?.id || !verifyModal.status) {
      return;
    }

    setVerifyLoading(true);
    try {
      const res = await api.post(`/admin/pembayaran/${payment.id}/verifikasi`, {
        status: verifyModal.status,
      });

      if (res.data?.sukses) {
        showToast(res.data.pesan || 'Pembayaran berhasil diverifikasi.');
        setVerifyModal({ open: false, status: '' });
        await fetchDetail(true);
      } else {
        showToast(res.data?.pesan || 'Gagal memverifikasi pembayaran.', 'error');
      }
    } catch (err) {
      console.error('Error verifikasi pembayaran:', err);
      showToast(getErrorMessage(err, 'Gagal memverifikasi pembayaran.'), 'error');
    } finally {
      setVerifyLoading(false);
    }
  };

  const openBukti = async () => {
    if (!booking) {
      return;
    }

    setBuktiOpen(true);
    setBuktiError('');

    if (buktiData) {
      return;
    }

    setBuktiLoading(true);
    try {
      const res = await api.get(`/pembayaran/${booking.id}/bukti`, {
        responseType: 'blob',
      });

      const isPdf =
        res.data.type === 'application/pdf' ||
        booking.pembayaran?.bukti_path?.toLowerCase().endsWith('.pdf');

      if (buktiUrlRef.current) {
        URL.revokeObjectURL(buktiUrlRef.current);
      }

      const url = URL.createObjectURL(res.data);
      buktiUrlRef.current = url;
      setBuktiData({ url, isPdf });
    } catch (err) {
      console.error('Gagal mengambil bukti pembayaran:', err);
      setBuktiError('Gagal memuat file bukti pembayaran. Pastikan file masih tersedia di server.');
    } finally {
      setBuktiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto bg-white rounded-3xl border border-slate-200/80 shadow-soft">
        <Spinner size="lg" text="Memuat detail booking..." />
      </div>
    );
  }

  if (errorMsg || !booking) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <AlertError
          message={errorMsg || 'Detail booking tidak ditemukan.'}
          onRetry={() => fetchDetail()}
        />
        <Link
          to={basePath}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue-600 hover:underline"
        >
          <StaffIcon name="arrowLeft" className="w-3.5 h-3.5" />
          Kembali ke daftar booking
        </Link>
      </div>
    );
  }

  const payment = booking.pembayaran || null;
  const paymentStatus = payment?.status_pembayaran || 'BELUM_BAYAR';
  const allowedStatuses = STATUS_TRANSITIONS[booking.status_booking] || [];
  const isTerminal = allowedStatuses.length === 0;
  const canVerifyPayment = isAdmin && paymentStatus === 'SEDANG_DIKONFIRMASI';
  const selectedStatusDisabled =
    selectedStatus === 'SELESAI' && paymentStatus !== 'LUNAS';

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <Link
            to={basePath}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue-600 hover:underline"
          >
            <StaffIcon name="arrowLeft" className="w-3.5 h-3.5" />
            Kembali ke daftar booking
          </Link>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-3">
            Detail Booking
          </p>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-mono break-all">
            {booking.kode}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <BookingBadge status={booking.status_booking} />
          <PaymentBadge status={paymentStatus} />
          {!isAdmin && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-brand-purple-50 text-brand-purple-700 border border-brand-purple-100">
              <StaffIcon name="document" className="w-3.5 h-3.5" />
              Baca saja
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">
          <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-soft">
            <h3 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3">
              Informasi Pelanggan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5">
              <InfoItem label="Nama Lengkap">{booking.user?.nama_lengkap || '-'}</InfoItem>
              <InfoItem label="Email">{booking.user?.email || '-'}</InfoItem>
              <InfoItem label="Nomor Telepon">{booking.user?.no_telepon || '-'}</InfoItem>
              <InfoItem label="Dibuat Pada">{formatTanggal(booking.createdAt, true)}</InfoItem>
            </div>

            <h3 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3 mt-7">
              Detail Pemesanan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5">
              <InfoItem label="Paket">
                {booking.paket?.nama || '-'}
                {booking.paket?.kategori?.nama && (
                  <span className="block text-xs font-semibold text-brand-purple-600 mt-0.5">
                    {booking.paket.kategori.nama}
                  </span>
                )}
              </InfoItem>
              <InfoItem label="Tanggal Kegiatan">
                {formatTanggal(booking.tanggal_kegiatan)}
              </InfoItem>
              <InfoItem label="Jumlah Peserta">{booking.jumlah_peserta} orang</InfoItem>
              <InfoItem label="Metode Pembayaran">{booking.metode_pembayaran || '-'}</InfoItem>
              <InfoItem label="Total Biaya" className="sm:col-span-2">
                <span className="text-xl font-black text-brand-blue-700">
                  {formatRupiah(booking.total_biaya)}
                </span>
              </InfoItem>
            </div>

            {booking.catatan && (
              <div className="mt-6">
                <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Catatan Pelanggan
                </span>
                <p className="mt-1.5 text-sm text-slate-600 bg-slate-50 border border-slate-100 rounded-2xl p-4 leading-relaxed">
                  {booking.catatan}
                </p>
              </div>
            )}
          </section>

          <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">Pembayaran</h3>
              <PaymentBadge status={paymentStatus} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5">
              <InfoItem label="Diunggah Pada">
                {payment?.uploaded_at ? formatTanggal(payment.uploaded_at, true) : '-'}
              </InfoItem>
              <InfoItem label="Diverifikasi Pada">
                {payment?.verified_at ? formatTanggal(payment.verified_at, true) : '-'}
              </InfoItem>
              <InfoItem label="Diverifikasi Oleh">
                {payment?.nama_verifikator ||
                  (payment?.diverifikasi_oleh ? `Admin #${payment.diverifikasi_oleh}` : '-')}
              </InfoItem>
              <InfoItem label="File Bukti">
                {payment?.bukti_path ? (
                  <button
                    type="button"
                    onClick={openBukti}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-brand-blue-700 bg-brand-blue-50 hover:bg-brand-blue-100 transition"
                  >
                    <StaffIcon name="document" className="w-4 h-4" />
                    Lihat Bukti
                  </button>
                ) : (
                  'Belum diunggah'
                )}
              </InfoItem>
            </div>

            {canVerifyPayment && (
              <div className="mt-6 pt-5 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 mb-3">
                  Pembayaran sedang menunggu verifikasi admin.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => setVerifyModal({ open: true, status: 'LUNAS' })}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition"
                  >
                    <StaffIcon name="check" className="w-4 h-4" />
                    Verifikasi LUNAS
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerifyModal({ open: true, status: 'DITOLAK' })}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-100 transition"
                  >
                    <StaffIcon name="close" className="w-4 h-4" />
                    Tolak Pembayaran
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-5">
          {isAdmin ? (
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-soft">
              <h3 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3">
                Kelola Status Booking
              </h3>

              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-500">Status saat ini</span>
                <BookingBadge status={booking.status_booking} />
              </div>

              {isTerminal ? (
                <div className="mt-5 bg-slate-50 border border-slate-100 rounded-2xl p-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Booking dengan status{' '}
                    <strong>{STATUS_LABELS[booking.status_booking] || booking.status_booking}</strong>{' '}
                    sudah final dan tidak dapat diubah lagi.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleUpdateStatus} className="mt-5 space-y-3">
                  <label
                    htmlFor="status-booking"
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider"
                  >
                    Ubah status ke
                  </label>
                  <select
                    id="status-booking"
                    value={selectedStatus}
                    onChange={(event) => setSelectedStatus(event.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 transition"
                  >
                    <option value="">Pilih status baru...</option>
                    {allowedStatuses.map((status) => {
                      const disabled = status === 'SELESAI' && paymentStatus !== 'LUNAS';
                      return (
                        <option key={status} value={status} disabled={disabled}>
                          {STATUS_LABELS[status] || status}
                          {disabled ? ' (pembayaran belum LUNAS)' : ''}
                        </option>
                      );
                    })}
                  </select>

                  {allowedStatuses.includes('SELESAI') && paymentStatus !== 'LUNAS' && (
                    <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-xl p-3 leading-relaxed">
                      Status SELESAI hanya dapat dipilih setelah pembayaran berstatus LUNAS.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={!selectedStatus || selectedStatusDisabled || statusLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-blue-600 hover:bg-brand-blue-700 disabled:opacity-40 shadow-sm transition"
                  >
                    {statusLoading ? 'Menyimpan...' : 'Simpan Perubahan Status'}
                  </button>
                </form>
              )}
            </section>
          ) : (
            <section className="bg-brand-purple-50 rounded-3xl border border-brand-purple-100 p-6">
              <div className="w-11 h-11 rounded-2xl bg-white text-brand-purple-700 flex items-center justify-center shadow-sm">
                <StaffIcon name="document" className="w-5 h-5" />
              </div>
              <h3 className="text-base font-extrabold text-brand-purple-900 mt-4">Mode Baca Saja</h3>
              <p className="text-sm text-brand-purple-800/80 mt-2 leading-relaxed">
                Sebagai pemilik, Anda dapat melihat seluruh detail booking dan pembayaran. Perubahan
                status booking dan verifikasi pembayaran hanya dapat dilakukan oleh admin.
              </p>
            </section>
          )}

          <section className="bg-slate-900 rounded-3xl p-6 text-white shadow-soft">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Ringkasan
            </span>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400">Kode</span>
                <span className="font-mono font-bold text-right break-all">{booking.kode}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400">Peserta</span>
                <span className="font-bold">{booking.jumlah_peserta} orang</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400">Total</span>
                <span className="font-bold text-emerald-300">{formatRupiah(booking.total_biaya)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400">Pembayaran</span>
                <span className="font-bold">{mapStatusPembayaran(paymentStatus).label}</span>
              </div>
            </div>
          </section>
        </div>
      </div>

      <Modal
        isOpen={verifyModal.open}
        onClose={() => setVerifyModal({ open: false, status: '' })}
        title="Konfirmasi Verifikasi Pembayaran"
      >
        <p className="text-sm text-slate-600 leading-relaxed">
          Yakin ingin menandai pembayaran booking <strong>{booking.kode}</strong> sebagai{' '}
          <strong>{verifyModal.status === 'LUNAS' ? 'LUNAS' : 'DITOLAK'}</strong>?
        </p>
        {verifyModal.status === 'LUNAS' && booking.status_booking === 'MENUNGGU' && (
          <p className="mt-3 text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl p-3 leading-relaxed">
            Status booking yang masih MENUNGGU akan otomatis berubah menjadi DIKONFIRMASI.
          </p>
        )}
        <div className="mt-6 flex flex-col sm:flex-row justify-end gap-2">
          <button
            type="button"
            onClick={() => setVerifyModal({ open: false, status: '' })}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleVerifyPayment}
            disabled={verifyLoading}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm transition disabled:opacity-50 ${
              verifyModal.status === 'LUNAS'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {verifyLoading
              ? 'Memproses...'
              : verifyModal.status === 'LUNAS'
                ? 'Ya, Verifikasi LUNAS'
                : 'Ya, Tolak Pembayaran'}
          </button>
        </div>
      </Modal>

      <Modal
        isOpen={buktiOpen}
        onClose={() => setBuktiOpen(false)}
        title="Bukti Pembayaran"
        maxWidth="max-w-2xl"
      >
        {buktiLoading ? (
          <Spinner size="md" text="Mengambil file bukti..." />
        ) : buktiError ? (
          <AlertError message={buktiError} onRetry={openBukti} />
        ) : buktiData ? (
          buktiData.isPdf ? (
            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50">
              <iframe
                src={buktiData.url}
                title={`Pratinjau bukti pembayaran ${booking.kode}`}
                className="w-full h-[65vh] bg-white"
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 bg-white">
                <p className="text-xs font-semibold text-slate-500">
                  Dokumen bukti pembayaran (PDF)
                </p>
                <a
                  href={buktiData.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={`Bukti_${booking.kode}.pdf`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-blue-600 hover:bg-brand-blue-700 transition"
                >
                  <StaffIcon name="document" className="w-4 h-4" />
                  Buka / Unduh PDF
                </a>
              </div>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-2xl overflow-hidden p-2 bg-slate-50 text-center">
              <img
                src={buktiData.url}
                alt={`Bukti pembayaran ${booking.kode}`}
                className="max-h-[70vh] mx-auto rounded-xl object-contain"
              />
              <a
                href={buktiData.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-2 text-xs font-bold text-brand-blue-600 hover:underline"
              >
                Buka gambar ukuran penuh
              </a>
            </div>
          )
        ) : null}
      </Modal>

      <Toast
        show={toast.show}
        message={toast.message}
        type={toast.type}
        onClose={hideToast}
      />
    </div>
  );
};

export default StaffBookingDetail;
