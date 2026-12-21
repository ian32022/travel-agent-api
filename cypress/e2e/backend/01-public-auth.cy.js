import { API_ROOT, API_URL, PAKET, USERS } from '../../support/constants';
import { uniqueEmail } from '../../support/utils';

const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe('Back End - Endpoint Publik dan Autentikasi', () => {
  beforeEach(() => {
    cy.visitBlank();
  });

  it('BE-01 - GET / mengembalikan status 200 dan pesan API aktif', () => {
    cy.apiRequest({ method: 'GET', url: `${API_ROOT}/` }).then((response) => {
      expect(response.status).to.eq(200);
      expect(response.body).to.have.property('sukses', true);
      expect(response.body.pesan).to.include('API Website Travel Agent');
      expect(response.body.pesan).to.include('aktif');
    });
  });

  it('BE-02 - GET /api/kategori mengembalikan daftar kategori', () => {
    cy.apiRequest({ method: 'GET', url: `${API_URL}/kategori` }).then((response) => {
      expect(response.status).to.eq(200);
      expect(response.body.sukses).to.eq(true);
      expect(response.body.data).to.be.an('array').and.have.length.at.least(2);

      const kategori = response.body.data.find((item) => item.nama === 'Cypress Kategori Wisata');
      expect(kategori, 'kategori seed Cypress').to.exist;
      expect(kategori).to.include.keys('id', 'nama');
    });
  });

  it('BE-03 - GET /api/paket mengembalikan daftar paket beserta filter kategori', () => {
    cy.getPackageByName(PAKET.kopi).then((paket) => {
      cy.apiRequest({ method: 'GET', url: `${API_URL}/paket` }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.sukses).to.eq(true);
        expect(response.body.data).to.be.an('array').and.have.length.at.least(5);

        const item = response.body.data.find((row) => row.nama === PAKET.kopi);
        expect(item, 'paket Cypress Paket Kopi').to.exist;
        expect(item).to.include.keys('id', 'nama', 'harga', 'tersedia', 'kategori');
        expect(item.kategori).to.include.keys('id', 'nama');

        cy.apiRequest({
          method: 'GET',
          url: `${API_URL}/paket?kategoriId=${paket.kategori_id}`
        }).then((filtered) => {
          expect(filtered.status).to.eq(200);
          expect(filtered.body.data).to.be.an('array');
          filtered.body.data.forEach((row) => {
            expect(Number(row.kategori_id)).to.eq(Number(paket.kategori_id));
          });
        });
      });
    });
  });

  it('BE-04 - GET /api/paket/:id mengembalikan detail dan 404 untuk id tidak ada', () => {
    cy.getPackageByName(PAKET.kopi).then((paket) => {
      cy.apiRequest({ method: 'GET', url: `${API_URL}/paket/${paket.id}` }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.sukses).to.eq(true);
        expect(response.body.data.id).to.eq(paket.id);
        expect(response.body.data.nama).to.eq(PAKET.kopi);
        expect(response.body.data.kategori).to.include.keys('id', 'nama');

        cy.apiRequest({ method: 'GET', url: `${API_URL}/paket/999999` }).then((notFound) => {
          expect(notFound.status).to.eq(404);
          expect(notFound.body.sukses).to.eq(false);
          expect(notFound.body.pesan).to.include('Paket tidak ditemukan');
        });
      });
    });
  });

  it('BE-05 - GET /api/metode-pembayaran mengembalikan metode Midtrans', () => {
    cy.apiRequest({ method: 'GET', url: `${API_URL}/metode-pembayaran` }).then((response) => {
      expect(response.status).to.eq(200);
      expect(response.body.sukses).to.eq(true);
      expect(response.body.data).to.be.an('array').and.have.length.at.least(1);

      const midtrans = response.body.data.find((item) => item.kode === 'MIDTRANS');
      expect(midtrans, 'metode MIDTRANS').to.exist;
      expect(midtrans).to.include.keys('kode', 'nama', 'instruksi');
    });
  });

  it('BE-06 - Route dan method yang tidak didukung mengembalikan 404/405', () => {
    cy.getPackageByName(PAKET.kopi).then((paket) => {
      cy.apiRequest({ method: 'PUT', url: `${API_URL}/paket/${paket.id}` }).then((response) => {
        expect(response.status).to.be.oneOf([404, 405]);
      });

      cy.apiRequest({ method: 'DELETE', url: `${API_URL}/paket/${paket.id}` }).then((response) => {
        expect(response.status).to.be.oneOf([404, 405]);
        expect(response.body.sukses).to.eq(false);
      });

      cy.apiRequest({ method: 'GET', url: `${API_URL}/endpoint-tidak-ada` }).then((response) => {
        expect(response.status).to.eq(404);
        expect(response.body.sukses).to.eq(false);
        expect(response.body.pesan).to.include('Endpoint tidak ditemukan');
      });
    });
  });

  it('BE-07 - POST /api/auth/register membuat akun PELANGGAN baru', () => {
    const email = uniqueEmail('registrasi');

    cy.apiRequest({
      method: 'POST',
      url: `${API_URL}/auth/register`,
      body: {
        nama_lengkap: 'Registrasi Cypress',
        email,
        no_telepon: '081355550001',
        password: 'PasswordBaru123!',
        role: 'ADMIN'
      }
    }).then((response) => {
      expect(response.status).to.eq(201);
      expect(response.body.sukses).to.eq(true);
      expect(response.body.data.email).to.eq(email);
      expect(response.body.data.role).to.eq('PELANGGAN');
      expect(response.body.data).to.not.have.property('password_hash');
    });
  });

  it('BE-08 - Registrasi dengan email duplikat ditolak 400', () => {
    cy.apiRequest({
      method: 'POST',
      url: `${API_URL}/auth/register`,
      body: {
        nama_lengkap: 'Duplikat Cypress',
        email: USERS.pelanggan.email,
        no_telepon: '081355550002',
        password: 'PasswordBaru123!'
      }
    }).then((response) => {
      expect(response.status).to.eq(400);
      expect(response.body.sukses).to.eq(false);
      expect(response.body.pesan).to.include('Email sudah terdaftar');
    });
  });

  it('BE-09 - Registrasi dengan payload tidak valid mengembalikan 400', () => {
    cy.apiRequest({
      method: 'POST',
      url: `${API_URL}/auth/register`,
      body: {
        email: uniqueEmail('tanpa-nama'),
        no_telepon: '081355550003',
        password: 'PasswordBaru123!'
      }
    }).then((response) => {
      expect(response.status).to.eq(400);
      expect(response.body.pesan).to.include('Nama lengkap wajib diisi');
    });

    cy.apiRequest({
      method: 'POST',
      url: `${API_URL}/auth/register`,
      body: {
        nama_lengkap: 'Email Salah',
        email: 'bukan-email',
        no_telepon: '081355550004',
        password: 'PasswordBaru123!'
      }
    }).then((response) => {
      expect(response.status).to.eq(400);
      expect(response.body.pesan).to.include('Format email tidak valid');
    });

    cy.apiRequest({
      method: 'POST',
      url: `${API_URL}/auth/register`,
      body: {
        nama_lengkap: 'Password Pendek',
        email: uniqueEmail('pendek'),
        no_telepon: '081355550005',
        password: '123'
      }
    }).then((response) => {
      expect(response.status).to.eq(400);
      expect(response.body.pesan).to.include('Kata sandi minimal 8 karakter');
    });
  });

  it('BE-10 - POST /api/auth/login valid mengembalikan token yang dapat dipakai', () => {
    cy.apiRequest({
      method: 'POST',
      url: `${API_URL}/auth/login`,
      body: { email: USERS.pelanggan.email, password: USERS.pelanggan.password }
    }).then((response) => {
      expect(response.status).to.eq(200);
      expect(response.body.sukses).to.eq(true);
      expect(response.body.data.token).to.be.a('string').and.have.length.greaterThan(20);
      expect(response.body.data.role).to.eq('PELANGGAN');
      expect(response.body.data.user.email).to.eq(USERS.pelanggan.email);

      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemesanan/saya`,
        headers: auth(response.body.data.token)
      }).then((protectedResponse) => {
        expect(protectedResponse.status).to.eq(200);
        expect(protectedResponse.body.sukses).to.eq(true);
      });
    });
  });

  it('BE-11 - Login dengan kredensial/format salah mengembalikan 400/401', () => {
    cy.apiRequest({
      method: 'POST',
      url: `${API_URL}/auth/login`,
      body: { email: USERS.pelanggan.email, password: 'PasswordSalah123!' }
    }).then((response) => {
      expect(response.status).to.eq(401);
      expect(response.body.pesan).to.include('Email atau kata sandi salah');
    });

    cy.apiRequest({
      method: 'POST',
      url: `${API_URL}/auth/login`,
      body: { email: 'bukan-email', password: 'Password123!' }
    }).then((response) => {
      expect(response.status).to.eq(400);
      expect(response.body.pesan).to.include('Format email tidak valid');
    });

    cy.apiRequest({
      method: 'POST',
      url: `${API_URL}/auth/login`,
      body: { email: USERS.pelanggan.email }
    }).then((response) => {
      expect(response.status).to.eq(400);
      expect(response.body.pesan).to.include('Kata sandi wajib diisi');
    });
  });

  it('BE-12 - PUT /api/auth/login tidak didukung (404/405)', () => {
    cy.apiRequest({ method: 'PUT', url: `${API_URL}/auth/login` }).then((response) => {
      expect(response.status).to.be.oneOf([404, 405]);
      expect(response.body.sukses).to.eq(false);
    });
  });
});
