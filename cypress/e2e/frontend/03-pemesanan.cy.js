import { PAKET, USERS } from '../../support/constants';
import { futureDate } from '../../support/utils';

const bukaFormPemesanan = (paketId) => {
  cy.loginViaApi(USERS.pelanggan.email, USERS.pelanggan.password, `/pesan/${paketId}`);
  cy.contains('h1', 'Formulir Pemesanan Paket', { timeout: 20000 }).should('be.visible');
};

describe('Front End - Pemesanan dan Histori', () => {
  it('FE-23 - Halaman pemesanan tanpa login diarahkan ke beranda dan modal login', () => {
    cy.getPackageByName(PAKET.kopi).then((paket) => {
      cy.visit(`/pesan/${paket.id}`);
    });

    cy.location('pathname', { timeout: 15000 }).should('eq', '/');
    cy.contains('h3', 'Masuk ke Akun Pelanggan', { timeout: 15000 }).should('be.visible');
  });

  it('FE-24 - Pelanggan dapat membuka formulir pemesanan dari detail paket', () => {
    cy.getPackageByName(PAKET.kopi).then((paket) => {
      cy.loginViaApi(
        USERS.pelanggan.email,
        USERS.pelanggan.password,
        `/paket/${paket.id}`
      );

      cy.contains('h1', PAKET.kopi, { timeout: 20000 }).should('be.visible');
      cy.contains('button', 'Pesan Sekarang').click();

      cy.location('pathname').should('eq', `/pesan/${paket.id}`);
      cy.contains('h1', 'Formulir Pemesanan Paket').should('be.visible');
      cy.contains(PAKET.kopi).should('be.visible');
      cy.get('#input-peserta').should('have.value', '1');
      cy.get('#input-tanggal').should('be.visible');
      cy.get('#input-catatan').should('be.visible');
      cy.contains('Midtrans').should('be.visible');
      cy.contains('Estimasi Total Biaya').should('be.visible');
      cy.contains('Rp20.000').should('be.visible');
    });
  });

  it('FE-25 - Form pemesanan menolak tanggal kegiatan yang kosong', () => {
    cy.getPackageByName(PAKET.kopi).then((paket) => {
      bukaFormPemesanan(paket.id);

      cy.get('form')
        .first()
        .then(($form) => {
          $form[0].noValidate = true;
        });

      cy.contains('button', 'Lanjutkan ke Pembayaran').click();

      cy.contains('Tanggal kegiatan wajib dipilih.').should('be.visible');
      cy.location('pathname').should('eq', `/pesan/${paket.id}`);
    });
  });

  it('FE-26 - Jumlah peserta minimal 1 dan estimasi biaya dihitung ulang', () => {
    cy.getPackageByName(PAKET.kopi).then((paket) => {
      bukaFormPemesanan(paket.id);

      cy.get('#input-peserta').should('have.attr', 'min', '1');

      // Input angka dikendalikan React; gunakan select-all agar nilai benar-benar
      // diganti, bukan ditambahkan setelah nilai lama.
      cy.get('#input-peserta').type('{selectall}0');
      cy.contains('Rp20.000').should('be.visible');
      cy.contains('1 peserta').should('be.visible');

      cy.get('#input-peserta').type('{selectall}3');
      cy.get('#input-peserta').should('have.value', '3');
      cy.contains('Rp60.000').should('be.visible');
      cy.contains('3 peserta').should('be.visible');
    });
  });

  it('FE-27 - Pemesanan valid berhasil dibuat dan diarahkan ke halaman pembayaran', () => {
    cy.getPackageByName(PAKET.kopi).then((paket) => {
      bukaFormPemesanan(paket.id);

      cy.get('#input-peserta').type('{selectall}2');
      cy.get('#input-peserta').should('have.value', '2');
      cy.get('#input-tanggal').type(futureDate(14));
      cy.get('#input-catatan').type('Permintaan khusus pengujian Cypress');

      cy.contains('button', 'Lanjutkan ke Pembayaran').click();

      cy.location('pathname', { timeout: 25000 }).should('match', /^\/pembayaran\/\d+$/);
      cy.contains('Kode Booking:', { timeout: 20000 }).should('be.visible');
      cy.contains('Menunggu Pembayaran').should('be.visible');
      cy.contains('Total Tagihan Final (Server)').should('be.visible');
      cy.contains('Rp40.000').should('be.visible');
      cy.contains('Midtrans Snap').should('be.visible');
      cy.contains('button', 'Bayar Sekarang').should('be.visible');
    });
  });

  it('FE-28 - Histori pemesanan menampilkan pesanan dan aksi unggah bukti', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        cy.createBooking(token, paket.id, { jumlah_peserta: 2 }).then((response) => {
          expect(response.status, 'POST /pemesanan').to.eq(201);
          const kode = response.body.data.kode;

          cy.loginViaApi(USERS.pelanggan.email, USERS.pelanggan.password, '/histori');

          cy.contains('Histori Pemesanan Saya', { timeout: 20000 }).should('be.visible');
          cy.contains(kode).should('be.visible');
          cy.contains(PAKET.kopi).should('be.visible');
          cy.contains('a', 'Detail').should('be.visible');
          cy.contains('a', 'Unggah Bukti').should('be.visible');
        });
      });
    });
  });
});
