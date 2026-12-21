import { KATEGORI, PAKET } from '../../support/constants';

describe('Front End - Beranda, Katalog, dan Navigasi', () => {
  it('FE-01 - Beranda menampilkan elemen utama dan daftar paket', () => {
    cy.visit('/');

    cy.contains('Sahabat Wisata Purwokerto').should('be.visible');
    cy.contains('h1', 'Semua kebutuhan perjalanan Anda ada di sini').should('be.visible');
    cy.get('input[placeholder="Cari nama paket..."]').should('be.visible');
    cy.contains('button', 'Semua Kategori').should('be.visible');
    cy.contains('Pilihan Paket Layanan & Wisata').should('be.visible');

    cy.contains('h3', PAKET.kopi, { timeout: 20000 }).should('be.visible');
    cy.contains('h3', PAKET.wisataKeluarga).should('be.visible');
    cy.get('a[href^="/paket/"]').should('have.length.at.least', 5);

    cy.contains('h3', PAKET.kopi)
      .closest('.group')
      .within(() => {
        cy.contains('Rp20.000').should('be.visible');
        cy.contains('a', 'Lihat Detail').should('be.visible');
        cy.contains('button', 'Pesan Sekarang').should('be.visible');
      });

    cy.contains('Tidak dapat terhubung ke server').should('not.exist');
  });

  it('FE-02 - Pencarian paket menampilkan hasil yang sesuai', () => {
    cy.visit('/');
    cy.contains('h3', PAKET.kopi, { timeout: 20000 }).should('be.visible');

    cy.get('input[placeholder="Cari nama paket..."]').type(PAKET.kopi);

    cy.contains('h3', PAKET.kopi).should('be.visible');
    cy.contains('h3', PAKET.outbound).should('not.exist');
    cy.contains('h3', PAKET.wisataKeluarga).should('not.exist');
  });

  it('FE-03 - Pencarian tanpa hasil menampilkan empty state dan tombol reset', () => {
    cy.visit('/');
    cy.contains('h3', PAKET.kopi, { timeout: 20000 }).should('be.visible');

    cy.get('input[placeholder="Cari nama paket..."]').type('paket-yang-tidak-ada-xyz');

    cy.contains('Paket layanan belum tersedia').should('be.visible');
    cy.contains('Tidak ditemukan paket yang sesuai').should('be.visible');
    cy.contains('button', 'Reset Filter').should('be.visible').click();

    cy.get('input[placeholder="Cari nama paket..."]').should('have.value', '');
    cy.contains('h3', PAKET.kopi).should('be.visible');
  });

  it('FE-04 - Filter kategori menampilkan paket kategori terpilih saja', () => {
    cy.visit('/');
    cy.contains('h3', PAKET.kopi, { timeout: 20000 }).should('be.visible');

    cy.contains('button', KATEGORI.wisata).click();

    cy.contains('h3', PAKET.wisataKeluarga).should('be.visible');
    cy.contains('h3', PAKET.tidakTersedia).should('be.visible');
    cy.contains('h3', PAKET.tanpaHarga).should('be.visible');
    cy.contains('h3', PAKET.kopi).should('not.exist');
  });

  it('FE-05 - Paket tidak tersedia dan tanpa harga menampilkan aksi yang tepat', () => {
    cy.visit('/');
    cy.contains('h3', PAKET.kopi, { timeout: 20000 }).should('be.visible');

    cy.get('input[placeholder="Cari nama paket..."]').clear().type(PAKET.tidakTersedia);
    cy.contains('h3', PAKET.tidakTersedia)
      .closest('.group')
      .within(() => {
        cy.contains('Tidak tersedia').should('be.visible');
        cy.contains('button', 'Tidak Tersedia').should('be.disabled');
      });

    cy.get('input[placeholder="Cari nama paket..."]').clear().type(PAKET.tanpaHarga);
    cy.contains('h3', PAKET.tanpaHarga)
      .closest('.group')
      .within(() => {
        cy.contains('Hubungi kami').should('be.visible');
        cy.contains('a', 'WhatsApp').should('have.attr', 'href').and('include', 'wa.me');
        cy.contains('button', 'Hubungi Kami').should('be.disabled');
      });
  });

  it('FE-06 - Navigasi dari daftar paket ke halaman detail berhasil', () => {
    cy.visit('/');
    cy.contains('h3', PAKET.kopi, { timeout: 20000 }).should('be.visible');

    cy.contains('h3', PAKET.kopi)
      .closest('.group')
      .within(() => {
        cy.contains('a', 'Lihat Detail').click();
      });

    cy.location('pathname').should('match', /^\/paket\/\d+$/);
    cy.contains('nav', 'Beranda').should('be.visible');
    cy.contains('h1', PAKET.kopi).should('be.visible');
    cy.contains('Status: Tersedia untuk Dipesan').should('be.visible');
    cy.contains('Rp20.000').should('be.visible');
    cy.contains('Deskripsi Paket').should('be.visible');
    cy.contains('Fasilitas & Keunggulan').should('be.visible');
    cy.contains('button', 'Pesan Sekarang').should('be.visible');
  });

  it('FE-07 - Detail paket yang tidak ada menampilkan pesan error 404', () => {
    cy.visit('/paket/999999');

    cy.contains('Paket tidak ditemukan.', { timeout: 20000 }).should('be.visible');
    cy.contains('a', 'Kembali ke Daftar Paket').should('be.visible');
  });

  it('FE-08 - Navigasi kembali ke beranda dari detail paket berhasil', () => {
    cy.visit('/paket/1');
    cy.contains('h1', PAKET.kopi, { timeout: 20000 }).should('be.visible');

    cy.get('header a[href="/"]').first().click();

    cy.location('pathname').should('eq', '/');
    cy.contains('h1', 'Semua kebutuhan perjalanan Anda ada di sini').should('be.visible');
  });

  it('FE-09 - URL tidak dikenal menampilkan halaman 404', () => {
    cy.visit('/halaman-yang-tidak-ada');

    cy.contains('404').should('be.visible');
    cy.contains('Halaman Tidak Ditemukan').should('be.visible');
    cy.contains('a', 'Kembali ke Beranda').should('be.visible');
  });
});
