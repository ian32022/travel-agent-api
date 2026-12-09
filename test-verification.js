const http = require('http');
const { app, startServer } = require('./server');
const { sequelize } = require('./config/database');

const request = (server, options, postData) => {
  return new Promise((resolve, reject) => {
    const port = server.address().port;
    const reqOptions = {
      hostname: '127.0.0.1',
      port: port,
      path: options.path,
      method: options.method,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, rawBody: data });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (postData) {
      req.write(JSON.stringify(postData));
    }
    req.end();
  });
};

async function runTests() {
  console.log('=== MEMULAI VERIFIKASI SISTEM TRAVEL AGENT API ===\n');

  let server;
  let exitCode = 0;

  try {
    server = await startServer();

    // 1. Uji Register Pengguna Baru (PELANGGAN)
    console.log('1. Menguji POST /api/auth/register...');
    const registerData = {
      nama_lengkap: 'Budi Santoso',
      email: `budi.santoso_${Date.now()}@example.com`,
      no_telepon: '081298765432',
      password: 'password123'
    };

    const registerRes = await request(server, { path: '/api/auth/register', method: 'POST' }, registerData);
    console.log(`Status Register: ${registerRes.status}`);
    console.log('Response Register:', JSON.stringify(registerRes.body, null, 2));

    if (registerRes.status !== 201 || !registerRes.body.sukses || registerRes.body.data.role !== 'PELANGGAN') {
      throw new Error('Verifikasi 1 Gagal: Register tidak mengembalikan 201 atau role bukan PELANGGAN');
    }
    console.log('-> Berhasil: Akun pelanggan terdaftar dengan role PELANGGAN.\n');

    // 2. Uji Login Pengguna (PELANGGAN)
    console.log('2. Menguji POST /api/auth/login (Pelanggan)...');
    const loginData = {
      email: registerData.email,
      password: registerData.password
    };

    const loginRes = await request(server, { path: '/api/auth/login', method: 'POST' }, loginData);
    console.log(`Status Login: ${loginRes.status}`);
    console.log('Response Login:', JSON.stringify(loginRes.body, null, 2));

    if (loginRes.status !== 200 || !loginRes.body.sukses || !loginRes.body.data.token) {
      throw new Error('Verifikasi 2 Gagal: Login gagal menghasilkan JWT');
    }
    const customerToken = loginRes.body.data.token;
    console.log('-> Berhasil: Pelanggan berhasil login dan mendapatkan JWT.\n');

    // 3. Uji GET /api/paket (Harus mengembalikan paket)
    console.log('3. Menguji GET /api/paket dan GET /api/kategori (Publik tanpa login)...');
    const getKategoriRes = await request(server, { path: '/api/kategori', method: 'GET' });
    console.log(`Status GET /api/kategori: ${getKategoriRes.status}, jumlah kategori: ${getKategoriRes.body.data.length}`);

    const getPaketRes = await request(server, { path: '/api/paket', method: 'GET' });
    console.log(`Status GET /api/paket: ${getPaketRes.status}`);
    const paketCount = getPaketRes.body.data ? getPaketRes.body.data.length : 0;
    console.log(`Jumlah paket yang diterima: ${paketCount}`);
    console.log('Daftar nama paket:', getPaketRes.body.data.map(p => `${p.nama} (Rp ${p.harga})`));

    const getEduPaketRes = await request(server, { path: '/api/paket?kategoriId=2', method: 'GET' });
    console.log(`Status GET /api/paket?kategoriId=2: ${getEduPaketRes.status}, jumlah paket: ${getEduPaketRes.body.data.length}`);

    const getDetailPaketRes = await request(server, { path: '/api/paket/1', method: 'GET' });
    console.log(`Status GET /api/paket/1: ${getDetailPaketRes.status}, nama: ${getDetailPaketRes.body.data.nama}`);

    // 4. Uji Login ADMIN & Tambah Paket (POST /api/admin/paket)
    console.log('4. Menguji Login ADMIN dan POST /api/admin/paket...');
    const adminLoginData = {
      email: 'admin@sahabatwisata.com',
      password: 'PasswordAdmin123!'
    };
    const adminLoginRes = await request(server, { path: '/api/auth/login', method: 'POST' }, adminLoginData);
    console.log(`Status Login Admin: ${adminLoginRes.status}`);
    if (adminLoginRes.status !== 200 || adminLoginRes.body.data.role !== 'ADMIN') {
      throw new Error('Verifikasi 4 Gagal: Gagal login sebagai ADMIN');
    }
    const adminToken = adminLoginRes.body.data.token;
    console.log('-> Berhasil: Admin berhasil login.');

    const newPaketData = {
      kategori_id: 1, // MICE
      nama: 'Paket Corporate Gathering Premium',
      deskripsi: 'Paket outbound dan gathering perusahaan lengkap dengan MC dan team building.',
      harga: 150000,
      satuan: 'per orang',
      fasilitas: 'Konsumsi, merchandise, instruktur outbound, dokumentasi foto & video',
      tersedia: true
    };
    const createPaketRes = await request(server, {
      path: '/api/admin/paket',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    }, newPaketData);

    console.log(`Status Tambah Paket: ${createPaketRes.status}`);
    console.log('Response Tambah Paket:', JSON.stringify(createPaketRes.body, null, 2));

    if (createPaketRes.status !== 201 || !createPaketRes.body.sukses) {
      throw new Error('Verifikasi 4 Gagal: Gagal menambahkan paket sebagai ADMIN');
    }
    const createdPaketId = createPaketRes.body.data.id;
    console.log('-> Berhasil: Paket baru berhasil ditambahkan oleh ADMIN.\n');

    // 5. Uji Otorisasi: Pelanggan mencoba endpoint Admin (harus ditolak 403)
    console.log('5. Menguji Otorisasi: Pelanggan mengakses POST /api/admin/paket...');
    const unauthorizedRes = await request(server, {
      path: '/api/admin/paket',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${customerToken}`
      }
    }, newPaketData);

    console.log(`Status Akses Ilegal: ${unauthorizedRes.status}`);
    console.log('Response Akses Ilegal:', JSON.stringify(unauthorizedRes.body, null, 2));

    if (unauthorizedRes.status !== 403 || unauthorizedRes.body.sukses !== false) {
      throw new Error('Verifikasi 5 Gagal: Pelanggan tidak ditolak dengan status 403');
    }
    console.log('-> Berhasil: Pelanggan yang mengakses endpoint admin ditolak dengan kode 403 Forbidden.\n');

    // 6. Uji Tambahan: Update Paket oleh Admin (POST /api/admin/paket/:id/update)
    console.log(`6. Menguji Update Paket oleh Admin (POST /api/admin/paket/${createdPaketId}/update)...`);
    const updatePaketData = {
      nama: 'Paket Corporate Gathering Premium (Update)',
      deskripsi: 'Paket outbound dan gathering perusahaan lengkap dengan gala dinner.',
      harga: 175000,
      fasilitas: 'Konsumsi, merchandise, instruktur outbound, dokumentasi, live music',
      tersedia: true
    };
    const updatePaketRes = await request(server, {
      path: `/api/admin/paket/${createdPaketId}/update`,
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    }, updatePaketData);

    console.log(`Status Update Paket: ${updatePaketRes.status}`);
    console.log('Response Update Paket:', JSON.stringify(updatePaketRes.body, null, 2));

    if (updatePaketRes.status !== 200 || !updatePaketRes.body.sukses) {
      throw new Error('Verifikasi 6 Gagal: Update paket gagal');
    }
    console.log('-> Berhasil: Update paket oleh admin berhasil.\n');

    console.log('==================================================');
    console.log('SEMUA KRITERIA VERIFIKASI BERHASIL DILALUI DENGAN SUKSES!');
    console.log('==================================================');
  } catch (err) {
    console.error('\nGAGAL DALAM VERIFIKASI:', err.message);
    exitCode = 1;
  } finally {
    if (server) {
      server.close();
    }
    await sequelize.close();
    process.exit(exitCode);
  }
}

runTests();
