const crypto = require('crypto');
const { isValidTestDatabaseName } = require('../../config/database');
const { midtransNotifikasi } = require('../../controllers/pembayaranController');

const computeSignature = (orderId, statusCode, grossAmount, secretKey) =>
  crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${secretKey}`)
    .digest('hex');

const createMockRes = () => {
  const res = {};
  res.statusCode = 200;
  res.body = null;
  res.status = jest.fn((code) => {
    res.statusCode = code;
    return res;
  });
  res.json = jest.fn((data) => {
    res.body = data;
    return res;
  });
  return res;
};

describe('Unit: Perhitungan Signature Midtrans & Guard Database Tes', () => {
  test('Menghasilkan hash SHA-512 hex 128 karakter yang deterministik', () => {
    const sig1 = computeSignature(
      'TRV-20261209-AB12-1',
      '200',
      '100000.00',
      'SB-Mid-server-secret'
    );
    const sig2 = computeSignature(
      'TRV-20261209-AB12-1',
      '200',
      '100000.00',
      'SB-Mid-server-secret'
    );

    expect(sig1).toHaveLength(128);
    expect(sig1).toMatch(/^[0-9a-f]{128}$/);
    expect(sig1).toBe(sig2);
  });

  test('Signature berbeda jika gross_amount atau secret berubah', () => {
    const baseSig = computeSignature(
      'TRV-20261209-AB12-1',
      '200',
      '100000.00',
      'SB-Mid-server-secret'
    );
    const tamperedAmountSig = computeSignature(
      'TRV-20261209-AB12-1',
      '200',
      '1000.00',
      'SB-Mid-server-secret'
    );
    const wrongSecretSig = computeSignature(
      'TRV-20261209-AB12-1',
      '200',
      '100000.00',
      'wrong-secret'
    );

    expect(tamperedAmountSig).not.toBe(baseSig);
    expect(wrongSecretSig).not.toBe(baseSig);
  });

  test('midtransNotifikasi mengembalikan 400 jika payload tidak lengkap', async () => {
    const req = { body: { order_id: 'TRV-20261209-AB12-1' } };
    const res = createMockRes();

    await midtransNotifikasi(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.body).toEqual({
      sukses: false,
      pesan: 'Payload notifikasi Midtrans tidak lengkap.'
    });
  });

  test('midtransNotifikasi menolak signature yang tidak cocok dengan 403', async () => {
    const req = {
      body: {
        order_id: 'TRV-20261209-AB12-1',
        status_code: '200',
        gross_amount: '100000.00',
        signature_key: '0'.repeat(128),
        transaction_status: 'settlement'
      }
    };
    const res = createMockRes();

    await midtransNotifikasi(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.body).toEqual({
      sukses: false,
      pesan: 'Signature notifikasi Midtrans tidak valid.'
    });
  });

  test('Guard database tes menolak nama database produksi atau non-test', () => {
    expect(isValidTestDatabaseName('travel_agent')).toBe(false);
    expect(isValidTestDatabaseName('')).toBe(false);
    expect(isValidTestDatabaseName('production_db')).toBe(false);
    expect(isValidTestDatabaseName('travel_agent_test')).toBe(true);
    expect(isValidTestDatabaseName('custom_test_db')).toBe(true);
  });
});
