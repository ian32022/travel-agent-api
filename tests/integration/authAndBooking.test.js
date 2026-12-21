const request = require('supertest');
const { app } = require('../../server');
const {
  resetAndSeedTestDb,
  getRelativeDateYMD,
  closeTestDb
} = require('../helpers/testDb');

describe('Integrasi: Auth, Pemesanan, Isolasi Pelanggan, & Hak Akses Role', () => {
  let seedData;
  let adminToken;
  let pemilikToken;
  let pelanggan1Token;

  beforeAll(async () => {
    seedData = await resetAndSeedTestDb();

    const [adminRes, pemilikRes, pelangganRes] = await Promise.all([
      request(app).post('/api/auth/login').send({
        email: seedData.admin.email,
        password: 'PasswordAdmin123!'
      }),
      request(app).post('/api/auth/login').send({
        email: seedData.pemilik.email,
        password: 'PasswordPemilik123!'
      }),
      request(app).post('/api/auth/login').send({
        email: seedData.pelanggan.email,
        password: 'PasswordPelanggan123!'
      })
    ]);

    adminToken = adminRes.body.data.token;
    pemilikToken = pemilikRes.body.data.token;
    pelanggan1Token = pelangganRes.body.data.token;
  });

  afterAll(async () => {
    await closeTestDb();
  });

  test('Register selalu membuat akun PELANGGAN, menolak duplikat, dan login mengembalikan JWT + role', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      nama_lengkap: 'Pelanggan Baru',
      email: 'baru@example.com',
      no_telepon: '081299998888',
      password: 'Password123!',
      role: 'ADMIN' // Tidak boleh mengubah role menjadi ADMIN
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.sukses).toBe(true);
    expect(regRes.body.data.role).toBe('PELANGGAN');

    const dupRes = await request(app).post('/api/auth/register').send({
      nama_lengkap: 'Duplikat',
      email: 'baru@example.com',
      no_telepon: '081299998889',
      password: 'Password123!'
    });
    expect(dupRes.status).toBe(400);
    expect(dupRes.body.sukses).toBe(false);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'baru@example.com',
      password: 'Password123!'
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.role).toBe('PELANGGAN');
    expect(loginRes.body.data.token).toBeTruthy();

    const badLoginRes = await request(app).post('/api/auth/login').send({
      email: 'baru@example.com',
      password: 'PasswordSalah123!'
    });
    expect(badLoginRes.status).toBe(401);
  });

  test('Buat pemesanan menghitung total_biaya di server dan menolak tanggal lampau', async () => {
    const pastRes = await request(app)
      .post('/api/pemesanan')
      .set('Authorization', `Bearer ${pelanggan1Token}`)
      .send({
        paket_id: seedData.paket.id,
        jumlah_peserta: 4,
        tanggal_kegiatan: getRelativeDateYMD(-1),
        metode_pembayaran: 'MIDTRANS'
      });

    expect(pastRes.status).toBe(400);
    expect(pastRes.body.sukses).toBe(false);

    const createRes = await request(app)
      .post('/api/pemesanan')
      .set('Authorization', `Bearer ${pelanggan1Token}`)
      .send({
        paket_id: seedData.paket.id,
        jumlah_peserta: 5,
        tanggal_kegiatan: getRelativeDateYMD(7),
        catatan: 'Uji total server',
        metode_pembayaran: 'MIDTRANS',
        total_biaya: 1 // Harus diabaikan server
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.sukses).toBe(true);
    expect(Number(createRes.body.data.total_biaya)).toBe(100000); // 20000 x 5
    expect(createRes.body.data.kode).toMatch(/^TRV-\d{8}-[0-9A-F]{4}$/);
    expect(createRes.body.data.status_booking).toBe('MENUNGGU');
    expect(createRes.body.data.pembayaran.status_pembayaran).toBe('BELUM_BAYAR');
  });

  test('Isolasi antar pelanggan mengembalikan 404 saat mengakses pesanan milik orang lain', async () => {
    // Pelanggan 1 membuat pemesanan
    const orderRes = await request(app)
      .post('/api/pemesanan')
      .set('Authorization', `Bearer ${pelanggan1Token}`)
      .send({
        paket_id: seedData.paket.id,
        jumlah_peserta: 2,
        tanggal_kegiatan: getRelativeDateYMD(10),
        metode_pembayaran: 'MIDTRANS'
      });
    const orderId = orderRes.body.data.id;

    // Daftarkan dan login sebagai Pelanggan 2
    await request(app).post('/api/auth/register').send({
      nama_lengkap: 'Pelanggan Dua',
      email: 'pelanggan2.test@example.com',
      no_telepon: '081377776666',
      password: 'Password123!'
    });
    const login2 = await request(app).post('/api/auth/login').send({
      email: 'pelanggan2.test@example.com',
      password: 'Password123!'
    });
    const pelanggan2Token = login2.body.data.token;

    const detailOther = await request(app)
      .get(`/api/pemesanan/${orderId}`)
      .set('Authorization', `Bearer ${pelanggan2Token}`);
    expect(detailOther.status).toBe(404);

    const midtransOther = await request(app)
      .post(`/api/pembayaran/${orderId}/midtrans`)
      .set('Authorization', `Bearer ${pelanggan2Token}`);
    expect(midtransOther.status).toBe(404);

    const syncOther = await request(app)
      .post(`/api/pembayaran/${orderId}/midtrans/sinkron`)
      .set('Authorization', `Bearer ${pelanggan2Token}`);
    expect(syncOther.status).toBe(404);
  });

  test('Hak akses role ADMIN, PEMILIK, dan PELANGGAN ditegakkan (403)', async () => {
    // PELANGGAN ditolak pada endpoint staf & pemilik
    const pelAdmin = await request(app)
      .get('/api/admin/booking')
      .set('Authorization', `Bearer ${pelanggan1Token}`);
    expect(pelAdmin.status).toBe(403);

    const pelRiwayat = await request(app)
      .get('/api/riwayat')
      .set('Authorization', `Bearer ${pelanggan1Token}`);
    expect(pelRiwayat.status).toBe(403);

    const pelStat = await request(app)
      .get('/api/pemilik/statistik')
      .set('Authorization', `Bearer ${pelanggan1Token}`);
    expect(pelStat.status).toBe(403);

    // ADMIN ditolak pada endpoint pemilik & endpoint pelanggan
    const adminStat = await request(app)
      .get('/api/pemilik/statistik')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminStat.status).toBe(403);

    const adminOrder = await request(app)
      .post('/api/pemesanan')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        paket_id: seedData.paket.id,
        jumlah_peserta: 1,
        tanggal_kegiatan: getRelativeDateYMD(5),
        metode_pembayaran: 'MIDTRANS'
      });
    expect(adminOrder.status).toBe(403);

    // PEMILIK boleh membaca booking & riwayat, namun ditolak 403 untuk aksi tulis admin
    const pemilikRead = await request(app)
      .get('/api/admin/booking')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(pemilikRead.status).toBe(200);

    const pemilikCreatePaket = await request(app)
      .post('/api/admin/paket')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send({
        nama: 'Paket Uji',
        deskripsi: 'Deskripsi',
        harga: 10000,
        fasilitas: 'Modul',
        tersedia: true
      });
    expect(pemilikCreatePaket.status).toBe(403);

    const pemilikStatus = await request(app)
      .post('/api/admin/booking/1/status')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send({ status_booking: 'DIKONFIRMASI' });
    expect(pemilikStatus.status).toBe(403);
  });
});
