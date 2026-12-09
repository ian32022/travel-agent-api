import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Routes, Route, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import StaffLayout from './components/layout/StaffLayout';
import AuthModal from './components/auth/AuthModal';
import Toast from './components/common/Toast';
import Spinner from './components/common/Spinner';
import RequirePelanggan from './components/guards/RequirePelanggan';
import RequireStaff from './components/guards/RequireStaff';
import Home from './pages/Home';
import PackageDetail from './pages/PackageDetail';
import StaffLogin from './pages/StaffLogin';
import BookingForm from './pages/BookingForm';
import PaymentPage from './pages/PaymentPage';
import HistoryPage from './pages/HistoryPage';
import HistoryDetailPage from './pages/HistoryDetailPage';
import AdminDashboard from './pages/staff/AdminDashboard';
import PemilikDashboard from './pages/staff/PemilikDashboard';
import StaffBookingList from './pages/staff/StaffBookingList';
import StaffBookingDetail from './pages/staff/StaffBookingDetail';
import AdminPaket from './pages/staff/AdminPaket';
import NotFound from './pages/NotFound';

// Halaman statistik memuat recharts, jadi dipisah agar tidak membebani bundle awal.
const PemilikStatistik = lazy(() => import('./pages/staff/PemilikStatistik'));

const PublicLayout = () => (
  <>
    <Navbar />
    <main className="flex-grow w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Outlet />
    </main>
    <Footer />
  </>
);

const App = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, openAuthModal } = useAuth();
  const [toast, setToast] = useState({ show: false, message: '' });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    let toastTimer;

    const handleUnauthorized = () => {
      const currentPath = window.location.pathname;
      const isStaffArea =
        currentPath.startsWith('/admin') ||
        currentPath.startsWith('/pemilik') ||
        currentPath.startsWith('/staf');

      logout();
      setToast({
        show: true,
        message: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
      });

      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        setToast((prev) => ({ ...prev, show: false }));
      }, 5000);

      if (isStaffArea) {
        navigate('/staf/login', { replace: true });
      } else {
        navigate('/', { replace: true });
        openAuthModal();
      }
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);

    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
      window.clearTimeout(toastTimer);
    };
  }, [logout, navigate, openAuthModal]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/paket/:id" element={<PackageDetail />} />
          <Route path="/staf/login" element={<StaffLogin />} />

          <Route
            path="/pesan/:paketId"
            element={
              <RequirePelanggan>
                <BookingForm />
              </RequirePelanggan>
            }
          />
          <Route
            path="/pembayaran/:pemesananId"
            element={
              <RequirePelanggan>
                <PaymentPage />
              </RequirePelanggan>
            }
          />
          <Route
            path="/histori"
            element={
              <RequirePelanggan>
                <HistoryPage />
              </RequirePelanggan>
            }
          />
          <Route
            path="/histori/:id"
            element={
              <RequirePelanggan>
                <HistoryDetailPage />
              </RequirePelanggan>
            }
          />

          <Route path="*" element={<NotFound />} />
        </Route>

        <Route
          path="/admin"
          element={
            <RequireStaff allowedRoles={['ADMIN']}>
              <StaffLayout />
            </RequireStaff>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="booking" element={<StaffBookingList />} />
          <Route path="booking/:id" element={<StaffBookingDetail />} />
          <Route path="paket" element={<AdminPaket />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route
          path="/pemilik"
          element={
            <RequireStaff allowedRoles={['PEMILIK']}>
              <StaffLayout />
            </RequireStaff>
          }
        >
          <Route index element={<PemilikDashboard />} />
          <Route
            path="statistik"
            element={
              <Suspense
                fallback={
                  <div className="max-w-7xl mx-auto bg-white rounded-3xl border border-slate-200/80 shadow-soft">
                    <Spinner size="lg" text="Memuat statistik keuangan..." />
                  </div>
                }
              >
                <PemilikStatistik />
              </Suspense>
            }
          />
          <Route path="booking" element={<StaffBookingList />} />
          <Route path="booking/:id" element={<StaffBookingDetail />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>

      <AuthModal />
      <Toast
        show={toast.show}
        message={toast.message}
        type="error"
        onClose={() => setToast({ show: false, message: '' })}
      />
    </div>
  );
};

export default App;
