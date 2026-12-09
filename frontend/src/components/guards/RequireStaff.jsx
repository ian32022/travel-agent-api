import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../common/Spinner';

const STAFF_AREA = {
  ADMIN: '/admin',
  PEMILIK: '/pemilik',
};

/**
 * Guard untuk halaman staf.
 * - Loading → Spinner
 * - Belum login → /staf/login
 * - PELANGGAN → /
 * - Role staf tidak diizinkan → area miliknya sendiri
 * - Role sesuai allowedRoles → render children
 */
const RequireStaff = ({ allowedRoles = [], children }) => {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" text="Memeriksa sesi staf..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/staf/login" replace />;
  }

  const role = user?.role;

  if (role === 'PELANGGAN') {
    return <Navigate to="/" replace />;
  }

  if (!allowedRoles.includes(role)) {
    return <Navigate to={STAFF_AREA[role] || '/staf/login'} replace />;
  }

  return children;
};

export default RequireStaff;
