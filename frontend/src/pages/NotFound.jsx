import React from 'react';
import { Link } from 'react-router-dom';

const NotFound = () => {
  return (
    <div className="max-w-md mx-auto py-20 px-4 text-center space-y-6">
      <div className="w-20 h-20 bg-brand-blue-50 text-brand-blue-600 rounded-3xl mx-auto flex items-center justify-center text-3xl font-extrabold shadow-sm">
        404
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Halaman Tidak Ditemukan
        </h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          Maaf, halaman atau tautan yang Anda tuju tidak tersedia atau telah dipindahkan.
        </p>
      </div>

      <div className="pt-2">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-brand-blue-600 to-brand-purple-600 shadow-md hover:opacity-95 transition"
        >
          &larr; Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
