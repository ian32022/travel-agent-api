import { USERS } from '../../support/constants';
import { uniqueEmail } from '../../support/utils';

const bukaModalAuth = () => {
  cy.visit('/');
  cy.contains('button', 'Masuk / Daftar').click();
  cy.contains('h3', 'Masuk ke Akun Pelanggan').should('be.visible');
};

const matikanValidasiNative = () => {
  cy.get('form')
    .first()
    .then(($form) => {
      $form[0].noValidate = true;
    });
};

describe('Front End - Autentikasi dan Navigasi Akun', () => {
  it('FE-10 - Tombol Masuk / Daftar membuka modal autentikasi dengan dua tab', () => {
    bukaModalAuth();

    cy.contains('button', 'Masuk').should('be.visible');
    cy.contains('button', 'Daftar Akun').should('be.visible');
    cy.get('#login-email').should('be.visible');
    cy.get('#login-password').should('be.visible');
    cy.contains('button', 'Masuk Sekarang').should('be.visible');
  });

  it('FE-11 - Login dengan form kosong ditolak oleh validasi aplikasi', () => {
    bukaModalAuth();
    matikanValidasiNative();

    cy.contains('button', 'Masuk Sekarang').click();

    cy.contains('Email dan kata sandi wajib diisi.').should('be.visible');
    cy.contains('h3', 'Masuk ke Akun Pelanggan').should('be.visible');
  });

  it('FE-12 - Login dengan format email salah ditolak oleh server', () => {
    bukaModalAuth();
    cy.get('#login-email').type('bukan-email');
    cy.get('#login-password').type('Password123!');
    matikanValidasiNative();

    cy.contains('button', 'Masuk Sekarang').click();

    cy.contains('Format email tidak valid.').should('be.visible');
    cy.contains('h3', 'Masuk ke Akun Pelanggan').should('be.visible');
  });

  it('FE-13 - Login dengan kata sandi salah menampilkan pesan error 401', () => {
    bukaModalAuth();
    cy.get('#login-email').type(USERS.pelanggan.email);
    cy.get('#login-password').type('KataSandiSalah123!');

    cy.contains('button', 'Masuk Sekarang').click();

    cy.contains('Email atau kata sandi salah.', { timeout: 15000 }).should('be.visible');
    cy.contains('h3', 'Masuk ke Akun Pelanggan').should('be.visible');
  });

  it('FE-14 - Login pelanggan valid berhasil dan navbar menampilkan identitas pengguna', () => {
    bukaModalAuth();
    cy.get('#login-email').type(USERS.pelanggan.email);
    cy.get('#login-password').type(USERS.pelanggan.password);

    cy.contains('button', 'Masuk Sekarang').click();

    cy.contains('h3', 'Masuk ke Akun Pelanggan').should('not.exist');
    cy.contains('Pelanggan Cypress', { timeout: 15000 }).should('be.visible');
    cy.contains('a', 'Histori Pesanan').should('be.visible');
    cy.contains('button', 'Keluar').should('be.visible');

    cy.window().then((win) => {
      expect(win.localStorage.getItem('token'), 'token tersimpan').to.be.a('string');
      const user = JSON.parse(win.localStorage.getItem('user'));
      expect(user.role).to.eq('PELANGGAN');
    });
  });

  it('FE-15 - Registrasi tanpa nama lengkap ditolak oleh validasi aplikasi', () => {
    bukaModalAuth();
    cy.contains('button', 'Daftar Akun').click();
    cy.contains('h3', 'Daftar Akun Baru').should('be.visible');
    matikanValidasiNative();

    cy.contains('button', 'Daftar & Lanjutkan').click();

    cy.contains('Nama lengkap wajib diisi.').should('be.visible');
  });

  it('FE-16 - Registrasi dengan format email salah ditolak oleh validasi aplikasi', () => {
    bukaModalAuth();
    cy.contains('button', 'Daftar Akun').click();

    cy.get('#reg-name').type('Pengguna Email Salah');
    cy.get('#reg-email').type('bukan-email');
    cy.get('#reg-phone').type('081399998887');
    cy.get('#reg-pass').type('Password123!');
    matikanValidasiNative();

    cy.contains('button', 'Daftar & Lanjutkan').click();

    cy.contains('Format email tidak valid.').should('be.visible');
    cy.contains('h3', 'Daftar Akun Baru').should('be.visible');
  });

  it('FE-17 - Registrasi dengan kata sandi kurang dari 8 karakter ditolak', () => {
    bukaModalAuth();
    cy.contains('button', 'Daftar Akun').click();

    cy.get('#reg-name').type('Pengguna Password Pendek');
    cy.get('#reg-email').type(uniqueEmail('pendek'));
    cy.get('#reg-phone').type('081399998886');
    cy.get('#reg-pass').type('123');
    matikanValidasiNative();

    cy.contains('button', 'Daftar & Lanjutkan').click();

    cy.contains('Kata sandi minimal harus 8 karakter.').should('be.visible');
    cy.contains('h3', 'Daftar Akun Baru').should('be.visible');
  });

  it('FE-18 - Registrasi dengan data valid berhasil dan langsung login', () => {
    const email = uniqueEmail('baru');

    bukaModalAuth();
    cy.contains('button', 'Daftar Akun').click();

    cy.get('#reg-name').type('Pengguna Cypress Baru');
    cy.get('#reg-email').type(email);
    cy.get('#reg-phone').type('081399998885');
    cy.get('#reg-pass').type('PasswordBaru123!');

    cy.contains('button', 'Daftar & Lanjutkan').click();

    cy.contains('h3', 'Daftar Akun Baru').should('not.exist');
    cy.contains('Pengguna Cypress Baru', { timeout: 20000 }).should('be.visible');
    cy.window().then((win) => {
      expect(win.localStorage.getItem('token'), 'token setelah registrasi').to.be.a('string');
    });
  });

  it('FE-19 - Logout menghapus sesi dan mengembalikan tombol masuk', () => {
    cy.loginViaApi(USERS.pelanggan.email, USERS.pelanggan.password, '/');
    cy.contains('Pelanggan Cypress', { timeout: 15000 }).should('be.visible');

    cy.contains('button', 'Keluar').click();

    cy.contains('button', 'Masuk / Daftar').should('be.visible');
    cy.window().then((win) => {
      expect(win.localStorage.getItem('token')).to.be.null;
      expect(win.localStorage.getItem('user')).to.be.null;
    });
  });

  it('FE-20 - Login staf ADMIN berhasil diarahkan ke dashboard admin', () => {
    cy.visit('/staf/login');
    cy.get('#staf-email').type(USERS.admin.email);
    cy.get('#staf-pass').type(USERS.admin.password);

    cy.contains('button', 'Masuk Portal Staf').click();

    cy.location('pathname', { timeout: 20000 }).should('eq', '/admin');
    cy.contains('Ringkasan Operasional', { timeout: 20000 }).should('be.visible');
    cy.contains('Pembayaran Menunggu Verifikasi').should('be.visible');
  });

  it('FE-21 - Portal staf menolak akun pelanggan', () => {
    cy.visit('/staf/login');
    cy.get('#staf-email').type(USERS.pelanggan.email);
    cy.get('#staf-pass').type(USERS.pelanggan.password);

    cy.contains('button', 'Masuk Portal Staf').click();

    cy.contains('Akun pelanggan tidak diizinkan masuk ke portal staf.', {
      timeout: 15000
    }).should('be.visible');
    cy.location('pathname').should('eq', '/staf/login');
    cy.window().then((win) => {
      expect(win.localStorage.getItem('token')).to.be.null;
    });
  });

  it('FE-22 - Pelanggan yang login tidak dapat membuka area admin', () => {
    cy.loginViaApi(USERS.pelanggan.email, USERS.pelanggan.password, '/admin');

    cy.location('pathname', { timeout: 15000 }).should('eq', '/');
    cy.contains('h1', 'Semua kebutuhan perjalanan Anda ada di sini').should('be.visible');
    cy.contains('Ringkasan Operasional').should('not.exist');
  });
});
