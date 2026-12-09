import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../common/Spinner';

/**
 * Guard untuk halaman yang hanya boleh diakses PELANGGAN.
 * - Belum login → buka modal auth + redirect ke /
 * - Sudah login sebagai ADMIN → redirect ke /admin
 * - Sudah login sebagai PEMILIK → redirect ke /pemilik
 * - Sudah login sebagai PELANGGAN → render children
 */
const RequirePelanggan = ({ children }) => {
  const { isAuthenticated, isPelanggan, isAdmin, isPemilik, loading, openAuthModal, pendingPackage } =
    useAuth();
  const location = useLocation();

  useEffect(() => {
    // Buka modal hanya jika belum login dan belum ada modal yang terbuka sebelumnya
    if (!loading && !isAuthenticated) {
      openAuthModal(null);
    }
  }, [loading, isAuthenticated, openAuthModal]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" text="Memeriksa sesi..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    // Modal sudah dibuka via useEffect; redirect ke beranda
    return <Navigate to="/" replace state={{ from: location }} />;
  }

  if (isAdmin) return <Navigate to="/admin" replace />;
  if (isPemilik) return <Navigate to="/pemilik" replace />;

  // Hanya PELANGGAN yang sampai sini
  return children;
};

export default RequirePelanggan;
