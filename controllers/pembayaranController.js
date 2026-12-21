const path = require('path');
const crypto = require('crypto');
const { Pemesanan, Pembayaran, Paket, User, sequelize } = require('../models');
const {
  getSnapClient,
  getClientKey,
  getSignatureSecretKey,
  isMidtransProduction
} = require('../config/midtrans');
const {
  uploadBuktiObject,
  downloadBuktiObject,
  removeBuktiObject
} = require('../config/supabaseStorage');

const MIDTRANS_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

const BUKTI_CONTENT_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.pdf': 'application/pdf'
};

const mapMidtransStatus = (transactionStatus, fraudStatus) => {
  const status = String(transactionStatus || '').trim().toLowerCase();
  const fraud = String(fraudStatus || '').trim().toLowerCase();

  if (status === 'settlement' || (status === 'capture' && fraud === 'accept')) {
    return 'LUNAS';
  }

  if (status === 'pending') {
    return 'BELUM_BAYAR';
  }

  if (['deny', 'cancel', 'expire', 'failure'].includes(status)) {
    return 'DITOLAK';
  }

  return null;
};

const buildSnapRedirectUrl = (token) => {
  const baseUrl = isMidtransProduction()
    ? 'https://app.midtrans.com'
    : 'https://app.sandbox.midtrans.com';

  return `${baseUrl}/snap/v2/vtweb/${encodeURIComponent(token)}`;
};

const isReusableSnapToken = (pembayaran) => {
  if (!pembayaran.snap_token || !pembayaran.midtrans_order_id) {
    return false;
  }

  const midtransStatus = String(pembayaran.midtrans_status || '').trim().toLowerCase();
  if (midtransStatus && midtransStatus !== 'pending') {
    return false;
  }

  const updatedAt = pembayaran.updatedAt ? new Date(pembayaran.updatedAt).getTime() : 0;
  if (!updatedAt || Number.isNaN(updatedAt)) {
    return false;
  }

  return Date.now() - updatedAt < MIDTRANS_TOKEN_TTL_MS;
};

const generateMidtransOrderId = async (kodePemesanan, previousOrderId) => {
  let attempt = 1;

  if (previousOrderId && previousOrderId.startsWith(`${kodePemesanan}-`)) {
    const suffix = Number(previousOrderId.slice(kodePemesanan.length + 1));
    if (Number.isInteger(suffix) && suffix > 0) {
      attempt = suffix + 1;
    }
  }

  for (let i = 0; i < 100; i += 1) {
    const candidate = `${kodePemesanan}-${attempt}`;
    const existing = await Pembayaran.findOne({
      where: { midtrans_order_id: candidate },
      attributes: ['id']
    });

    if (!existing) {
      return candidate;
    }

    attempt += 1;
  }

  throw new Error('Gagal membuat order_id Midtrans yang unik.');
};

/**
 * Menerapkan status Midtrans ke pembayaran/pemesanan.
 * Aturan penting: status LUNAS tidak boleh diturunkan oleh notifikasi yang
 * datang terlambat atau berulang.
 */
const applyMidtransStatus = async ({ pembayaran, pemesanan, payload, transaction }) => {
  const mappedStatus = mapMidtransStatus(payload.transaction_status, payload.fraud_status);

  pembayaran.midtrans_transaction_id =
    payload.transaction_id || pembayaran.midtrans_transaction_id;
  pembayaran.midtrans_payment_type =
    payload.payment_type || pembayaran.midtrans_payment_type;
  pembayaran.midtrans_status = payload.transaction_status || pembayaran.midtrans_status;
  pembayaran.midtrans_raw = payload;

  if (mappedStatus === 'LUNAS') {
    if (pembayaran.status_pembayaran !== 'LUNAS') {
      pembayaran.status_pembayaran = 'LUNAS';
    }

    if (!pembayaran.verified_at) {
      pembayaran.verified_at = new Date();
    }

    if (pemesanan.status_booking === 'MENUNGGU') {
      pemesanan.status_booking = 'DIKONFIRMASI';
      await pemesanan.save({ transaction });
    }
  } else if (mappedStatus === 'DITOLAK') {
    if (pembayaran.status_pembayaran !== 'LUNAS') {
      pembayaran.status_pembayaran = 'DITOLAK';
    }
  } else if (mappedStatus === 'BELUM_BAYAR') {
    if (
      pembayaran.status_pembayaran !== 'LUNAS' &&
      pembayaran.status_pembayaran !== 'SEDANG_DIKONFIRMASI'
    ) {
      pembayaran.status_pembayaran = 'BELUM_BAYAR';
    }
  }

  await pembayaran.save({ transaction });

  return mappedStatus || pembayaran.status_pembayaran;
};

const uploadBukti = async (req, res) => {
  let uploadedObjectPath = null;
  let paymentSaved = false;

  try {
    const { pemesananId } = req.params;

    // 1. Verifikasi kepemilikan pemesanan
    const pemesanan = await Pemesanan.findOne({
      where: {
        id: pemesananId,
        user_id: req.user.id
      }
    });

    if (!pemesanan) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Pemesanan tidak ditemukan.'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        sukses: false,
        pesan: 'File bukti pembayaran wajib diunggah.'
      });
    }

    // 2. Ambil data pembayaran
    const pembayaran = await Pembayaran.findOne({
      where: { pemesanan_id: pemesanan.id }
    });

    if (!pembayaran) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Data pembayaran tidak ditemukan.'
      });
    }

    // 3. Validasi status pembayaran saat ini (hanya BELUM_BAYAR atau DITOLAK)
    if (pembayaran.status_pembayaran !== 'BELUM_BAYAR' && pembayaran.status_pembayaran !== 'DITOLAK') {
      return res.status(400).json({
        sukses: false,
        pesan: 'Unggah bukti pembayaran hanya diperbolehkan saat status pembayaran BELUM_BAYAR atau DITOLAK.'
      });
    }

    // 4. Simpan file baru ke bucket privat Supabase Storage
    const extension = path.extname(req.file.originalname || '').toLowerCase();
    const objectPath = `uploads/bukti/bukti-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${extension}`;

    await uploadBuktiObject({
      objectPath,
      buffer: req.file.buffer,
      contentType: req.file.mimetype,
      upsert: false
    });
    uploadedObjectPath = objectPath;

    // 5. Perbarui status pembayaran, lalu hapus bukti lama dari bucket
    const oldBuktiPath = pembayaran.bukti_path;
    pembayaran.bukti_path = objectPath;
    pembayaran.uploaded_at = new Date();
    pembayaran.status_pembayaran = 'SEDANG_DIKONFIRMASI';
    await pembayaran.save();
    paymentSaved = true;

    if (oldBuktiPath && oldBuktiPath !== objectPath) {
      try {
        await removeBuktiObject(oldBuktiPath);
      } catch (removeError) {
        console.error('Gagal menghapus bukti pembayaran lama:', removeError);
      }
    }

    return res.status(200).json({
      sukses: true,
      pesan: 'Bukti pembayaran berhasil diunggah.',
      data: pembayaran
    });
  } catch (error) {
    if (uploadedObjectPath && !paymentSaved) {
      try {
        await removeBuktiObject(uploadedObjectPath);
      } catch (cleanupError) {
        console.error('Gagal membersihkan bukti pembayaran yang gagal disimpan:', cleanupError);
      }
    }
    console.error('Error saat mengunggah bukti pembayaran:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengunggah bukti pembayaran.'
    });
  }
};

const getBukti = async (req, res) => {
  try {
    const { pemesananId } = req.params;

    const pemesanan = await Pemesanan.findByPk(pemesananId);
    if (!pemesanan) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Pemesanan tidak ditemukan.'
      });
    }

    // Hak akses: Pemilik pemesanan, ADMIN, atau PEMILIK
    const isOwner = pemesanan.user_id === req.user.id;
    const isStaff = req.user.role === 'ADMIN' || req.user.role === 'PEMILIK';

    if (!isOwner && !isStaff) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Pemesanan tidak ditemukan.'
      });
    }

    const pembayaran = await Pembayaran.findOne({
      where: { pemesanan_id: pemesanan.id }
    });

    if (!pembayaran || !pembayaran.bukti_path) {
      return res.status(404).json({
        sukses: false,
        pesan: 'File bukti pembayaran belum diunggah.'
      });
    }

    const fileBuffer = await downloadBuktiObject(pembayaran.bukti_path);
    if (!fileBuffer) {
      return res.status(404).json({
        sukses: false,
        pesan: 'File bukti pembayaran tidak ditemukan di server.'
      });
    }

    const extension = path.extname(pembayaran.bukti_path).toLowerCase();
    res.set('Content-Type', BUKTI_CONTENT_TYPES[extension] || 'application/octet-stream');
    return res.status(200).send(fileBuffer);
  } catch (error) {
    console.error('Error saat mengambil bukti pembayaran:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat mengambil file bukti pembayaran.'
    });
  }
};

const verifikasiPembayaran = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, catatan } = req.body;

    if (!status || !['LUNAS', 'DITOLAK'].includes(status)) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Status verifikasi harus LUNAS atau DITOLAK.'
      });
    }

    const pembayaran = await Pembayaran.findByPk(id, {
      include: [{ model: Pemesanan, as: 'pemesanan' }]
    });

    if (!pembayaran) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Data pembayaran tidak ditemukan.'
      });
    }

    if (pembayaran.status_pembayaran !== 'SEDANG_DIKONFIRMASI') {
      return res.status(400).json({
        sukses: false,
        pesan: 'Verifikasi hanya dapat dilakukan pada pembayaran dengan status SEDANG_DIKONFIRMASI.'
      });
    }

    const t = await sequelize.transaction();

    try {
      pembayaran.status_pembayaran = status;
      pembayaran.verified_at = new Date();
      pembayaran.diverifikasi_oleh = String(req.user.id);
      await pembayaran.save({ transaction: t });

      if (status === 'LUNAS') {
        const pemesanan = await Pemesanan.findByPk(pembayaran.pemesanan_id, { transaction: t });
        if (pemesanan && pemesanan.status_booking === 'MENUNGGU') {
          pemesanan.status_booking = 'DIKONFIRMASI';
          await pemesanan.save({ transaction: t });
        }
      }
      // Jika DITOLAK, status_booking tidak berubah (pelanggan bisa unggah ulang)

      await t.commit();
    } catch (err) {
      await t.rollback();
      throw err;
    }

    const updatedPembayaran = await Pembayaran.findByPk(id, {
      include: [{ model: Pemesanan, as: 'pemesanan' }]
    });

    return res.status(200).json({
      sukses: true,
      pesan: `Pembayaran berhasil diverifikasi sebagai ${status}.`,
      data: updatedPembayaran
    });
  } catch (error) {
    console.error('Error saat verifikasi pembayaran:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat verifikasi pembayaran.'
    });
  }
};

const createMidtransTransaction = async (req, res) => {
  try {
    const { pemesananId } = req.params;

    // 1. Pastikan pemesanan milik pelanggan yang login.
    const pemesanan = await Pemesanan.findOne({
      where: {
        id: pemesananId,
        user_id: req.user.id
      },
      include: [
        { model: User, as: 'user' },
        { model: Paket, as: 'paket' }
      ]
    });

    if (!pemesanan) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Pemesanan tidak ditemukan.'
      });
    }

    if (pemesanan.status_booking !== 'MENUNGGU') {
      return res.status(400).json({
        sukses: false,
        pesan: 'Transaksi Midtrans hanya dapat dibuat untuk pemesanan berstatus MENUNGGU.'
      });
    }

    const pembayaran = await Pembayaran.findOne({
      where: { pemesanan_id: pemesanan.id }
    });

    if (!pembayaran) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Data pembayaran tidak ditemukan.'
      });
    }

    if (!['BELUM_BAYAR', 'DITOLAK'].includes(pembayaran.status_pembayaran)) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Transaksi Midtrans hanya dapat dibuat saat status pembayaran BELUM_BAYAR atau DITOLAK.'
      });
    }

    // 2. Gunakan kembali token yang masih pending dan belum kedaluwarsa.
    if (isReusableSnapToken(pembayaran)) {
      return res.status(200).json({
        sukses: true,
        pesan: 'Token pembayaran Midtrans masih aktif.',
        data: {
          token: pembayaran.snap_token,
          redirect_url: buildSnapRedirectUrl(pembayaran.snap_token),
          client_key: getClientKey()
        }
      });
    }

    // 3. Hitung nominal dalam Rupiah bulat dan susun order_id unik.
    const grossAmount = Math.round(Number(pemesanan.total_biaya));

    if (!Number.isFinite(grossAmount) || grossAmount < 1) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Total biaya pemesanan tidak valid untuk transaksi Midtrans.'
      });
    }

    if (!pemesanan.paket) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Data paket pemesanan tidak ditemukan.'
      });
    }

    const orderId = await generateMidtransOrderId(
      pemesanan.kode,
      pembayaran.midtrans_order_id
    );

    const parameter = {
      transaction_details: {
        order_id: orderId,
        gross_amount: grossAmount
      },
      item_details: [
        {
          id: String(pemesanan.paket.id),
          price: grossAmount,
          quantity: 1,
          name: String(pemesanan.paket.nama || 'Paket Wisata').slice(0, 50)
        }
      ],
      customer_details: {
        first_name: String(pemesanan.user?.nama_lengkap || 'Pelanggan').slice(0, 50),
        email: pemesanan.user?.email || undefined,
        phone: pemesanan.user?.no_telepon || undefined
      },
      expiry: {
        unit: 'hours',
        duration: 24
      }
    };

    const snapResponse = await getSnapClient().createTransaction(parameter);

    // 4. Simpan hanya data yang diperlukan. Server Key tidak pernah disimpan/dikembalikan.
    pembayaran.midtrans_order_id = orderId;
    pembayaran.snap_token = snapResponse.token;
    pembayaran.midtrans_transaction_id = null;
    pembayaran.midtrans_payment_type = null;
    pembayaran.midtrans_status = 'pending';
    pembayaran.midtrans_raw = null;
    await pembayaran.save();

    return res.status(200).json({
      sukses: true,
      pesan: 'Transaksi Midtrans berhasil dibuat.',
      data: {
        token: snapResponse.token,
        redirect_url: snapResponse.redirect_url || buildSnapRedirectUrl(snapResponse.token),
        client_key: getClientKey()
      }
    });
  } catch (error) {
    console.error('Error saat membuat transaksi Midtrans:', error.message);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat membuat transaksi Midtrans.'
    });
  }
};

const midtransNotifikasi = async (req, res) => {
  try {
    const payload = req.body || {};
    const { order_id, status_code, gross_amount, signature_key } = payload;

    if (!order_id || !status_code || !gross_amount || !signature_key) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Payload notifikasi Midtrans tidak lengkap.'
      });
    }

    // 1. Verifikasi signature sebelum menyentuh data apa pun.
    const expectedSignature = crypto
      .createHash('sha512')
      .update(`${order_id}${status_code}${gross_amount}${getSignatureSecretKey()}`)
      .digest('hex');
    const providedSignature = String(signature_key).trim().toLowerCase();

    if (
      providedSignature.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(
        Buffer.from(expectedSignature, 'utf8'),
        Buffer.from(providedSignature, 'utf8')
      )
    ) {
      return res.status(403).json({
        sukses: false,
        pesan: 'Signature notifikasi Midtrans tidak valid.'
      });
    }

    const t = await sequelize.transaction();

    try {
      // 2. Cari pembayaran berdasarkan order_id Midtrans dan kunci barisnya.
      const pembayaran = await Pembayaran.findOne({
        where: { midtrans_order_id: order_id },
        transaction: t,
        lock: t.LOCK.UPDATE
      });

      if (!pembayaran) {
        await t.rollback();
        return res.status(404).json({
          sukses: false,
          pesan: 'Pembayaran dengan order_id Midtrans tersebut tidak ditemukan.'
        });
      }

      const pemesanan = await Pemesanan.findByPk(pembayaran.pemesanan_id, {
        transaction: t,
        lock: t.LOCK.UPDATE
      });

      if (!pemesanan) {
        await t.rollback();
        return res.status(404).json({
          sukses: false,
          pesan: 'Pemesanan terkait pembayaran tidak ditemukan.'
        });
      }

      // 3. Cocokkan nominal dengan total biaya resmi di server.
      const expectedGrossAmount = Math.round(Number(pemesanan.total_biaya));
      const receivedGrossAmount = Math.round(Number(gross_amount));

      if (
        !Number.isFinite(expectedGrossAmount) ||
        !Number.isFinite(receivedGrossAmount) ||
        receivedGrossAmount !== expectedGrossAmount
      ) {
        await t.rollback();
        return res.status(400).json({
          sukses: false,
          pesan: 'Nominal notifikasi Midtrans tidak sesuai dengan total biaya pemesanan.'
        });
      }

      await applyMidtransStatus({
        pembayaran,
        pemesanan,
        payload,
        transaction: t
      });

      await t.commit();

      // Selalu 200 untuk notifikasi valid agar Midtrans tidak mengulang tanpa henti.
      return res.status(200).json({
        sukses: true,
        pesan: 'Notifikasi pembayaran Midtrans berhasil diproses.'
      });
    } catch (error) {
      await t.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error saat memproses notifikasi Midtrans:', error.message);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat memproses notifikasi Midtrans.'
    });
  }
};

const sinkronMidtrans = async (req, res) => {
  try {
    const { pemesananId } = req.params;

    const pemesanan = await Pemesanan.findOne({
      where: {
        id: pemesananId,
        user_id: req.user.id
      }
    });

    if (!pemesanan) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Pemesanan tidak ditemukan.'
      });
    }

    const pembayaran = await Pembayaran.findOne({
      where: { pemesanan_id: pemesanan.id }
    });

    if (!pembayaran || !pembayaran.midtrans_order_id) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Belum ada transaksi Midtrans yang dapat disinkronkan untuk pemesanan ini.'
      });
    }

    // 1. Ambil status terbaru langsung dari Midtrans (cadangan jika notifikasi terlambat).
    let statusResponse;
    try {
      statusResponse = await getSnapClient().transaction.status(
        pembayaran.midtrans_order_id
      );
    } catch (error) {
      const apiResponse = error.ApiResponse || {};
      const isNotFound =
        Number(error.httpStatusCode) === 404 ||
        String(apiResponse.status_code) === '404';

      if (!isNotFound) {
        throw error;
      }

      // Transaksi Snap belum terdaftar di Core API karena pelanggan belum
      // memilih metode pembayaran. Bentuk respons disamakan dengan sinkron sukses.
      return res.status(200).json({
        sukses: true,
        pesan: 'Transaksi Midtrans belum dibuat karena pelanggan belum memilih metode pembayaran.',
        data: {
          status_pembayaran: pembayaran.status_pembayaran,
          midtrans_status: pembayaran.midtrans_status || 'pending'
        }
      });
    }

    const expectedGrossAmount = Math.round(Number(pemesanan.total_biaya));
    const receivedGrossAmount = Math.round(Number(statusResponse.gross_amount));

    if (
      !Number.isFinite(expectedGrossAmount) ||
      !Number.isFinite(receivedGrossAmount) ||
      receivedGrossAmount !== expectedGrossAmount
    ) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Nominal transaksi Midtrans tidak sesuai dengan total biaya pemesanan.'
      });
    }

    const t = await sequelize.transaction();

    try {
      const lockedPembayaran = await Pembayaran.findByPk(pembayaran.id, {
        transaction: t,
        lock: t.LOCK.UPDATE
      });
      const lockedPemesanan = await Pemesanan.findByPk(pemesanan.id, {
        transaction: t,
        lock: t.LOCK.UPDATE
      });

      if (!lockedPembayaran || !lockedPemesanan) {
        await t.rollback();
        return res.status(404).json({
          sukses: false,
          pesan: 'Data pembayaran atau pemesanan tidak ditemukan.'
        });
      }

      await applyMidtransStatus({
        pembayaran: lockedPembayaran,
        pemesanan: lockedPemesanan,
        payload: statusResponse,
        transaction: t
      });

      await t.commit();

      return res.status(200).json({
        sukses: true,
        pesan: 'Status pembayaran Midtrans berhasil disinkronkan.',
        data: {
          status_pembayaran: lockedPembayaran.status_pembayaran,
          midtrans_status: lockedPembayaran.midtrans_status
        }
      });
    } catch (error) {
      await t.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error saat sinkronisasi status Midtrans:', error.message);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat sinkronisasi status Midtrans.'
    });
  }
};

module.exports = {
  uploadBukti,
  getBukti,
  verifikasiPembayaran,
  createMidtransTransaction,
  midtransNotifikasi,
  sinkronMidtrans
};
