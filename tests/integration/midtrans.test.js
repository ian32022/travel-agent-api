const crypto = require('crypto');

const mockCreateTransaction = jest.fn();
const mockTransactionStatus = jest.fn();

jest.mock('midtrans-client', () => ({
  Snap: jest.fn().mockImplementation(() => ({
    createTransaction: mockCreateTransaction,
    transaction: {
      status: mockTransactionStatus
    }
  }))
}));

const request = require('supertest');
const { app } = require('../../server');
const { Pemesanan, Pembayaran } = require('../../models');
const {
  resetAndSeedTestDb,
  getRelativeDateYMD,
  closeTestDb
} = require('../helpers/testDb');

const computeSignature = (orderId, statusCode, grossAmount) =>
  crypto
    .createHash('sha512')
    .update(
      `${orderId}${statusCode}${grossAmount}${process.env.MIDTRANS_SIGNATURE_SECRET_KEY}`
    )
    .digest('hex');

describe('Integrasi: Midtrans Snap (Mocked), Notifikasi Webhook, & Sinkronisasi', () => {
  let seedData;
  let pelangganToken;
  let pemesanan;
  let snapCounter = 0;

  beforeEach(async () => {
    seedData = await resetAndSeedTestDb();
    snapCounter = 0;

    mockCreateTransaction.mockReset();
    mockTransactionStatus.mockReset();
    mockCreateTransaction.mockImplementation(async () => {
      snapCounter += 1;
      const token = `mock-snap-token-${snapCounter}`;
      return {
        token,
        redirect_url: `https://app.sandbox.midtrans.com/snap/v2/vtweb/${token}`
      };
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: seedData.pelanggan.email,
      password: 'PasswordPelanggan123!'
    });
    pelangganToken = loginRes.body.data.token;

    const orderRes = await request(app)
      .post('/api/pemesanan')
      .set('Authorization', `Bearer ${pelangganToken}`)
      .send({
        paket_id: seedData.paket.id,
        jumlah_peserta: 3,
        tanggal_kegiatan: getRelativeDateYMD(7),
        metode_pembayaran: 'MIDTRANS'
      });
    pemesanan = orderRes.body.data;
  });

  afterAll(async () => {
    await closeTestDb();
  });

  test('Membuat Snap token lalu memakai ulang token pending tanpa request jaringan', async () => {
    const firstRes = await request(app)
      .post(`/api/pembayaran/${pemesanan.id}/midtrans`)
      .set('Authorization', `Bearer ${pelangganToken}`);

    expect(firstRes.status).toBe(200);
    expect(firstRes.body.data).toEqual({
      token: 'mock-snap-token-1',
      redirect_url: 'https://app.sandbox.midtrans.com/snap/v2/vtweb/mock-snap-token-1',
      client_key: process.env.MIDTRANS_CLIENT_KEY
    });
    expect(mockCreateTransaction).toHaveBeenCalledTimes(1);
    expect(mockCreateTransaction.mock.calls[0][0].transaction_details).toEqual({
      order_id: `${pemesanan.kode}-1`,
      gross_amount: 60000
    });

    // Panggilan kedua saat masih pending harus mengembalikan token yang sama
    const secondRes = await request(app)
      .post(`/api/pembayaran/${pemesanan.id}/midtrans`)
      .set('Authorization', `Bearer ${pelangganToken}`);

    expect(secondRes.status).toBe(200);
    expect(secondRes.body.data.token).toBe('mock-snap-token-1');
    expect(mockCreateTransaction).toHaveBeenCalledTimes(1);
  });

  test('Notifikasi signature valid (settlement) mengubah status menjadi LUNAS dan booking DIKONFIRMASI', async () => {
    await request(app)
      .post(`/api/pembayaran/${pemesanan.id}/midtrans`)
      .set('Authorization', `Bearer ${pelangganToken}`);

    const orderId = `${pemesanan.kode}-1`;
    const grossAmount = '60000.00';
    const payload = {
      order_id: orderId,
      status_code: '200',
      gross_amount: grossAmount,
      signature_key: computeSignature(orderId, '200', grossAmount),
      transaction_status: 'settlement',
      transaction_id: 'tx-settlement-001',
      payment_type: 'qris',
      fraud_status: 'accept'
    };

    const notifRes = await request(app)
      .post('/api/pembayaran/midtrans/notifikasi')
      .send(payload);

    expect(notifRes.status).toBe(200);
    expect(notifRes.body.sukses).toBe(true);

    const updatedPembayaran = await Pembayaran.findOne({
      where: { pemesanan_id: pemesanan.id }
    });
    const updatedPemesanan = await Pemesanan.findByPk(pemesanan.id);

    expect(updatedPembayaran.status_pembayaran).toBe('LUNAS');
    expect(updatedPembayaran.verified_at).not.toBeNull();
    expect(updatedPembayaran.midtrans_transaction_id).toBe('tx-settlement-001');
    expect(updatedPembayaran.midtrans_payment_type).toBe('qris');
    const rawPayload =
      typeof updatedPembayaran.midtrans_raw === 'string'
        ? JSON.parse(updatedPembayaran.midtrans_raw)
        : updatedPembayaran.midtrans_raw;
    expect(rawPayload).toMatchObject({
      order_id: orderId,
      transaction_status: 'settlement'
    });
    expect(updatedPemesanan.status_booking).toBe('DIKONFIRMASI');
  });

  test('Notifikasi signature salah ditolak 403 tanpa mengubah data di database', async () => {
    await request(app)
      .post(`/api/pembayaran/${pemesanan.id}/midtrans`)
      .set('Authorization', `Bearer ${pelangganToken}`);

    const orderId = `${pemesanan.kode}-1`;
    const notifRes = await request(app)
      .post('/api/pembayaran/midtrans/notifikasi')
      .send({
        order_id: orderId,
        status_code: '200',
        gross_amount: '60000.00',
        signature_key: 'a'.repeat(128),
        transaction_status: 'settlement',
        transaction_id: 'tx-fake-001'
      });

    expect(notifRes.status).toBe(403);
    expect(notifRes.body.sukses).toBe(false);

    const pembayaran = await Pembayaran.findOne({ where: { pemesanan_id: pemesanan.id } });
    const booking = await Pemesanan.findByPk(pemesanan.id);

    expect(pembayaran.status_pembayaran).toBe('BELUM_BAYAR');
    expect(pembayaran.verified_at).toBeNull();
    expect(pembayaran.midtrans_raw).toBeNull();
    expect(booking.status_booking).toBe('MENUNGGU');
  });

  test('Notifikasi dengan gross_amount tidak cocok ditolak 400 tanpa mengubah status', async () => {
    await request(app)
      .post(`/api/pembayaran/${pemesanan.id}/midtrans`)
      .set('Authorization', `Bearer ${pelangganToken}`);

    const orderId = `${pemesanan.kode}-1`;
    const wrongAmount = '10000.00';
    const notifRes = await request(app)
      .post('/api/pembayaran/midtrans/notifikasi')
      .send({
        order_id: orderId,
        status_code: '200',
        gross_amount: wrongAmount,
        signature_key: computeSignature(orderId, '200', wrongAmount),
        transaction_status: 'settlement'
      });

    expect(notifRes.status).toBe(400);
    expect(notifRes.body.sukses).toBe(false);

    const pembayaran = await Pembayaran.findOne({ where: { pemesanan_id: pemesanan.id } });
    const booking = await Pemesanan.findByPk(pemesanan.id);
    expect(pembayaran.status_pembayaran).toBe('BELUM_BAYAR');
    expect(booking.status_booking).toBe('MENUNGGU');
  });

  test('Notifikasi ganda idempoten dan expire/deny tidak pernah menurunkan status LUNAS', async () => {
    await request(app)
      .post(`/api/pembayaran/${pemesanan.id}/midtrans`)
      .set('Authorization', `Bearer ${pelangganToken}`);

    const orderId = `${pemesanan.kode}-1`;
    const grossAmount = '60000.00';
    const settlementPayload = {
      order_id: orderId,
      status_code: '200',
      gross_amount: grossAmount,
      signature_key: computeSignature(orderId, '200', grossAmount),
      transaction_status: 'settlement',
      transaction_id: 'tx-idempoten-1',
      payment_type: 'bank_transfer',
      fraud_status: 'accept'
    };

    const firstNotif = await request(app)
      .post('/api/pembayaran/midtrans/notifikasi')
      .send(settlementPayload);
    expect(firstNotif.status).toBe(200);

    const afterFirst = await Pembayaran.findOne({ where: { pemesanan_id: pemesanan.id } });
    const firstVerifiedAt = afterFirst.verified_at.toISOString();

    // Notifikasi ganda (settlement ulang)
    const dupNotif = await request(app)
      .post('/api/pembayaran/midtrans/notifikasi')
      .send(settlementPayload);
    expect(dupNotif.status).toBe(200);

    // Notifikasi urutan terbalik / terlambat: expire & deny datang setelah LUNAS
    const expirePayload = {
      order_id: orderId,
      status_code: '202',
      gross_amount: grossAmount,
      signature_key: computeSignature(orderId, '202', grossAmount),
      transaction_status: 'expire',
      transaction_id: 'tx-idempoten-1'
    };
    const denyPayload = {
      order_id: orderId,
      status_code: '202',
      gross_amount: grossAmount,
      signature_key: computeSignature(orderId, '202', grossAmount),
      transaction_status: 'deny',
      transaction_id: 'tx-idempoten-1'
    };

    const lateExpireRes = await request(app)
      .post('/api/pembayaran/midtrans/notifikasi')
      .send(expirePayload);
    const lateDenyRes = await request(app)
      .post('/api/pembayaran/midtrans/notifikasi')
      .send(denyPayload);

    expect(lateExpireRes.status).toBe(200);
    expect(lateDenyRes.status).toBe(200);

    const finalPembayaran = await Pembayaran.findOne({ where: { pemesanan_id: pemesanan.id } });
    const finalBooking = await Pemesanan.findByPk(pemesanan.id);

    expect(finalPembayaran.status_pembayaran).toBe('LUNAS');
    expect(finalPembayaran.verified_at.toISOString()).toBe(firstVerifiedAt);
    expect(finalBooking.status_booking).toBe('DIKONFIRMASI');
  });

  test('Notifikasi expire/deny saat BELUM_BAYAR menjadi DITOLAK dan pelanggan boleh bayar ulang', async () => {
    await request(app)
      .post(`/api/pembayaran/${pemesanan.id}/midtrans`)
      .set('Authorization', `Bearer ${pelangganToken}`);

    const orderId1 = `${pemesanan.kode}-1`;
    const grossAmount = '60000.00';

    const expireRes = await request(app)
      .post('/api/pembayaran/midtrans/notifikasi')
      .send({
        order_id: orderId1,
        status_code: '202',
        gross_amount: grossAmount,
        signature_key: computeSignature(orderId1, '202', grossAmount),
        transaction_status: 'expire'
      });

    expect(expireRes.status).toBe(200);

    const afterExpire = await Pembayaran.findOne({ where: { pemesanan_id: pemesanan.id } });
    expect(afterExpire.status_pembayaran).toBe('DITOLAK');

    // Pelanggan membuat transaksi ulang -> order_id menjadi -2
    const retryRes = await request(app)
      .post(`/api/pembayaran/${pemesanan.id}/midtrans`)
      .set('Authorization', `Bearer ${pelangganToken}`);

    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.token).toBe('mock-snap-token-2');
    expect(mockCreateTransaction).toHaveBeenCalledTimes(2);
    expect(mockCreateTransaction.mock.calls[1][0].transaction_details.order_id).toBe(
      `${pemesanan.kode}-2`
    );
  });

  test('Sinkronisasi status Midtrans memanggil status API (mock) dan memperbarui ke LUNAS', async () => {
    await request(app)
      .post(`/api/pembayaran/${pemesanan.id}/midtrans`)
      .set('Authorization', `Bearer ${pelangganToken}`);

    const orderId = `${pemesanan.kode}-1`;
    mockTransactionStatus.mockResolvedValueOnce({
      order_id: orderId,
      status_code: '200',
      gross_amount: '60000.00',
      transaction_status: 'capture',
      fraud_status: 'accept',
      transaction_id: 'tx-sync-001',
      payment_type: 'credit_card'
    });

    const syncRes = await request(app)
      .post(`/api/pembayaran/${pemesanan.id}/midtrans/sinkron`)
      .set('Authorization', `Bearer ${pelangganToken}`);

    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data).toEqual({
      status_pembayaran: 'LUNAS',
      midtrans_status: 'capture'
    });
    expect(mockTransactionStatus).toHaveBeenCalledWith(orderId);

    const updatedBooking = await Pemesanan.findByPk(pemesanan.id);
    expect(updatedBooking.status_booking).toBe('DIKONFIRMASI');
  });
});
