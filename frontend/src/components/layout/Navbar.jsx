import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const Navbar = () => {
  const { user, isAuthenticated, logout, openAuthModal, isPelanggan, isStaff, isAdmin, isPemilik } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMobileMenuOpen(false);
  };

  const staffAreaPath = isAdmin ? '/admin' : isPemilik ? '/pemilik' : null;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo & Identitas Brand */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-brand-blue-700 via-brand-blue-600 to-brand-purple-600 flex items-center justify-center text-white shadow-md shadow-brand-blue-500/20 group-hover:scale-105 transition-transform">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <span className="block text-lg font-extrabold bg-gradient-to-r from-brand-blue-700 to-brand-purple-700 bg-clip-text text-transparent tracking-tight">
                Sahabat Wisata Purwokerto
              </span>
              <span className="block text-xs font-semibold text-slate-500 tracking-wide uppercase">
                CV Sahabat Nusantara Sejahtera
              </span>
            </div>
          </Link>

          {/* Navigasi Desktop */}
          <nav className="hidden md:flex items-center gap-1 font-semibold text-sm">
            <Link
              to="/"
              className={`px-4 py-2 rounded-xl transition ${
                location.pathname === '/'
                  ? 'text-brand-blue-600 bg-brand-blue-50 font-bold'
                  : 'text-slate-600 hover:text-brand-blue-600 hover:bg-slate-50'
              }`}
            >
              Beranda
            </Link>

            {/* Histori Pesanan (Hanya untuk Pelanggan Login) */}
            {isAuthenticated && isPelanggan && (
              <Link
                to="/histori"
                className={`px-4 py-2 rounded-xl transition ${
                  location.pathname.startsWith('/histori')
                    ? 'text-brand-blue-600 bg-brand-blue-50 font-bold'
                    : 'text-slate-600 hover:text-brand-blue-600 hover:bg-slate-50'
                }`}
              >
                Histori Pesanan
              </Link>
            )}

            {/* Menu Khusus Staf */}
            {isAuthenticated && isStaff && staffAreaPath && (
              <Link
                to={staffAreaPath}
                className="px-4 py-2 text-brand-purple-700 bg-brand-purple-50 hover:bg-brand-purple-100 rounded-xl transition font-bold"
              >
                Area Staf ({user?.role})
              </Link>
            )}
          </nav>

          {/* Aksi Akun Desktop */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <span className="block text-sm font-bold text-slate-800">
                    {user?.nama_lengkap || user?.email}
                  </span>
                  <span className="block text-xs text-brand-blue-600 font-semibold uppercase">
                    {user?.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2 text-sm font-semibold text-rose-600 hover:text-white hover:bg-rose-600 border border-rose-200 hover:border-transparent rounded-xl transition shadow-sm"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal()}
                  className="px-5 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-brand-blue-600 to-brand-purple-600 hover:from-brand-blue-700 hover:to-brand-purple-700 rounded-xl shadow-md shadow-brand-blue-500/25 transition transform active:scale-95"
                >
                  Masuk / Daftar
                </button>
              </div>
            )}
          </div>

          {/* Tombol Hamburger Mobile */}
          <div className="flex md:hidden">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none"
              aria-label="Toggle menu navigasi"
            >
              {isMobileMenuOpen ? (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Menu Mobile Dropdown */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 pt-3 pb-6 space-y-2 shadow-lg">
          <Link
            to="/"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-base font-semibold text-slate-700 hover:bg-brand-blue-50 hover:text-brand-blue-600"
          >
            Beranda
          </Link>

          {isAuthenticated && isPelanggan && (
            <Link
              to="/histori"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-base font-semibold text-slate-700 hover:bg-brand-blue-50 hover:text-brand-blue-600"
            >
              Histori Pesanan
            </Link>
          )}

          {isAuthenticated && isStaff && staffAreaPath && (
            <Link
              to={staffAreaPath}
              onClick={() => setIsMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-base font-bold text-brand-purple-700 bg-brand-purple-50"
            >
              Area Staf ({user?.role})
            </Link>
          )}

          <div className="pt-4 border-t border-slate-100">
            {isAuthenticated ? (
              <div className="space-y-3">
                <div className="px-3">
                  <p className="text-sm font-bold text-slate-800">{user?.nama_lengkap}</p>
                  <p className="text-xs text-slate-500">{user?.email} ({user?.role})</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-center px-4 py-2.5 rounded-xl font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  openAuthModal();
                }}
                className="w-full text-center px-4 py-2.5 rounded-xl font-bold text-white bg-gradient-to-r from-brand-blue-600 to-brand-purple-600 shadow-md"
              >
                Masuk / Daftar
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
