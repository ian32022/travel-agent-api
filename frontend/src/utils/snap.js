const SNAP_SCRIPT_ID = 'midtrans-snap-script';

const isProduction =
  String(import.meta.env.VITE_MIDTRANS_IS_PRODUCTION || 'false')
    .trim()
    .toLowerCase() === 'true';

const SNAP_SCRIPT_URL = isProduction
  ? 'https://app.midtrans.com/snap/snap.js'
  : 'https://app.sandbox.midtrans.com/snap/snap.js';

let snapLoadPromise = null;

/**
 * Memuat script Midtrans Snap.js secara dinamis (maksimal satu kali).
 * @param {string} [clientKey] Client key dari respons backend; fallback ke VITE_MIDTRANS_CLIENT_KEY.
 * @returns {Promise<object>} Instance window.snap
 */
export const loadSnap = (clientKey) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Snap.js hanya dapat dimuat di browser.'));
  }

  if (window.snap && typeof window.snap.pay === 'function') {
    return Promise.resolve(window.snap);
  }

  if (snapLoadPromise) {
    return snapLoadPromise;
  }

  const effectiveClientKey = String(
    clientKey || import.meta.env.VITE_MIDTRANS_CLIENT_KEY || ''
  ).trim();

  if (!effectiveClientKey) {
    return Promise.reject(
      new Error('Client key Midtrans belum tersedia untuk memuat Snap.')
    );
  }

  snapLoadPromise = new Promise((resolve, reject) => {
    const existingScript =
      document.getElementById(SNAP_SCRIPT_ID) ||
      document.querySelector(`script[src="${SNAP_SCRIPT_URL}"]`);

    const handleLoad = () => {
      if (window.snap && typeof window.snap.pay === 'function') {
        resolve(window.snap);
      } else {
        snapLoadPromise = null;
        reject(new Error('Midtrans Snap gagal diinisialisasi.'));
      }
    };

    const handleError = () => {
      snapLoadPromise = null;
      if (existingScript && existingScript.parentNode) {
        existingScript.parentNode.removeChild(existingScript);
      }
      reject(
        new Error(
          'Gagal memuat skrip pembayaran Midtrans. Periksa koneksi internet Anda.'
        )
      );
    };

    if (existingScript) {
      existingScript.addEventListener('load', handleLoad, { once: true });
      existingScript.addEventListener('error', handleError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = SNAP_SCRIPT_ID;
    script.src = SNAP_SCRIPT_URL;
    script.setAttribute('data-client-key', effectiveClientKey);
    script.async = true;

    script.onload = handleLoad;
    script.onerror = () => {
      snapLoadPromise = null;
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
      reject(
        new Error(
          'Gagal memuat skrip pembayaran Midtrans. Periksa koneksi internet Anda.'
        )
      );
    };

    document.head.appendChild(script);
  });

  return snapLoadPromise;
};
