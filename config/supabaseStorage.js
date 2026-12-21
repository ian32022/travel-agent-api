const { createClient } = require('@supabase/supabase-js');

const DEFAULT_BUCKET = 'bukti-pembayaran';

const getStorageConfig = () => {
  const url = (process.env.SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || DEFAULT_BUCKET).trim() || DEFAULT_BUCKET;

  const missing = [];
  if (!url) missing.push('SUPABASE_URL');
  if (!serviceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');

  if (missing.length > 0) {
    throw new Error(
      `Konfigurasi Supabase Storage belum lengkap: ${missing.join(', ')} wajib diisi.`
    );
  }

  return { url, serviceRoleKey, bucket };
};

let cachedClient = null;
let cachedClientKey = '';

const getSupabaseStorage = () => {
  const { url, serviceRoleKey, bucket } = getStorageConfig();
  const clientKey = `${url}\u0000${serviceRoleKey}`;

  if (!cachedClient || cachedClientKey !== clientKey) {
    cachedClient = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
    cachedClientKey = clientKey;
  }

  return { client: cachedClient, bucket };
};

const isObjectNotFoundError = (error) => {
  if (!error) return false;
  return (
    Number(error.status) === 404 ||
    String(error.statusCode) === '404' ||
    error.code === 'NoSuchKey' ||
    /not found|no such key/i.test(String(error.message || ''))
  );
};

const uploadBuktiObject = async ({ objectPath, buffer, contentType, upsert = false }) => {
  if (!objectPath) {
    throw new Error('Path objek bukti wajib diisi.');
  }
  if (!Buffer.isBuffer(buffer)) {
    throw new Error('Isi berkas bukti tidak valid.');
  }

  const { client, bucket } = getSupabaseStorage();
  const { error } = await client.storage.from(bucket).upload(objectPath, buffer, {
    contentType: contentType || 'application/octet-stream',
    cacheControl: '3600',
    upsert
  });

  if (error) {
    throw error;
  }

  return objectPath;
};

const downloadBuktiObject = async (objectPath) => {
  if (!objectPath) {
    return null;
  }

  const { client, bucket } = getSupabaseStorage();
  const { data, error } = await client.storage.from(bucket).download(objectPath);

  if (error) {
    if (isObjectNotFoundError(error)) {
      return null;
    }
    throw error;
  }

  if (!data) {
    return null;
  }

  if (Buffer.isBuffer(data)) {
    return data;
  }

  if (typeof data.arrayBuffer === 'function') {
    return Buffer.from(await data.arrayBuffer());
  }

  return Buffer.from(data);
};

const removeBuktiObject = async (objectPath) => {
  if (!objectPath) {
    return;
  }

  const { client, bucket } = getSupabaseStorage();
  const { error } = await client.storage.from(bucket).remove([objectPath]);

  if (error && !isObjectNotFoundError(error)) {
    throw error;
  }
};

const buktiObjectExists = async (objectPath) => {
  if (!objectPath) {
    return false;
  }

  const { client, bucket } = getSupabaseStorage();

  try {
    const { data } = await client.storage.from(bucket).exists(objectPath);
    return Boolean(data);
  } catch (error) {
    if (isObjectNotFoundError(error)) {
      return false;
    }
    throw error;
  }
};

module.exports = {
  DEFAULT_BUCKET,
  getStorageConfig,
  uploadBuktiObject,
  downloadBuktiObject,
  removeBuktiObject,
  buktiObjectExists,
  isObjectNotFoundError
};
