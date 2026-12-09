import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../api/axiosInstance';
import { formatRupiah } from '../utils/formatters';
import Spinner from '../components/common/Spinner';
import AlertError from '../components/common/AlertError';

const BookingForm = () => {
  const { paketId } = useParams();
  const navigate = useNavigate();

  const [paket, setPaket] = useState(null);
  const [metodeList, setMetodeList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form Fields
  const [jumlahPeserta, setJumlahPeserta] = useState(1);
  const [tanggalKegiatan, setTanggalKegiatan] = useState('');
  const [catatan, setCatatan] = useState('');
  const [metodePembayaran, setMetodePembayaran] = useState('');

  // Tanggal minimal adalah hari ini (format YYYY-MM-DD)
  const todayStr = new Date().toLocaleDateString('en-CA');

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [paketRes, metodeRes] = await Promise.all([
        api.get(`/paket/${paketId}`),
        api.get('/metode-pembayaran')
      ]);

      if (paketRes.data?.sukses) {
        setPaket(paketRes.data.data);
      }
      if (metodeRes.data?.sukses) {
        const methods = metodeRes.data.data || [];
        setMetodeList(methods);
        if (methods.length > 0) {
          setMetodePembayaran(methods[0].kode);
        }
      }
    } catch (err) {
      console.error('Error memuat data form pemesanan:', err);
      setErrorMsg(err.response?.data?.pesan || 'Gagal memuat informasi paket atau metode pembayaran.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [paketId]);

  // Estimasi total biaya (live calculation)
  const estimasiTotal = paket?.harga
    ? Number(paket.harga) * Math.max(1, parseInt(jumlahPeserta, 10) || 0)
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!paket?.tersedia) {
      setErrorMsg('Paket ini sedang tidak tersedia untuk dipesan.');
      return;
    }

    if (paket?.harga === null || paket?.harga === undefined) {
      setErrorMsg('Harga paket belum tersedia, silakan hubungi kami.');
      return;
    }

    const jml = parseInt(jumlahPeserta, 10);
    if (isNaN(jml) || jml < 1) {
      setErrorMsg('Jumlah peserta minimal adalah 1 orang.');
      return;
    }

    if (!tanggalKegiatan) {
      setErrorMsg('Tanggal kegiatan wajib dipilih.');
      return;
    }

    if (tanggalKegiatan < todayStr) {
      setErrorMsg('Tanggal kegiatan tidak boleh di masa lalu.');
      return;
    }

    if (!metodePembayaran) {
      setErrorMsg('Pilih salah satu metode pembayaran yang tersedia.');
      return;
    }

    setSubmitLoading(true);
    try {
      const payload = {
        paket_id: paket.id,
        jumlah_peserta: jml,
        tanggal_kegiatan: tanggalKegiatan,
        catatan: catatan.trim() || undefined,
        metode_pembayaran: metodePembayaran
      };

      const res = await api.post('/pemesanan', payload);
      if (res.data?.sukses) {
        const createdPemesanan = res.data.data;
        // Berhasil, arahkan langsung ke halaman pembayaran
        navigate(`/pembayaran/${createdPemesanan.id}`);
      }
    } catch (err) {
      console.error('Error membuat pemesanan:', err);
      const msg = err.response?.data?.pesan || 'Gagal membuat pemesanan. Silakan periksa kembali formulir Anda.';
      setErrorMsg(msg);
    } finally {
      setSubmitLoading(false);
    }
  };

  if (loading) {
    return <Spinner size="lg" text="Menyiapkan formulir pemesanan..." />;
  }

  if (!paket) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <AlertError message={errorMsg || 'Paket tidak ditemukan.'} onRetry={fetchData} />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-12">
      <div className="space-y-2">
        <Link to={`/paket/${paket.id}`} className="text-xs font-semibold text-brand-blue-600 hover:underline">
          &larr; Kembali ke Detail Paket
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Formulir Pemesanan Paket
        </h1>
        <p className="text-sm text-slate-500">
          Lengkapi rincian rombongan dan tentukan metode pembayaran pilihan Anda
        </p>
      </div>

      <AlertError message={errorMsg} />

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Ringkasan Paket Terpilih */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <span className="text-xs font-bold text-brand-purple-700 bg-brand-purple-50 px-2.5 py-0.5 rounded-full border border-brand-purple-200 uppercase">
              {paket.kategori?.nama || 'Paket Layanan'}
            </span>
            <h2 className="text-xl font-bold text-slate-900 mt-2">{paket.nama}</h2>
            <p className="text-xs text-slate-500 mt-1 line-clamp-1">{paket.deskripsi}</p>
          </div>
          <div className="text-left sm:text-right">
            <span className="text-xs text-slate-400 block font-semibold">Harga Satuan:</span>
            <span className="text-xl font-extrabold text-brand-blue-700">
              {formatRupiah(paket.harga)}
            </span>
            <span className="text-xs text-slate-500"> / {paket.satuan || 'orang'}</span>
          </div>
        </div>

        {/* Input Peserta & Tanggal */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-soft space-y-6">
          <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            Rincian Kegiatan
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label htmlFor="input-peserta" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Jumlah Peserta (Orang) <span className="text-rose-500">*</span>
              </label>
              <input
                id="input-peserta"
                type="number"
                min="1"
                value={jumlahPeserta}
                onChange={(e) => setJumlahPeserta(Math.max(1, parseInt(e.target.value, 10) || 1))}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm font-semibold transition"
              />
            </div>

            <div>
              <label htmlFor="input-tanggal" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Tanggal Kegiatan <span className="text-rose-500">*</span>
              </label>
              <input
                id="input-tanggal"
                type="date"
                min={todayStr}
                value={tanggalKegiatan}
                onChange={(e) => setTanggalKegiatan(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm font-semibold transition"
              />
            </div>
          </div>

          <div>
            <label htmlFor="input-catatan" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Catatan Tambahan / Permintaan Khusus <span className="text-slate-400 font-normal lowercase">(opsional)</span>
            </label>
            <textarea
              id="input-catatan"
              rows="3"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Permintaan bus ber-AC, kebutuhan konsumsi vegetarian, dll."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm transition"
            />
          </div>
        </div>

        {/* Pilihan Metode Pembayaran (Kartu Pilihan) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-soft space-y-4">
          <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            Pilih Metode Pembayaran <span className="text-rose-500">*</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {metodeList.map((metode) => {
              const isSelected = metodePembayaran === metode.kode;
              return (
                <div
                  key={metode.kode}
                  onClick={() => setMetodePembayaran(metode.kode)}
                  className={`cursor-pointer rounded-2xl p-5 border-2 transition relative flex flex-col justify-between ${
                    isSelected
                      ? 'border-brand-blue-600 bg-brand-blue-50/50 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span className="font-bold text-slate-800 text-sm">{metode.nama}</span>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        isSelected ? 'border-brand-blue-600 bg-brand-blue-600' : 'border-slate-300'
                      }`}
                    >
                      {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                    {metode.instruksi || 'Silakan transfer lalu unggah bukti pembayaran.'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Box Estimasi Total & Tombol Submit */}
        <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
              Estimasi Total Biaya:
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-brand-accent-400">
                {formatRupiah(estimasiTotal)}
              </span>
              <span className="text-xs text-slate-400">
                ({jumlahPeserta} peserta &times; {formatRupiah(paket.harga)})
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 italic">
              *Catatan: Total biaya final dihitung secara resmi oleh server sistem.
            </p>
          </div>

          <button
            type="submit"
            disabled={submitLoading || !paket.tersedia}
            className="px-8 py-3.5 rounded-2xl font-bold text-white bg-gradient-to-r from-brand-blue-500 to-brand-purple-600 hover:from-brand-blue-600 hover:to-brand-purple-700 shadow-lg shadow-brand-blue-500/30 transition transform active:scale-95 disabled:opacity-50 text-center"
          >
            {submitLoading ? 'Membuat Pesanan...' : 'Lanjutkan ke Pembayaran &rarr;'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BookingForm;
