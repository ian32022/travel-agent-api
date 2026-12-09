import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../common/Modal';
import AlertError from '../common/AlertError';
import { useAuth } from '../../context/AuthContext';

const AuthModal = () => {
  const { isAuthModalOpen, closeAuthModal, pendingPackage, login, register } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('masuk'); // 'masuk' | 'daftar'
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [noTelepon, setNoTelepon] = useState('');

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setNamaLengkap('');
    setNoTelepon('');
    setErrorMsg('');
  };

  const handleClose = () => {
    resetForm();
    closeAuthModal();
  };

  const redirectAfterAuth = (authData) => {
    const role = authData?.user?.role || authData?.role;
    handleClose();

    if (role === 'ADMIN') {
      navigate('/admin');
    } else if (role === 'PEMILIK') {
      navigate('/pemilik');
    } else if (pendingPackage) {
      navigate(`/pesan/${pendingPackage.id}`);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await login(email, password);
      redirectAfterAuth(data);
    } catch (err) {
      const msg = err.response?.data?.pesan || err.message || 'Login gagal. Silakan coba lagi.';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    // Validasi klien: wajib, format email, kata sandi minimal 8 karakter
    if (!namaLengkap.trim()) {
      setErrorMsg('Nama lengkap wajib diisi.');
      return;
    }
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email)) {
      setErrorMsg('Format email tidak valid.');
      return;
    }
    if (!noTelepon.trim()) {
      setErrorMsg('Nomor telepon wajib diisi.');
      return;
    }
    if (!password || password.length < 8) {
      setErrorMsg('Kata sandi minimal harus 8 karakter.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await register({
        nama_lengkap: namaLengkap,
        email,
        no_telepon: noTelepon,
        password,
      });
      redirectAfterAuth(data);
    } catch (err) {
      const msg = err.response?.data?.pesan || err.message || 'Registrasi gagal. Silakan periksa data Anda.';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isAuthModalOpen}
      onClose={handleClose}
      title={activeTab === 'masuk' ? 'Masuk ke Akun Pelanggan' : 'Daftar Akun Baru'}
      maxWidth="max-w-md"
    >
      {pendingPackage && (
        <div className="mb-5 p-3.5 bg-brand-blue-50 border border-brand-blue-200/80 rounded-2xl flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand-blue-600 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
            ✓
          </div>
          <div className="text-left text-xs">
            <span className="font-semibold text-brand-blue-900 block">Paket Terpilih:</span>
            <span className="font-bold text-brand-blue-700">{pendingPackage.nama}</span>
            <p className="text-slate-500 mt-0.5">Silakan masuk atau daftar terlebih dahulu untuk melanjutkan pemesanan.</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-100 mb-5">
        <button
          type="button"
          onClick={() => {
            setActiveTab('masuk');
            setErrorMsg('');
          }}
          className={`flex-1 pb-3 text-sm font-bold text-center border-b-2 transition ${
            activeTab === 'masuk'
              ? 'border-brand-blue-600 text-brand-blue-600'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          Masuk
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('daftar');
            setErrorMsg('');
          }}
          className={`flex-1 pb-3 text-sm font-bold text-center border-b-2 transition ${
            activeTab === 'daftar'
              ? 'border-brand-blue-600 text-brand-blue-600'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          Daftar Akun
        </button>
      </div>

      <AlertError message={errorMsg} />

      {activeTab === 'masuk' ? (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="login-email">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="login-password">
              Kata Sandi
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm transition"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 px-4 rounded-xl font-bold text-white bg-gradient-to-r from-brand-blue-600 to-brand-purple-600 hover:from-brand-blue-700 hover:to-brand-purple-700 shadow-md shadow-brand-blue-500/20 transition active:scale-98 disabled:opacity-50 mt-2"
          >
            {isLoading ? 'Memproses Masuk...' : 'Masuk Sekarang'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1" htmlFor="reg-name">
              Nama Lengkap
            </label>
            <input
              id="reg-name"
              type="text"
              value={namaLengkap}
              onChange={(e) => setNamaLengkap(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              required
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1" htmlFor="reg-email">
              Alamat Email
            </label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              required
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1" htmlFor="reg-phone">
              Nomor Telepon / WhatsApp
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={noTelepon}
              onChange={(e) => setNoTelepon(e.target.value)}
              placeholder="Contoh: 081234567890"
              required
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1" htmlFor="reg-pass">
              Kata Sandi <span className="text-slate-400 font-normal lowercase">(minimal 8 karakter)</span>
            </label>
            <input
              id="reg-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              required
              minLength={8}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm transition"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 px-4 rounded-xl font-bold text-white bg-gradient-to-r from-brand-blue-600 to-brand-purple-600 hover:from-brand-blue-700 hover:to-brand-purple-700 shadow-md shadow-brand-blue-500/20 transition active:scale-98 disabled:opacity-50 mt-2"
          >
            {isLoading ? 'Mendaftarkan Akun...' : 'Daftar & Lanjutkan'}
          </button>
        </form>
      )}
    </Modal>
  );
};

export default AuthModal;
