import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const apiUrl = (process.env.VITE_API_URL || env.VITE_API_URL || '').trim();

  // Cegah build production tanpa URL API: fallback localhost tidak akan
  // berfungsi di Vercel dan membuat frontend gagal memanggil backend.
  if (mode === 'production' && !apiUrl) {
    throw new Error(
      'VITE_API_URL wajib diisi saat build production (contoh: https://<project-backend>.vercel.app/api).'
    );
  }

  return {
    plugins: [react()],
    server: {
      port: 5173
    }
  };
});
