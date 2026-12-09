import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import StaffIcon from '../staff/StaffIcon';

const MENUS = {
  ADMIN: [
    { to: '/admin', label: 'Dashboard', icon: 'dashboard', end: true },
    { to: '/admin/booking', label: 'Booking', icon: 'booking' },
    { to: '/admin/paket', label: 'Paket', icon: 'package' },
  ],
  PEMILIK: [
    { to: '/pemilik', label: 'Dashboard', icon: 'dashboard', end: true },
    { to: '/pemilik/statistik', label: 'Statistik', icon: 'chart' },
    { to: '/pemilik/booking', label: 'Booking', icon: 'booking' },
  ],
};

const ROLE_LABELS = {
  ADMIN: 'Administrator',
  PEMILIK: 'Pemilik',
};

const SidebarContent = ({ menus, user, role, homePath, onNavigate, onLogout }) => {
  const initial = (user?.nama_lengkap || user?.email || 'S').trim().charAt(0).toUpperCase();

  return (
    <div className="flex h-full w-full flex-col">
      <div className="h-20 flex items-center px-5 border-b border-white/10 flex-shrink-0">
        <Link to={homePath} onClick={onNavigate} className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-brand-blue-600 to-brand-purple-600 flex items-center justify-center text-white font-black text-sm shadow-lg shadow-brand-blue-900/30 group-hover:scale-105 transition-transform">
            SW
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-extrabold text-white tracking-tight truncate">
              Sahabat Wisata
            </span>
            <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Panel {ROLE_LABELS[role] || 'Staf'}
            </span>
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
          Menu Utama
        </p>
        {menus.map((menu) => (
          <NavLink
            key={menu.to}
            to={menu.to}
            end={menu.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                isActive
                  ? 'bg-brand-blue-600 text-white shadow-lg shadow-brand-blue-900/25'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <StaffIcon name={menu.icon} className="w-5 h-5 flex-shrink-0" />
            <span>{menu.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2 flex-shrink-0">
        <div className="px-3 py-2.5 rounded-2xl bg-white/5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-blue-500 to-brand-purple-500 text-white flex items-center justify-center text-sm font-black flex-shrink-0">
            {initial}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">
              {user?.nama_lengkap || user?.email}
            </p>
            <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
              {role}
            </p>
          </div>
        </div>

        <Link
          to="/"
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white transition"
        >
          <StaffIcon name="external" className="w-4 h-4" />
          <span>Lihat Situs Publik</span>
        </Link>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 transition"
        >
          <StaffIcon name="logout" className="w-4 h-4" />
          <span>Keluar dari Sesi</span>
        </button>
      </div>
    </div>
  );
};

const StaffLayout = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = user?.role;
  const menus = MENUS[role] || [];
  const homePath = role === 'PEMILIK' ? '/pemilik' : '/admin';
  const roleLabel = ROLE_LABELS[role] || 'Staf';

  const currentMenu = [...menus]
    .sort((a, b) => b.to.length - a.to.length)
    .find(
      (menu) =>
        location.pathname === menu.to || location.pathname.startsWith(`${menu.to}/`)
    );
  const pageTitle = currentMenu?.label || 'Dashboard';

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate('/staf/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Sidebar desktop */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-72 bg-slate-900">
        <SidebarContent
          menus={menus}
          user={user}
          role={role}
          homePath={homePath}
          onNavigate={() => setMobileOpen(false)}
          onLogout={handleLogout}
        />
      </aside>

      {/* Sidebar mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative h-full w-72 max-w-[85vw] bg-slate-900 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 z-10 p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition"
              aria-label="Tutup menu"
            >
              <StaffIcon name="close" className="w-5 h-5" />
            </button>
            <SidebarContent
              menus={menus}
              user={user}
              role={role}
              homePath={homePath}
              onNavigate={() => setMobileOpen(false)}
              onLogout={handleLogout}
            />
          </aside>
        </div>
      )}

      <div className="lg:pl-72 min-h-screen flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
          <div className="flex h-16 sm:h-20 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
                aria-label="Buka menu"
              >
                <StaffIcon name="menu" className="w-6 h-6" />
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-brand-blue-600 uppercase tracking-widest">
                  Panel {roleLabel}
                </p>
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight truncate">
                  {pageTitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-bold text-slate-800 max-w-[220px] truncate">
                  {user?.nama_lengkap || user?.email}
                </p>
                <p className="text-[10px] font-bold text-brand-purple-600 uppercase tracking-wider">
                  {role}
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-blue-600 to-brand-purple-600 text-white flex items-center justify-center text-sm font-black">
                {(user?.nama_lengkap || user?.email || 'S').trim().charAt(0).toUpperCase()}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition"
              >
                <StaffIcon name="logout" className="w-4 h-4" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default StaffLayout;
