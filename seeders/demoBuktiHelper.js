const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const UPLOAD_BUKTI_DIR = path.join(PROJECT_ROOT, 'uploads', 'bukti');
const DEMO_BUKTI_FILENAME = 'demo_bukti.png';
const DEMO_BUKTI_RELATIVE_PATH = 'uploads/bukti/demo_bukti.png';

// PNG 1x1 piksel transparan yang valid, dipakai sebagai bukti pembayaran demo.
const DEMO_BUKTI_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

/**
 * Memastikan file placeholder bukti demo tersedia.
 * File ini tidak boleh ikut terhapus saat pembersihan data demo.
 */
const ensureDemoBuktiFile = () => {
  const fullPath = path.join(PROJECT_ROOT, DEMO_BUKTI_RELATIVE_PATH);

  if (fs.existsSync(fullPath)) {
    return false;
  }

  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, Buffer.from(DEMO_BUKTI_BASE64, 'base64'));
  return true;
};

/**
 * Mengubah path bukti dari database menjadi path absolut yang aman.
 * Hanya path di dalam folder uploads/bukti yang diterima.
 */
const resolveBuktiPath = (buktiPath) => {
  if (!buktiPath) {
    return null;
  }

  const normalized = String(buktiPath).replace(/\\/g, '/');
  const fullPath = path.resolve(PROJECT_ROOT, normalized);
  const relativeToUploadDir = path.relative(UPLOAD_BUKTI_DIR, fullPath);

  if (
    relativeToUploadDir.startsWith('..') ||
    path.isAbsolute(relativeToUploadDir)
  ) {
    return null;
  }

  return fullPath;
};

const isDemoBuktiFile = (fullPath) => {
  return path.basename(fullPath).toLowerCase() === DEMO_BUKTI_FILENAME;
};

/**
 * Menghapus file bukti fisik milik data demo.
 * File demo_bukti.png selalu dipertahankan.
 */
const deleteBuktiFiles = (buktiPaths) => {
  const deleted = [];
  const skipped = [];
  const uniquePaths = new Set((buktiPaths || []).filter(Boolean));

  for (const buktiPath of uniquePaths) {
    const fullPath = resolveBuktiPath(buktiPath);

    if (!fullPath) {
      skipped.push(String(buktiPath));
      continue;
    }

    if (isDemoBuktiFile(fullPath)) {
      skipped.push(fullPath);
      continue;
    }

    if (!fs.existsSync(fullPath)) {
      continue;
    }

    try {
      fs.unlinkSync(fullPath);
      deleted.push(fullPath);
    } catch (error) {
      console.error(`Gagal menghapus file bukti ${fullPath}:`, error.message);
      skipped.push(fullPath);
    }
  }

  return { deleted, skipped };
};

module.exports = {
  DEMO_BUKTI_FILENAME,
  DEMO_BUKTI_RELATIVE_PATH,
  ensureDemoBuktiFile,
  resolveBuktiPath,
  deleteBuktiFiles
};
