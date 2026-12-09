import React from 'react';

const Footer = () => {
  return (
    <footer className="bg-slate-900 text-slate-300 mt-20 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {/* Kolom 1: Profil Agen */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-brand-blue-500 to-brand-purple-500 flex items-center justify-center text-white font-black text-xl shadow-md">
                SW
              </div>
              <div>
                <h4 className="text-lg font-bold text-white tracking-tight">
                  Sahabat Wisata Purwokerto
                </h4>
                <p className="text-xs text-brand-blue-400 font-semibold tracking-wide">
                  CV Sahabat Nusantara Sejahtera
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Biro perjalanan wisata dan penyedia layanan pelatihan terpercaya di Purwokerto, Banyumas, Jawa Tengah. Semua kebutuhan perjalanan Anda ada di sini.
            </p>
          </div>

          {/* Kolom 2: Layanan & Jam Operasional */}
          <div>
            <h5 className="text-sm font-bold uppercase tracking-wider text-white mb-4">
              Layanan Utama
            </h5>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>Paket Pelatihan (Education Channel)</li>
              <li>MICE & Gathering Perusahaan</li>
              <li>Study Tour & Kunjungan Industri</li>
              <li>Wisata Keluarga & Luar Negeri</li>
              <li>Tiket Pesawat, Kereta & Sewa Bus</li>
            </ul>
          </div>

          {/* Kolom 3: Kontak Resmi (WhatsApp & Instagram) */}
          <div>
            <h5 className="text-sm font-bold uppercase tracking-wider text-white mb-4">
              Hubungi Kami
            </h5>
            <div className="space-y-3 text-sm">
              <div>
                <span className="block text-xs text-slate-400 uppercase font-semibold">WhatsApp Resmi:</span>
                <div className="flex flex-col gap-1.5 mt-1">
                  <a
                    href="https://wa.me/628112600737"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-emerald-400 hover:text-emerald-300 font-semibold transition"
                  >
                    <span>💬 0811-2600-737</span>
                  </a>
                  <a
                    href="https://wa.me/6281391600738"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-emerald-400 hover:text-emerald-300 font-semibold transition"
                  >
                    <span>💬 0813-9160-0738</span>
                  </a>
                </div>
              </div>

              <div className="pt-2">
                <span className="block text-xs text-slate-400 uppercase font-semibold">Instagram:</span>
                <a
                  href="https://instagram.com/sahabatwisata.purwokerto_"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-pink-400 hover:text-pink-300 font-semibold mt-1 transition"
                >
                  <span>📷 @sahabatwisata.purwokerto_</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800 mt-12 pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>&copy; {new Date().getFullYear()} CV Sahabat Nusantara Sejahtera. Hak cipta dilindungi.</p>
          <p className="flex items-center gap-2">
            <span>Purwokerto, Jawa Tengah</span>
            <span>&bull;</span>
            <a href="/staf/login" className="text-slate-400 hover:text-white underline">
              Portal Staf
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
