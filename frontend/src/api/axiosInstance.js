import axios from 'axios';

// URL backend diatur lewat VITE_API_URL; fallback hanya untuk development lokal.
// Di Vercel, isi VITE_API_URL dengan URL publik backend + /api
// (contoh: https://<project-backend>.vercel.app/api).
const rawBaseURL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').trim();
const baseURL = rawBaseURL.replace(/\/+$/, '');

const api = axios.create({
  baseURL,
  timeout: 15000,
});

// Request Interceptor: sisipkan token jika ada di localStorage
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: tangani 401 (sesi berakhir)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isAuthEndpoint = /\/auth\/(login|register)(\?|$)/.test(requestUrl);
    const hasToken = Boolean(localStorage.getItem('token'));

    if (error.response?.status === 401 && !isAuthEndpoint && hasToken) {
      // Hapus sesi di local storage
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      // Hindari redirect berulang jika sedang di halaman login
      const currentPath = window.location.pathname;
      if (currentPath !== '/staf/login' && !currentPath.startsWith('/login')) {
        window.dispatchEvent(new Event('auth:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
