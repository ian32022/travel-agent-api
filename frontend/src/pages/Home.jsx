import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axiosInstance';
import { formatRupiah } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import AlertError from '../components/common/AlertError';

const Home = () => {
  const { isAuthenticated, isPelanggan, openAuthModal } = useAuth();
  const navigate = useNavigate();

  const [pakets, setPakets] = useState([]);
  const [kategoris, setKategoris] = useState([]);
  const [selectedKategoriId, setSelectedKategoriId] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const [paketRes, kategoriRes] = await Promise.all([
        api.get('/paket'),
        api.get('/kategori')
      ]);

      if (paketRes.data?.sukses) {
        setPakets(paketRes.data.data || []);
      }
      if (kategoriRes.data?.sukses) {
        setKategoris(kategoriRes.data.data || []);
      }
    } catch (err) {
      console.error('Error memuat data beranda:', err);
      setError('Tidak dapat terhubung ke server. Pastikan backend aktif.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handlePesanClick = (paket) => {
    if (!paket.tersedia || paket.harga === null || paket.harga === undefined) {
      return;
    }
    if (isAuthenticated && isPelanggan) {
      navigate(`/pesan/${paket.id}`);
    } else {
      openAuthModal(paket);
    }
  };

  // Filter sisi klien
  const filteredPakets = pakets.filter((p) => {
    const matchesKategori =
      selectedKategoriId === 'all' ||
      String(p.kategori_id) === String(selectedKategoriId);

    const matchesSearch =
      !searchQuery.trim() ||
      p.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.deskripsi && p.deskripsi.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesKategori && matchesSearch;
  });

  return (
    <div className="space-y-12 pb-12">
      {/* Hero Section Ceria & Profesional */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-blue-700 via-brand-purple-700 to-indigo-800 text-white p-8 sm:p-12 lg:p-16 shadow-xl">
        <div className="absolute -right-10 -bottom-10 w-80 h-80 bg-brand-accent-400/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-10 -top-10 w-80 h-80 bg-brand-blue-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-brand-accent-400 text-xs font-bold tracking-wide uppercase">
            <span>✨ Travel Agent Resmi Purwokerto</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
            Semua kebutuhan perjalanan Anda ada di sini
          </h1>

          <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
            Sahabat Wisata Purwokerto menghadirkan paket pelatihan (Education Channel), wisata keluarga, MICE, study tour, tiket, dan transportasi terbaik.
          </p>

          <div className="pt-2 flex flex-wrap gap-3 text-xs sm:text-sm">
            <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl font-medium">
              ✓ Pelatihan Barista & Minuman
            </span>
            <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl font-medium">
              ✓ Outbound & Gathering
            </span>
            <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl font-medium">
              ✓ Pemesanan Mudah & Cepat
            </span>
          </div>
        </div>
      </section>

      {/* Kontrol Pencarian & Filter Kategori */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Pilihan Paket Layanan & Wisata
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Temukan paket yang sesuai dengan minat dan kebutuhan perjalanan Anda
            </p>
          </div>

          {/* Kolom Cari */}
          <div className="relative w-full md:w-72">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama paket..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 transition shadow-sm"
            />
            <svg
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Filter Chip Kategori */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedKategoriId('all')}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              selectedKategoriId === 'all'
                ? 'bg-brand-blue-600 text-white shadow-md shadow-brand-blue-500/20'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
            }`}
          >
            Semua Kategori ({pakets.length})
          </button>

          {kategoris.map((kat) => {
            const count = pakets.filter((p) => String(p.kategori_id) === String(kat.id)).length;
            return (
              <button
                key={kat.id}
                type="button"
                onClick={() => setSelectedKategoriId(kat.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                  String(selectedKategoriId) === String(kat.id)
                    ? 'bg-brand-blue-600 text-white shadow-md shadow-brand-blue-500/20'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                }`}
              >
                {kat.nama} {count > 0 && `(${count})`}
              </button>
            );
          })}
        </div>
      </section>

      {/* Konten Paket: Memuat / Error / Kosong / Daftar */}
      <section>
        {loading ? (
          <Spinner size="lg" text="Memuat daftar paket layanan..." />
        ) : error ? (
          <AlertError message={error} onRetry={fetchData} />
        ) : filteredPakets.length === 0 ? (
          <EmptyState
            title="Paket layanan belum tersedia"
            description={
              searchQuery || selectedKategoriId !== 'all'
                ? 'Tidak ditemukan paket yang sesuai dengan kata kunci atau kategori terpilih.'
                : 'Saat ini belum ada paket yang aktif. Silakan hubungi kami untuk informasi lebih lanjut.'
            }
            actionText={searchQuery || selectedKategoriId !== 'all' ? 'Reset Filter' : 'Hubungi WhatsApp'}
            onAction={
              searchQuery || selectedKategoriId !== 'all'
                ? () => {
                    setSearchQuery('');
                    setSelectedKategoriId('all');
                  }
                : () => window.open('https://wa.me/628112600737', '_blank')
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPakets.map((paket) => {
              const isTanpaHarga = paket.harga === null || paket.harga === undefined;
              const isTidakTersedia = !paket.tersedia;
              const canBook = !isTanpaHarga && !isTidakTersedia;

              return (
                <div
                  key={paket.id}
                  className="bg-white rounded-3xl border border-slate-200/70 p-6 flex flex-col justify-between shadow-soft hover:shadow-soft-hover transition-all duration-200 group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-brand-purple-50 text-brand-purple-700 border border-brand-purple-200/60">
                        {paket.kategori?.nama || 'Wisata & Pelatihan'}
                      </span>

                      {isTidakTersedia ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          Tidak tersedia
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Tersedia
                        </span>
                      )}
                    </div>

                    <Link to={`/paket/${paket.id}`}>
                      <h3 className="text-xl font-bold text-slate-900 group-hover:text-brand-blue-600 transition mt-1 line-clamp-1">
                        {paket.nama}
                      </h3>
                    </Link>

                    <p className="text-sm text-slate-500 line-clamp-2 leading-relaxed">
                      {paket.deskripsi}
                    </p>
                  </div>

                  <div className="pt-6 border-t border-slate-100 mt-6 space-y-4">
                    <div>
                      <span className="text-xs text-slate-400 font-semibold block uppercase">
                        Harga Layanan:
                      </span>
                      {isTanpaHarga ? (
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-base font-bold text-slate-700">Hubungi kami</span>
                          <a
                            href={`https://wa.me/628112600737?text=Halo%20Sahabat%20Wisata,%20saya%20tertarik%20dengan%20paket%20${encodeURIComponent(paket.nama)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-emerald-600 hover:text-emerald-700 underline flex items-center gap-1"
                          >
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      ) : (
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <span className="text-2xl font-black text-brand-blue-700">
                            {formatRupiah(paket.harga)}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">
                            / {paket.satuan || 'orang'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Link
                        to={`/paket/${paket.id}`}
                        className="flex-1 text-center py-2.5 px-3 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                      >
                        Lihat Detail
                      </Link>

                      {canBook ? (
                        <button
                          type="button"
                          onClick={() => handlePesanClick(paket)}
                          className="flex-1 text-center py-2.5 px-3 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-brand-blue-600 to-brand-purple-600 hover:from-brand-blue-700 hover:to-brand-purple-700 shadow-md shadow-brand-blue-500/20 transition active:scale-95"
                        >
                          Pesan Sekarang
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="flex-1 text-center py-2.5 px-3 rounded-xl text-xs font-bold text-slate-400 bg-slate-100 cursor-not-allowed"
                        >
                          {isTidakTersedia ? 'Tidak Tersedia' : 'Hubungi Kami'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default Home;
