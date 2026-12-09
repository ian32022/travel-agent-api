import React, { useEffect, useState } from 'react';
import api from '../../api/axiosInstance';
import { getErrorMessage } from '../../utils/apiError';
import { formatRupiah } from '../../utils/formatters';
import Spinner from '../../components/common/Spinner';
import AlertError from '../../components/common/AlertError';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import Toast from '../../components/common/Toast';
import StaffIcon from '../../components/staff/StaffIcon';
import useToast from '../../hooks/useToast';

const EMPTY_FORM = {
  kategori_id: '',
  nama: '',
  deskripsi: '',
  harga: '',
  satuan: 'per orang',
  fasilitas: '',
  tersedia: true,
};

const inputClass =
  'w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 transition';
const labelClass = 'block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5';

const AdminPaket = () => {
  const { toast, showToast, hideToast } = useToast();

  const [pakets, setPakets] = useState([]);
  const [kategoris, setKategoris] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [availability, setAvailability] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg('');

    try {
      const [paketRes, kategoriRes] = await Promise.all([
        api.get('/paket'),
        api.get('/kategori'),
      ]);

      if (paketRes.data?.sukses) {
        setPakets(paketRes.data.data || []);
      } else {
        setErrorMsg(paketRes.data?.pesan || 'Gagal memuat daftar paket.');
      }

      if (kategoriRes.data?.sukses) {
        setKategoris(kategoriRes.data.data || []);
      }
    } catch (err) {
      console.error('Error memuat data paket:', err);
      setErrorMsg(getErrorMessage(err, 'Gagal memuat data paket.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const resetFilters = () => {
    setSearch('');
    setAvailability('');
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      kategori_id: kategoris[0]?.id ? String(kategoris[0].id) : '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (paket) => {
    setEditing(paket);
    setForm({
      kategori_id: String(paket.kategori_id ?? paket.kategori?.id ?? ''),
      nama: paket.nama || '',
      deskripsi: paket.deskripsi || '',
      harga: paket.harga === null || paket.harga === undefined ? '' : String(paket.harga),
      satuan: paket.satuan || 'per orang',
      fasilitas: paket.fasilitas || '',
      tersedia: Boolean(paket.tersedia),
    });
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditing(null);
    setFormError('');
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!form.nama.trim()) {
      setFormError('Nama paket wajib diisi.');
      return;
    }
    if (!form.kategori_id) {
      setFormError('Kategori paket wajib dipilih.');
      return;
    }
    if (!form.deskripsi.trim()) {
      setFormError('Deskripsi paket wajib diisi.');
      return;
    }
    if (!form.fasilitas.trim()) {
      setFormError('Fasilitas paket wajib diisi.');
      return;
    }
    if (form.harga !== '' && (Number.isNaN(Number(form.harga)) || Number(form.harga) < 0)) {
      setFormError('Harga harus berupa angka 0 atau lebih.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        kategori_id: Number(form.kategori_id),
        nama: form.nama.trim(),
        deskripsi: form.deskripsi.trim(),
        harga: form.harga === '' ? null : Number(form.harga),
        satuan: form.satuan.trim() || 'per orang',
        fasilitas: form.fasilitas.trim(),
        tersedia: form.tersedia,
      };

      const res = editing
        ? await api.post(`/admin/paket/${editing.id}/update`, payload)
        : await api.post('/admin/paket', payload);

      if (res.data?.sukses) {
        showToast(res.data.pesan || 'Paket berhasil disimpan.');
        setModalOpen(false);
        setEditing(null);
        await fetchData();
      } else {
        setFormError(res.data?.pesan || 'Gagal menyimpan paket.');
      }
    } catch (err) {
      console.error('Error menyimpan paket:', err);
      setFormError(getErrorMessage(err, 'Gagal menyimpan paket.'));
    } finally {
      setSaving(false);
    }
  };

  const filteredPakets = pakets.filter((paket) => {
    const keyword = search.trim().toLowerCase();
    const matchSearch =
      !keyword ||
      paket.nama?.toLowerCase().includes(keyword) ||
      paket.kategori?.nama?.toLowerCase().includes(keyword);
    const matchAvailability =
      availability === '' || String(Boolean(paket.tersedia)) === availability;

    return matchSearch && matchAvailability;
  });

  const hasFilter = Boolean(search.trim() || availability);

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Manajemen Paket
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Tambah paket baru atau perbarui informasi harga, fasilitas, dan ketersediaan paket.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-blue-600 hover:bg-brand-blue-700 shadow-sm transition"
        >
          <StaffIcon name="plus" className="w-4 h-4" />
          Tambah Paket
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-soft">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
              <StaffIcon name="search" className="w-5 h-5" />
            </span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama paket atau kategori..."
              className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 transition"
            />
          </div>

          <select
            value={availability}
            onChange={(event) => setAvailability(event.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 transition"
          >
            <option value="">Semua ketersediaan</option>
            <option value="true">Tersedia</option>
            <option value="false">Tidak tersedia</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
          >
            Reset
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft">
          <Spinner size="lg" text="Memuat daftar paket..." />
        </div>
      ) : errorMsg ? (
        <AlertError message={errorMsg} onRetry={fetchData} />
      ) : filteredPakets.length === 0 ? (
        <EmptyState
          title={hasFilter ? 'Paket tidak ditemukan' : 'Belum ada paket'}
          description={
            hasFilter
              ? 'Tidak ada paket yang cocok dengan pencarian atau ketersediaan yang dipilih.'
              : 'Tambahkan paket pertama agar pelanggan dapat mulai memesan.'
          }
          actionText={hasFilter ? 'Hapus Filter' : 'Tambah Paket'}
          onAction={hasFilter ? resetFilters : openCreate}
        />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-[900px] w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr className="text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  <th className="px-5 py-4">Paket</th>
                  <th className="px-5 py-4">Kategori</th>
                  <th className="px-5 py-4">Harga</th>
                  <th className="px-5 py-4">Satuan</th>
                  <th className="px-5 py-4">Ketersediaan</th>
                  <th className="px-5 py-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPakets.map((paket) => (
                  <tr key={paket.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-4 align-top">
                      <span className="block text-sm font-bold text-slate-800">{paket.nama}</span>
                      <span className="block text-[11px] text-slate-400 mt-1 max-w-md line-clamp-2">
                        {paket.deskripsi || '-'}
                      </span>
                    </td>
                    <td className="px-5 py-4 align-top">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-brand-purple-50 text-brand-purple-700 border border-brand-purple-100">
                        {paket.kategori?.nama || '-'}
                      </span>
                    </td>
                    <td className="px-5 py-4 align-top">
                      <span className="text-sm font-bold text-slate-900">
                        {paket.harga === null || paket.harga === undefined
                          ? 'Hubungi kami'
                          : formatRupiah(paket.harga)}
                      </span>
                    </td>
                    <td className="px-5 py-4 align-top text-sm text-slate-600">
                      {paket.satuan || '-'}
                    </td>
                    <td className="px-5 py-4 align-top">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                          paket.tersedia
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-rose-100 text-rose-800 border-rose-300'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            paket.tersedia ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                        />
                        {paket.tersedia ? 'Tersedia' : 'Tidak tersedia'}
                      </span>
                    </td>
                    <td className="px-5 py-4 align-top text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(paket)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-brand-blue-700 bg-brand-blue-50 hover:bg-brand-blue-100 transition"
                      >
                        <StaffIcon name="edit" className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50">
            <p className="text-xs text-slate-500">
              Menampilkan <strong>{filteredPakets.length}</strong> dari{' '}
              <strong>{pakets.length}</strong> paket
            </p>
          </div>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={editing ? 'Edit Paket' : 'Tambah Paket'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <AlertError message={formError} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="paket-nama" className={labelClass}>
                Nama Paket
              </label>
              <input
                id="paket-nama"
                name="nama"
                type="text"
                value={form.nama}
                onChange={handleChange}
                placeholder="Contoh: Paket Outbound Gathering"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="paket-kategori" className={labelClass}>
                Kategori
              </label>
              <select
                id="paket-kategori"
                name="kategori_id"
                value={form.kategori_id}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="">Pilih kategori...</option>
                {kategoris.map((kategori) => (
                  <option key={kategori.id} value={kategori.id}>
                    {kategori.nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="paket-harga" className={labelClass}>
                Harga (Rp)
              </label>
              <input
                id="paket-harga"
                name="harga"
                type="number"
                min="0"
                step="1"
                value={form.harga}
                onChange={handleChange}
                placeholder="Kosongkan jika harga tidak tetap"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="paket-satuan" className={labelClass}>
                Satuan
              </label>
              <input
                id="paket-satuan"
                name="satuan"
                type="text"
                value={form.satuan}
                onChange={handleChange}
                placeholder="per orang"
                className={inputClass}
              />
            </div>

            <div className="flex items-end">
              <label className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer w-full">
                <input
                  type="checkbox"
                  name="tersedia"
                  checked={form.tersedia}
                  onChange={handleChange}
                  className="w-4 h-4 rounded border-slate-300 text-brand-blue-600 focus:ring-brand-blue-500"
                />
                <span className="text-sm font-semibold text-slate-700">Paket tersedia</span>
              </label>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="paket-deskripsi" className={labelClass}>
                Deskripsi
              </label>
              <textarea
                id="paket-deskripsi"
                name="deskripsi"
                rows="3"
                value={form.deskripsi}
                onChange={handleChange}
                placeholder="Jelaskan gambaran umum paket..."
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="paket-fasilitas" className={labelClass}>
                Fasilitas
              </label>
              <textarea
                id="paket-fasilitas"
                name="fasilitas"
                rows="3"
                value={form.fasilitas}
                onChange={handleChange}
                placeholder="Contoh: Konsumsi, transportasi, dokumentasi"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeModal}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-blue-600 hover:bg-brand-blue-700 disabled:opacity-50 shadow-sm transition"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Paket'}
            </button>
          </div>
        </form>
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

export default AdminPaket;
