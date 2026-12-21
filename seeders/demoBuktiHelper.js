const {
  uploadBuktiObject,
  removeBuktiObject,
  buktiObjectExists
} = require('../config/supabaseStorage');

const DEMO_BUKTI_FILENAME = 'demo_bukti.png';
const DEMO_BUKTI_RELATIVE_PATH = 'uploads/bukti/demo_bukti.png';

// PNG 1x1 piksel transparan yang valid, dipakai sebagai bukti pembayaran demo.
const DEMO_BUKTI_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

/**
 * Memastikan objek placeholder bukti demo tersedia di bucket privat Supabase Storage.
 * Objek ini tidak boleh ikut terhapus saat pembersihan data demo.
 */
const ensureDemoBuktiFile = async () => {
  if (await buktiObjectExists(DEMO_BUKTI_RELATIVE_PATH)) {
    return false;
  }

  await uploadBuktiObject({
    objectPath: DEMO_BUKTI_RELATIVE_PATH,
    buffer: Buffer.from(DEMO_BUKTI_BASE64, 'base64'),
    contentType: 'image/png',
    upsert: true
  });
  return true;
};

const isSafeBuktiObjectPath = (buktiPath) => {
  const normalized = String(buktiPath || '').replace(/\\/g, '/');
  return normalized.startsWith('uploads/bukti/') && !normalized.includes('..');
};

/**
 * Menghapus objek bukti milik data demo dari bucket privat.
 * Placeholder demo_bukti.png selalu dipertahankan.
 */
const deleteBuktiFiles = async (buktiPaths) => {
  const deleted = [];
  const skipped = [];
  const uniquePaths = new Set((buktiPaths || []).filter(Boolean));

  for (const buktiPath of uniquePaths) {
    const normalized = String(buktiPath).replace(/\\/g, '/');

    if (!isSafeBuktiObjectPath(normalized)) {
      skipped.push(String(buktiPath));
      continue;
    }

    if (normalized.endsWith(`/${DEMO_BUKTI_FILENAME}`)) {
      skipped.push(normalized);
      continue;
    }

    try {
      await removeBuktiObject(normalized);
      deleted.push(normalized);
    } catch (error) {
      console.error(`Gagal menghapus objek bukti ${normalized}:`, error.message || error);
      skipped.push(normalized);
    }
  }

  return { deleted, skipped };
};

module.exports = {
  DEMO_BUKTI_FILENAME,
  DEMO_BUKTI_RELATIVE_PATH,
  ensureDemoBuktiFile,
  deleteBuktiFiles
};
