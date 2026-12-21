const midtransClient = require('midtrans-client');

const REQUIRED_ENV_KEYS = [
  'MIDTRANS_SERVER_KEY',
  'MIDTRANS_CLIENT_KEY',
  'MIDTRANS_SIGNATURE_SECRET_KEY'
];

const readConfig = () => {
  const serverKey = (process.env.MIDTRANS_SERVER_KEY || '').trim();
  const clientKey = (process.env.MIDTRANS_CLIENT_KEY || '').trim();
  const signatureSecretKey = (process.env.MIDTRANS_SIGNATURE_SECRET_KEY || '').trim();
  const isProduction =
    String(process.env.MIDTRANS_IS_PRODUCTION || 'false').trim().toLowerCase() === 'true';

  return {
    serverKey,
    clientKey,
    signatureSecretKey,
    isProduction
  };
};

const getMissingKeys = (config) => {
  const values = {
    MIDTRANS_SERVER_KEY: config.serverKey,
    MIDTRANS_CLIENT_KEY: config.clientKey,
    MIDTRANS_SIGNATURE_SECRET_KEY: config.signatureSecretKey
  };

  return REQUIRED_ENV_KEYS.filter((key) => !values[key]);
};

/**
 * Dipanggil saat modul server dimuat. Jangan pernah menampilkan nilai kunci pada log.
 */
const validateMidtransConfig = () => {
  const config = readConfig();
  const missing = getMissingKeys(config);

  if (missing.length > 0) {
    console.error(
      `KONFIGURASI MIDTRANS TIDAK LENGKAP: ${missing.join(', ')} wajib diisi di .env. ` +
        'Server dihentikan agar transaksi pembayaran tidak gagal saat runtime.'
    );
    process.exit(1);
  }

  return config;
};

/**
 * Membuat instance Snap baru dari environment saat ini.
 * Nilai Server Key tidak pernah dikembalikan ke pemanggil/log.
 */
const getSnapClient = () => {
  const config = readConfig();
  const missing = getMissingKeys(config);

  if (missing.length > 0) {
    throw new Error(
      `Konfigurasi Midtrans belum lengkap: ${missing.join(', ')} wajib diisi di .env.`
    );
  }

  return new midtransClient.Snap({
    isProduction: config.isProduction,
    serverKey: config.serverKey,
    clientKey: config.clientKey
  });
};

const getClientKey = () => readConfig().clientKey;
const getSignatureSecretKey = () => readConfig().signatureSecretKey;
const isMidtransProduction = () => readConfig().isProduction;

module.exports = {
  validateMidtransConfig,
  getSnapClient,
  getClientKey,
  getSignatureSecretKey,
  isMidtransProduction
};
