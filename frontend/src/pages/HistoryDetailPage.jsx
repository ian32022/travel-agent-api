import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axiosInstance';
import { formatRupiah, formatTanggal } from '../utils/formatters';
import { PaymentBadge, BookingBadge } from '../components/common/Badge';
import Spinner from '../components/common/Spinner';
import AlertError from '../components/common/AlertError';

const HistoryDetailPage = () => {
  const { id } = useParams();

  const [pemesanan, setPemesanan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Bukti blob state
  const [buktiData, setBuktiData] = useState(null); // { url, isPdf }
  const [loadingBukti, setLoadingBukti] = useState(false);

  const fetchDetail = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.get(`/pemesanan/${id}`);
      if (res.data?.sukses) {
        const data = res.data.data;
        setPemesanan(data);

        // Jika sudah ada bukti_path, muat filenya via request ber-token
        if (data.pembayaran?.bukti_path) {
          fetchBuktiBlob(data.id, data.pembayaran.bukti_path);
        }
      }
    } catch (err) {
      console.error('Error memuat detail pemesanan:', err);
      setErrorMsg(err.response?.data?.pesan || 'Pemesanan tidak ditemukan.');
    } finally {
      setLoading(false);
    }
  };

  const fetchBuktiBlob = async (orderId, path) => {
    setLoadingBukti(true);
    try {
      const res = await api.get(`/pembayaran/${orderId}/bukti`, {
        responseType: 'blob'
      });
      const isPdf = res.data.type === 'application/pdf' || (path && path.toLowerCase().endsWith('.pdf'));
      const blobUrl = URL.createObjectURL(res.data);
      setBuktiData({ url: blobUrl, isPdf });
    } catch (err) {
      console.error('Gagal mengambil file bukti blob:', err);
      setBuktiData(null);
    } finally {
      setLoadingBukti(false);
    }
  };

  useEffect(() => {
    fetchDetail();
    return () => {
      if (buktiData?.url) {
        URL.revokeObjectURL(buktiData.url);
      }
    };
  }, [id]);

  if (loading) {
    return <Spinner size="lg" text="Memuat rincian pesanan..." />;
  }

  if (errorMsg || !pemesanan) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <AlertError message={errorMsg || 'Pemesanan tidak ditemukan.'} onRetry={fetchDetail} />
        <div className="text-center mt-6">
          <Link to="/histori" className="text-sm font-bold text-brand-blue-600 hover:underline">
            &larr; Kembali ke Histori Pesanan
          </Link>
        </div>
      </div>
    );
  }

  const statusBayar = pemesanan.pembayaran?.status_pembayaran || 'BELUM_BAYAR';
  const statusBooking = pemesanan.status_booking || 'MENUNGGU';
  const canReupload = statusBayar === 'BELUM_BAYAR' || statusBayar === 'DITOLAK';

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-12">
      <div className="space-y-2">
        <Link to="/histori" className="text-xs font-semibold text-brand-blue-600 hover:underline">
          &larr; Kembali ke Daftar Histori
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
              Detail Booking:
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-mono">
              {pemesanan.kode}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <BookingBadge status={statusBooking} />
            <PaymentBadge status={statusBayar} />
          </div>
        </div>
      </div>

      {/* Rincian Pemesanan */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-soft space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            Informasi Pemesanan & Rombongan
          </h2>
          {canReupload && (
            <Link
              to={`/pembayaran/${pemesanan.id}`}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 shadow-sm hover:from-amber-600 hover:to-orange-600 transition"
            >
              Lanjutkan Pembayaran
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
          <div>
            <span className="text-xs text-slate-400 block font-semibold">Nama Paket:</span>
            <span className="font-bold text-slate-800 text-base">{pemesanan.paket?.nama || '-'}</span>
            <span className="text-xs text-brand-purple-600 block mt-0.5">
              {pemesanan.paket?.kategori?.nama}
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 block font-semibold">Waktu Pemesanan Dibuat:</span>
            <span className="font-bold text-slate-800">{formatTanggal(pemesanan.createdAt, true)}</span>
          </div>

          <div>
            <span className="text-xs text-slate-400 block font-semibold">Tanggal Rencana Kegiatan:</span>
            <span className="font-bold text-slate-800">{formatTanggal(pemesanan.tanggal_kegiatan)}</span>
          </div>

          <div>
            <span className="text-xs text-slate-400 block font-semibold">Jumlah Peserta:</span>
            <span className="font-bold text-slate-800">{pemesanan.jumlah_peserta} Orang</span>
          </div>

          <div>
            <span className="text-xs text-slate-400 block font-semibold">Metode Pembayaran:</span>
            <span className="font-bold text-slate-800">{pemesanan.metode_pembayaran}</span>
          </div>

          <div>
            <span className="text-xs text-slate-400 block font-semibold">Total Biaya:</span>
            <span className="font-black text-brand-blue-700 text-lg">
              {formatRupiah(pemesanan.total_biaya)}
            </span>
          </div>
        </div>

        {pemesanan.catatan && (
          <div className="pt-2">
            <span className="text-xs text-slate-400 block font-semibold">Catatan Pelanggan:</span>
            <p className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-2xl border border-slate-100 mt-1">
              {pemesanan.catatan}
            </p>
          </div>
        )}
      </div>

      {/* Rincian Bukti Pembayaran (hanya tampil jika ada file bukti terunggah) */}
      {pemesanan.pembayaran?.bukti_path && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-soft space-y-4">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            Bukti Pembayaran Terunggah
          </h2>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2">
              <span>
                Diunggah pada: <strong>{formatTanggal(pemesanan.pembayaran.uploaded_at, true)}</strong>
              </span>
              {pemesanan.pembayaran.verified_at && (
                <span>
                  Diverifikasi: <strong>{formatTanggal(pemesanan.pembayaran.verified_at, true)}</strong>
                </span>
              )}
            </div>

            {loadingBukti ? (
              <Spinner size="sm" text="Mengambil pratinjau bukti..." />
            ) : buktiData ? (
              buktiData.isPdf ? (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center space-y-3">
                  <span className="text-4xl block">📄</span>
                  <span className="text-sm font-bold text-slate-800 block">Dokumen Bukti (PDF)</span>
                  <a
                    href={buktiData.url}
                    download={`Bukti_${pemesanan.kode}.pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-brand-blue-600 text-white rounded-xl text-xs font-bold hover:bg-brand-blue-700 transition"
                  >
                    <span>Unduh / Buka Dokumen PDF</span>
                  </a>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl overflow-hidden p-2 bg-slate-50 text-center">
                  <img
                    src={buktiData.url}
                    alt="Bukti Transfer"
                    className="max-h-96 mx-auto rounded-xl object-contain shadow-sm"
                  />
                  <div className="pt-2">
                    <a
                      href={buktiData.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-brand-blue-600 hover:underline"
                    >
                      Buka Gambar Ukuran Penuh &rarr;
                    </a>
                  </div>
                </div>
              )
            ) : (
              <p className="text-xs text-rose-500">Gagal memuat pratinjau file bukti.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default HistoryDetailPage;
