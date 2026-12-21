import { API_URL, KATEGORI, PAKET, USERS } from '../../support/constants';

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const loginAll = () => {
  const tokens = {};
  return cy
    .getToken(USERS.admin.email, USERS.admin.password)
    .then((adminToken) => {
      tokens.admin = adminToken;
      return cy.getToken(USERS.pemilik.email, USERS.pemilik.password);
    })
    .then((pemilikToken) => {
      tokens.pemilik = pemilikToken;
      return cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password);
    })
    .then((pelangganToken) => {
      tokens.pelanggan = pelangganToken;
      return tokens;
    });
};

describe('Back End - Dashboard, Manajemen Staf, dan Statistik', () => {
  beforeEach(() => {
    cy.visitBlank();
  });

  it('BE-27 - GET /api/admin/dashboard hanya untuk ADMIN', () => {
    cy.getToken(USERS.admin.email, USERS.admin.password).then((adminToken) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/admin/dashboard`,
        headers: auth(adminToken)
      }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.sukses).to.eq(true);
        expect(response.body.data).to.include.keys(
          'jumlah_menunggu_verifikasi',
          'jumlah_booking_menunggu',
          'jumlah_pemesanan_hari_ini',
          'jumlah_paket_tersedia'
        );

        Object.values(response.body.data).forEach((value) => {
          expect(value).to.be.a('number');
          expect(value).to.be.at.least(0);
        });
      });
    });

    cy.getToken(USERS.pemilik.email, USERS.pemilik.password).then((pemilikToken) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/admin/dashboard`,
        headers: auth(pemilikToken)
      }).then((response) => {
        expect(response.status).to.eq(403);
        expect(response.body.pesan).to.include('tidak memiliki izin');
      });
    });

    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/admin/dashboard`,
        headers: auth(token)
      }).then((response) => {
        expect(response.status).to.eq(403);
      });
    });

    cy.apiRequest({ method: 'GET', url: `${API_URL}/admin/dashboard` }).then((response) => {
      expect(response.status).to.eq(401);
    });
  });

  it('BE-28 - GET /api/admin/booking dapat difilter dan diakses ADMIN/PEMILIK', () => {
    loginAll().then(({ admin, pemilik, pelanggan }) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        cy.createBooking(pelanggan, paket.id, { jumlah_peserta: 2 }).then((created) => {
          expect(created.status).to.eq(201);
          const booking = created.body.data;

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/admin/booking?q=${encodeURIComponent(booking.kode)}`,
            headers: auth(admin)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data).to.include.keys(
              'total',
              'page',
              'limit',
              'totalPages',
              'bookings'
            );
            expect(response.body.data.total).to.be.at.least(1);

            const found = response.body.data.bookings.find(
              (item) => item.kode === booking.kode
            );
            expect(found, `booking ${booking.kode} pada daftar admin`).to.exist;
            expect(found.user).to.include.keys('id', 'nama_lengkap', 'email');
            expect(found.paket.nama).to.eq(PAKET.kopi);
            expect(found.pembayaran.status_pembayaran).to.eq('BELUM_BAYAR');
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/admin/booking/${booking.id}`,
            headers: auth(admin)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data.kode).to.eq(booking.kode);
            expect(response.body.data.user.email).to.eq(USERS.pelanggan.email);
            expect(response.body.data.paket.kategori).to.include.keys('id', 'nama');
            expect(response.body.data.pembayaran).to.include.keys('id', 'status_pembayaran');
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/admin/booking?q=${encodeURIComponent(booking.kode)}`,
            headers: auth(pemilik)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data.total).to.be.at.least(1);
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/admin/booking?status=TIDAK_VALID`,
            headers: auth(admin)
          }).then((response) => {
            expect(response.status).to.eq(400);
            expect(response.body.pesan).to.include('Status booking tidak valid');
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/admin/booking/999999`,
            headers: auth(admin)
          }).then((response) => {
            expect(response.status).to.eq(404);
            expect(response.body.pesan).to.include('Booking tidak ditemukan');
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/admin/booking`,
            headers: auth(pelanggan)
          }).then((response) => {
            expect(response.status).to.eq(403);
          });
        });
      });
    });
  });

  it('BE-29 - POST /api/admin/paket membuat dan memperbarui paket dengan validasi', () => {
    loginAll().then(({ admin, pemilik }) => {
      cy.apiRequest({ method: 'GET', url: `${API_URL}/kategori` }).then((kategoriResponse) => {
        const kategori = kategoriResponse.body.data.find(
          (item) => item.nama === KATEGORI.pelatihan
        );
        expect(kategori, 'kategori pelatihan Cypress').to.exist;

        const namaPaket = `Cypress Paket BE-29 ${Date.now()}`;
        const payload = {
          kategori_id: kategori.id,
          nama: namaPaket,
          deskripsi: 'Paket yang dibuat oleh pengujian Cypress BE-29.',
          harga: 123456,
          satuan: 'per orang',
          fasilitas: 'Fasilitas pengujian BE-29',
          tersedia: true
        };

        cy.apiRequest({
          method: 'POST',
          url: `${API_URL}/admin/paket`,
          headers: auth(admin),
          body: payload
        }).then((response) => {
          expect(response.status).to.eq(201);
          expect(response.body.sukses).to.eq(true);
          expect(response.body.data.nama).to.eq(namaPaket);
          expect(Number(response.body.data.harga)).to.eq(123456);
          expect(response.body.data.tersedia).to.eq(true);
          expect(response.body.data.kategori.nama).to.eq(KATEGORI.pelatihan);

          const paketId = response.body.data.id;

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/paket/${paketId}`
          }).then((publicDetail) => {
            expect(publicDetail.status).to.eq(200);
            expect(publicDetail.body.data.nama).to.eq(namaPaket);
          });

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/admin/paket/${paketId}/update`,
            headers: auth(admin),
            body: {
              ...payload,
              harga: 234567,
              tersedia: false
            }
          }).then((updated) => {
            expect(updated.status).to.eq(200);
            expect(updated.body.data.nama).to.eq(namaPaket);
            expect(Number(updated.body.data.harga)).to.eq(234567);
            expect(updated.body.data.tersedia).to.eq(false);
          });
        });

        cy.apiRequest({
          method: 'POST',
          url: `${API_URL}/admin/paket`,
          headers: auth(admin),
          body: { ...payload, nama: '' }
        }).then((response) => {
          expect(response.status).to.eq(400);
          expect(response.body.pesan).to.include('Nama paket wajib diisi');
        });

        cy.apiRequest({
          method: 'POST',
          url: `${API_URL}/admin/paket`,
          headers: auth(admin),
          body: { ...payload, kategori_id: 999999 }
        }).then((response) => {
          expect(response.status).to.eq(400);
          expect(response.body.pesan).to.include('Kategori tidak valid');
        });

        cy.apiRequest({
          method: 'POST',
          url: `${API_URL}/admin/paket`,
          headers: auth(pemilik),
          body: payload
        }).then((response) => {
          expect(response.status).to.eq(403);
        });

        cy.apiRequest({
          method: 'POST',
          url: `${API_URL}/admin/paket/999999/update`,
          headers: auth(admin),
          body: payload
        }).then((response) => {
          expect(response.status).to.eq(404);
          expect(response.body.pesan).to.include('Paket tidak ditemukan');
        });

        cy.apiRequest({
          method: 'POST',
          url: `${API_URL}/admin/paket`,
          body: payload
        }).then((response) => {
          expect(response.status).to.eq(401);
        });
      });
    });
  });

  it('BE-30 - POST /api/admin/booking/:id/status mengikuti aturan transisi', () => {
    loginAll().then(({ admin, pemilik, pelanggan }) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        cy.createBooking(pelanggan, paket.id, { jumlah_peserta: 2 }).then((created) => {
          expect(created.status).to.eq(201);
          const bookingId = created.body.data.id;

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/admin/booking/${bookingId}/status`,
            headers: auth(admin),
            body: { status_booking: 'DIKONFIRMASI' }
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data.status_booking).to.eq('DIKONFIRMASI');
          });

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/admin/booking/${bookingId}/status`,
            headers: auth(admin),
            body: { status_booking: 'SELESAI' }
          }).then((response) => {
            expect(response.status).to.eq(400);
            expect(response.body.pesan).to.include('pembayaran sudah LUNAS');
          });

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/admin/booking/${bookingId}/status`,
            headers: auth(admin),
            body: { status_booking: 'DIBATALKAN' }
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data.status_booking).to.eq('DIBATALKAN');
          });

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/admin/booking/${bookingId}/status`,
            headers: auth(admin),
            body: { status_booking: 'DIKONFIRMASI' }
          }).then((response) => {
            expect(response.status).to.eq(400);
            expect(response.body.pesan).to.include('tidak dapat diubah lagi');
          });

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/admin/booking/${bookingId}/status`,
            headers: auth(admin),
            body: { status_booking: 'STATUS_TIDAK_VALID' }
          }).then((response) => {
            expect(response.status).to.eq(400);
            expect(response.body.pesan).to.include('Status booking tidak valid');
          });

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/admin/booking/${bookingId}/status`,
            headers: auth(pemilik),
            body: { status_booking: 'DIBATALKAN' }
          }).then((response) => {
            expect(response.status).to.eq(403);
          });

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/admin/booking/999999/status`,
            headers: auth(admin),
            body: { status_booking: 'DIBATALKAN' }
          }).then((response) => {
            expect(response.status).to.eq(404);
            expect(response.body.pesan).to.include('Booking tidak ditemukan');
          });

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/admin/booking/${bookingId}/status`,
            body: { status_booking: 'DIBATALKAN' }
          }).then((response) => {
            expect(response.status).to.eq(401);
          });
        });
      });
    });
  });

  it('BE-31 - GET /api/riwayat menampilkan histori dan detail untuk staf', () => {
    loginAll().then(({ admin, pemilik, pelanggan }) => {
      cy.getPackageByName(PAKET.wisataKeluarga).then((paket) => {
        cy.createBooking(pelanggan, paket.id, { jumlah_peserta: 2 }).then((created) => {
          expect(created.status).to.eq(201);
          const booking = created.body.data;

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/riwayat?q=${encodeURIComponent(booking.kode)}`,
            headers: auth(admin)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data).to.be.an('array').and.have.length(1);

            const item = response.body.data[0];
            expect(item).to.include.keys(
              'kode',
              'nama_pelanggan',
              'nama_paket',
              'jumlah_peserta',
              'total_biaya',
              'status_booking',
              'status_pembayaran',
              'created_at',
              'ada_bukti'
            );
            expect(item.kode).to.eq(booking.kode);
            expect(item.nama_pelanggan).to.eq('Pelanggan Cypress');
            expect(item.nama_paket).to.eq(PAKET.wisataKeluarga);
            expect(item.status_pembayaran).to.eq('BELUM_BAYAR');
            expect(item.ada_bukti).to.eq(false);
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/riwayat/${booking.id}`,
            headers: auth(admin)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data.kode).to.eq(booking.kode);
            expect(response.body.data.pelanggan.email).to.eq(USERS.pelanggan.email);
            expect(response.body.data.paket.nama).to.eq(PAKET.wisataKeluarga);
            expect(response.body.data.pembayaran.status_pembayaran).to.eq('BELUM_BAYAR');
            expect(response.body.data.pembayaran).to.include.keys(
              'bukti_path',
              'bukti_url',
              'nama_verifikator'
            );
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/riwayat?q=${encodeURIComponent(booking.kode)}`,
            headers: auth(pemilik)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data).to.have.length(1);
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/riwayat?status_pembayaran=TIDAK_VALID`,
            headers: auth(admin)
          }).then((response) => {
            expect(response.status).to.eq(400);
            expect(response.body.pesan).to.include('Status pembayaran tidak valid');
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/riwayat?status_booking=TIDAK_VALID`,
            headers: auth(admin)
          }).then((response) => {
            expect(response.status).to.eq(400);
            expect(response.body.pesan).to.include('Status booking tidak valid');
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/riwayat/999999`,
            headers: auth(admin)
          }).then((response) => {
            expect(response.status).to.eq(404);
            expect(response.body.pesan).to.include('Riwayat pemesanan tidak ditemukan');
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/riwayat`,
            headers: auth(pelanggan)
          }).then((response) => {
            expect(response.status).to.eq(403);
          });

          cy.apiRequest({ method: 'GET', url: `${API_URL}/riwayat` }).then((response) => {
            expect(response.status).to.eq(401);
          });
        });
      });
    });
  });

  it('BE-32 - GET /api/pemilik/statistik mengembalikan struktur laporan keuangan', () => {
    cy.getToken(USERS.pemilik.email, USERS.pemilik.password).then((pemilikToken) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemilik/statistik?periode=bulan_ini`,
        headers: auth(pemilikToken)
      }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.sukses).to.eq(true);
        expect(response.body.data.periode).to.include.keys('dari', 'sampai', 'interval');
        expect(response.body.data.ringkasan).to.include.keys(
          'total_pendapatan',
          'jumlah_transaksi_lunas',
          'rata_rata_nilai_transaksi',
          'jumlah_pemesanan_dibuat',
          'nilai_menunggu_konfirmasi',
          'jumlah_ditolak'
        );
        expect(response.body.data.grafik).to.be.an('array');
        expect(response.body.data.per_kategori).to.be.an('array');
        expect(response.body.data.paket_terlaris).to.be.an('array');
      });

      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemilik/statistik?periode=tidak_valid`,
        headers: auth(pemilikToken)
      }).then((response) => {
        expect(response.status).to.eq(400);
        expect(response.body.pesan).to.include('Periode tidak valid');
      });

      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemilik/statistik?periode=kustom&dari=2026-01-01`,
        headers: auth(pemilikToken)
      }).then((response) => {
        expect(response.status).to.eq(400);
        expect(response.body.pesan).to.include('dari dan sampai wajib diisi');
      });
    });

    cy.getToken(USERS.admin.email, USERS.admin.password).then((adminToken) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemilik/statistik`,
        headers: auth(adminToken)
      }).then((response) => {
        expect(response.status).to.eq(403);
      });
    });

    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemilik/statistik`,
        headers: auth(token)
      }).then((response) => {
        expect(response.status).to.eq(403);
      });
    });

    cy.apiRequest({ method: 'GET', url: `${API_URL}/pemilik/statistik` }).then((response) => {
      expect(response.status).to.eq(401);
    });
  });

  it('BE-33 - GET /api/pemilik/dashboard hanya untuk PEMILIK', () => {
    cy.getToken(USERS.pemilik.email, USERS.pemilik.password).then((pemilikToken) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemilik/dashboard`,
        headers: auth(pemilikToken)
      }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.sukses).to.eq(true);
        expect(response.body.data).to.include.keys(
          'total_pendapatan_bulan_ini',
          'jumlah_transaksi_lunas_bulan_ini',
          'jumlah_menunggu_konfirmasi',
          'jumlah_pemesanan_hari_ini'
        );

        Object.values(response.body.data).forEach((value) => {
          expect(value).to.be.a('number');
          expect(value).to.be.at.least(0);
        });
      });
    });

    cy.getToken(USERS.admin.email, USERS.admin.password).then((adminToken) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemilik/dashboard`,
        headers: auth(adminToken)
      }).then((response) => {
        expect(response.status).to.eq(403);
      });
    });

    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemilik/dashboard`,
        headers: auth(token)
      }).then((response) => {
        expect(response.status).to.eq(403);
      });
    });

    cy.apiRequest({ method: 'GET', url: `${API_URL}/pemilik/dashboard` }).then((response) => {
      expect(response.status).to.eq(401);
    });
  });

  it('BE-34 - Method tidak didukung pada endpoint staf mengembalikan 404/405', () => {
    loginAll().then(({ admin, pemilik }) => {
      const unsupported = [
        { method: 'PUT', url: `${API_URL}/admin/dashboard` },
        { method: 'DELETE', url: `${API_URL}/admin/booking` },
        { method: 'PUT', url: `${API_URL}/riwayat` },
        { method: 'PATCH', url: `${API_URL}/admin/paket` },
        { method: 'DELETE', url: `${API_URL}/admin/paket` }
      ];

      unsupported.forEach((options) => {
        cy.apiRequest({
          ...options,
          headers: auth(admin),
          body: { contoh: true }
        }).then((response) => {
          expect(response.status, `${options.method} ${options.url}`).to.be.oneOf([
            404, 405
          ]);
          expect(response.body.sukses).to.eq(false);
        });
      });

      cy.apiRequest({
        method: 'DELETE',
        url: `${API_URL}/pemilik/statistik`,
        headers: auth(pemilik)
      }).then((response) => {
        expect(response.status, 'DELETE /api/pemilik/statistik').to.be.oneOf([404, 405]);
        expect(response.body.sukses).to.eq(false);
      });
    });
  });
});
