import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axiosInstance';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // State untuk Pop-up Login/Register Modal
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pendingPackage, setPendingPackage] = useState(null);

  // Inisialisasi sesi dari localStorage
  useEffect(() => {
    try {
      const storedToken = localStorage.getItem('token');
      const storedUser = localStorage.getItem('user');

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      }
    } catch (e) {
      console.error('Gagal memulihkan sesi auth:', e);
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    } finally {
      setLoading(false);
    }

    const handleUnauthorized = () => {
      setUser(null);
      setToken(null);
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.data && res.data.sukses) {
      const { token: receivedToken, user: receivedUser } = res.data.data;
      setToken(receivedToken);
      setUser(receivedUser);
      localStorage.setItem('token', receivedToken);
      localStorage.setItem('user', JSON.stringify(receivedUser));
      return res.data.data;
    }
    throw new Error(res.data?.pesan || 'Login gagal.');
  };

  const register = async ({ nama_lengkap, email, no_telepon, password }) => {
    const res = await api.post('/auth/register', {
      nama_lengkap,
      email,
      no_telepon,
      password
    });
    if (res.data && res.data.sukses) {
      // Setelah daftar sukses, langsung login
      return await login(email, password);
    }
    throw new Error(res.data?.pesan || 'Registrasi gagal.');
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  const openAuthModal = (targetPackage = null) => {
    setPendingPackage(targetPackage);
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
    setPendingPackage(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
        isAuthModalOpen,
        pendingPackage,
        openAuthModal,
        closeAuthModal,
        isAuthenticated: !!token && !!user,
        isPelanggan: user?.role === 'PELANGGAN',
        isAdmin: user?.role === 'ADMIN',
        isPemilik: user?.role === 'PEMILIK',
        isStaff: user?.role === 'ADMIN' || user?.role === 'PEMILIK',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return context;
};
