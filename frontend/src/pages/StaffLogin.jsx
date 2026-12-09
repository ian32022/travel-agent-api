import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AlertError from '../components/common/AlertError';

const StaffLogin = () => {
  const navigate = useNavigate();
  const { login, logout } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await login(email, password);
      const role = data?.user?.role || data?.role;

      if (role === 'ADMIN') {
        navigate('/admin');
      } else if (role === 'PEMILIK') {
        navigate('/pemilik');
      } else {
        // Akun pelanggan ditolak di portal staf
        logout();
        setErrorMsg('Akun pelanggan tidak diizinkan masuk ke portal staf.');
      }
    } catch (err) {
      console.error('Error login staf:', err);
      const msg = err.response?.data?.pesan || err.message || 'Email atau kata sandi staf tidak valid.';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center py-12 px-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200/80 shadow-soft p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 bg-gradient-to-tr from-brand-blue-700 to-brand-purple-700 text-white rounded-2xl flex items-center justify-center mx-auto shadow-md">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Portal Staf & Manajemen
          </h1>
          <p className="text-xs text-slate-500">
            Khusus peran Administrator dan Pemilik CV Sahabat Nusantara Sejahtera
          </p>
        </div>

        <AlertError message={errorMsg} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="staf-email">
              Email Staf
            </label>
            <input
              id="staf-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@sahabatwisata.com"
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="staf-pass">
              Kata Sandi
            </label>
            <input
              id="staf-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi staf"
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue-500/20 focus:border-brand-blue-600 text-sm transition"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 px-4 rounded-xl font-bold text-white bg-slate-900 hover:bg-slate-800 shadow-md transition active:scale-98 disabled:opacity-50 mt-2"
          >
            {isLoading ? 'Memverifikasi Kredensial...' : 'Masuk Portal Staf'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center">
          <Link to="/" className="text-xs font-bold text-slate-500 hover:text-brand-blue-600 transition">
            &larr; Kembali ke Beranda Pelanggan
          </Link>
        </div>
      </div>
    </div>
  );
};

export default StaffLogin;
