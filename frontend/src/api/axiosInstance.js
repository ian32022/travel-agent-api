import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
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
    if (error.response && error.response.status === 401) {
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
