import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../api/axiosInstance';
import { formatRupiah } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/common/Spinner';
import AlertError from '../components/common/AlertError';

const PackageDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, isPelanggan, openAuthModal } = useAuth();

  const [paket, setPaket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/paket/${id}`);
      if (res.data?.sukses) {
        setPaket(res.data.data);
      }
    } catch (err) {
      console.error('Error memuat detail paket:', err);
      setError(err.response?.data?.pesan || 'Paket tidak ditemukan atau server tidak merespons.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [id]);

  const handlePesan = () => {
    if (!paket || !paket.tersedia || paket.harga === null || paket.harga === undefined) return;

    if (isAuthenticated && isPelanggan) {
      navigate(`/pesan/${paket.id}`);
    } else {
      openAuthModal(paket);
    }
  };

  if (loading) {
    return <Spinner size="lg" text="Memuat detail paket..." />;
  }

  if (error || !paket) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <AlertError message={error || 'Paket tidak ditemukan.'} onRetry={fetchDetail} />
        <div className="text-center mt-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-brand-blue-700 bg-brand-blue-50 hover:bg-brand-blue-100 transition"
          >
            &larr; Kembali ke Daftar Paket
          </Link>
        </div>
      </div>
    );
  }

  const isTanpaHarga = paket.harga === null || paket.harga === undefined;
  const isTidakTersedia = !paket.tersedia;
  const canBook = !isTanpaHarga && !isTidakTersedia;

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        <Link to="/" className="hover:text-brand-blue-600 transition">
          Beranda
        </Link>
        <span>/</span>
        <span className="text-slate-700">{paket.kategori?.nama || 'Paket'}</span>
        <span>/</span>
        <span className="text-brand-blue-600 truncate">{paket.nama}</span>
      </nav>

      {/* Main Detail Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft overflow-hidden">
        {/* Banner Top Accent */}
        <div className="h-4 bg-gradient-to-r from-brand-blue-600 via-brand-purple-600 to-brand-accent-500" />

        <div className="p-6 sm:p-10 space-y-8">
          {/* Header Info */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-brand-purple-50 text-brand-purple-700 border border-brand-purple-200">
                {paket.kategori?.nama || 'Kategori Layanan'}
              </span>

              {isTidakTersedia ? (
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                  Status: Tidak Tersedia
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Status: Tersedia untuk Dipesan
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {paket.nama}
            </h1>
          </div>

          {/* Pricing Box */}
          <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                Investasi / Biaya Paket
              </span>
              {isTanpaHarga ? (
                <div className="mt-1">
                  <span className="text-xl font-bold text-slate-700">Hubungi Kami</span>
                  <p className="text-xs text-slate-500 mt-0.5">Biaya paket disesuaikan dengan permintaan khusus</p>
                </div>
              ) : (
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl sm:text-4xl font-black text-brand-blue-700">
                    {formatRupiah(paket.harga)}
                  </span>
                  <span className="text-sm font-semibold text-slate-500">
                    / {paket.satuan || 'orang'}
                  </span>
                </div>
              )}
            </div>

            <div>
              {canBook ? (
                <button
                  type="button"
                  onClick={handlePesan}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-2xl font-bold text-white bg-gradient-to-r from-brand-blue-600 to-brand-purple-600 hover:from-brand-blue-700 hover:to-brand-purple-700 shadow-lg shadow-brand-blue-500/25 transition transform active:scale-95"
                >
                  Pesan Sekarang &rarr;
                </button>
              ) : (
                <a
                  href={`https://wa.me/628112600737?text=Halo%20Sahabat%20Wisata,%20saya%20ingin%20konsultasi%20paket%20${encodeURIComponent(paket.nama)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3.5 rounded-2xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md transition"
                >
                  <span>💬 Konsultasi via WhatsApp</span>
                </a>
              )}
            </div>
          </div>

          {/* Deskripsi Lengkap */}
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-2">
              Deskripsi Paket
            </h2>
            <p className="text-slate-600 leading-relaxed text-sm sm:text-base whitespace-pre-line">
              {paket.deskripsi}
            </p>
          </div>

          {/* Fasilitas */}
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-2">
              Fasilitas & Keunggulan
            </h2>
            <div className="bg-brand-blue-50/50 border border-brand-blue-100 rounded-2xl p-5">
              <p className="text-slate-700 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                {paket.fasilitas || 'Belum ada rincian fasilitas khusus.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PackageDetail;
