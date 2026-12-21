import { API_URL, PAKET, USERS } from '../../support/constants';
import { futureDate, pastDate } from '../../support/utils';

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const expectRejectedBooking = (token, body, expectedMessage) => {
  cy.apiRequest({
    method: 'POST',
    url: `${API_URL}/pemesanan`,
    headers: auth(token),
    body
  }).then((response) => {
    expect(response.status, expectedMessage).to.eq(400);
    expect(response.body.sukses).to.eq(false);
    expect(response.body.pesan).to.include(expectedMessage);
  });
};

describe('Back End - Pemesanan Pelanggan', () => {
  beforeEach(() => {
    cy.visitBlank();
  });

  it('BE-13 - POST /api/pemesanan valid membuat booking dan total dihitung server', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        cy.createBooking(token, paket.id, {
          jumlah_peserta: 3,
          tanggal_kegiatan: futureDate(14),
          catatan: 'Pengujian BE-13',
          total_biaya: 1
        }).then((response) => {
          expect(response.status).to.eq(201);
          expect(response.body.sukses).to.eq(true);
          expect(response.body.pesan).to.include('Pemesanan berhasil dibuat');

          const data = response.body.data;
          expect(data.kode).to.match(/^TRV-\d{8}-[0-9A-F]{4}$/);
          expect(data.jumlah_peserta).to.eq(3);
          expect(Number(data.total_biaya)).to.eq(Number(paket.harga) * 3);
          expect(data.status_booking).to.eq('MENUNGGU');
          expect(data.metode_pembayaran).to.eq('MIDTRANS');
          expect(data.paket).to.include.keys('id', 'nama', 'harga');
          expect(data.paket.nama).to.eq(PAKET.kopi);
          expect(data.paket.kategori).to.include.keys('id', 'nama');
          expect(data.pembayaran).to.include.keys('id', 'status_pembayaran');
          expect(data.pembayaran.status_pembayaran).to.eq('BELUM_BAYAR');
        });
      });
    });
  });

  it('BE-14 - POST /api/pemesanan menolak seluruh input tidak valid', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.tidakTersedia).then((tidakTersedia) => {
        cy.getPackageByName(PAKET.tanpaHarga).then((tanpaHarga) => {
          const base = {
            jumlah_peserta: 2,
            tanggal_kegiatan: futureDate(10),
            metode_pembayaran: 'MIDTRANS'
          };

          expectRejectedBooking(token, base, 'Paket wajib dipilih.');
          expectRejectedBooking(
            token,
            { ...base, paket_id: 999999 },
            'Paket tidak ditemukan atau sedang tidak tersedia.'
          );
          expectRejectedBooking(
            token,
            { ...base, paket_id: tidakTersedia.id },
            'Paket tidak ditemukan atau sedang tidak tersedia.'
          );
          expectRejectedBooking(
            token,
            { ...base, paket_id: tanpaHarga.id },
            'Harga paket belum tersedia'
          );
          expectRejectedBooking(
            token,
            { ...base, paket_id: tanpaHarga.id, jumlah_peserta: 0 },
            'Harga paket belum tersedia'
          );
        });
      });

      cy.getPackageByName(PAKET.kopi).then((paket) => {
        const base = {
          paket_id: paket.id,
          jumlah_peserta: 2,
          tanggal_kegiatan: futureDate(10),
          metode_pembayaran: 'MIDTRANS'
        };

        expectRejectedBooking(
          token,
          { ...base, jumlah_peserta: 0 },
          'Jumlah peserta harus berupa bilangan bulat minimal 1.'
        );
        expectRejectedBooking(
          token,
          { ...base, jumlah_peserta: 1.5 },
          'Jumlah peserta harus berupa bilangan bulat minimal 1.'
        );
        expectRejectedBooking(
          token,
          { ...base, jumlah_peserta: 'dua' },
          'Jumlah peserta harus berupa bilangan bulat minimal 1.'
        );
        expectRejectedBooking(
          token,
          { ...base, tanggal_kegiatan: '2026-02-30' },
          'Tanggal kegiatan tidak valid'
        );
        expectRejectedBooking(
          token,
          { ...base, tanggal_kegiatan: pastDate(1) },
          'Tanggal kegiatan tidak boleh di masa lalu.'
        );
        expectRejectedBooking(
          token,
          { ...base, tanggal_kegiatan: '' },
          'Tanggal kegiatan tidak valid'
        );
        expectRejectedBooking(
          token,
          { ...base, metode_pembayaran: 'CASH' },
          'Metode pembayaran tidak valid'
        );
        expectRejectedBooking(
          token,
          { ...base, metode_pembayaran: undefined },
          'Metode pembayaran tidak valid'
        );
      });
    });
  });

  it('BE-15 - Endpoint pemesanan menolak token kosong, token palsu, dan role staf', () => {
    cy.apiRequest({ method: 'GET', url: `${API_URL}/pemesanan/saya` }).then((response) => {
      expect(response.status).to.eq(401);
      expect(response.body.pesan).to.include('Token otentikasi tidak disediakan');
    });

    cy.apiRequest({
      method: 'GET',
      url: `${API_URL}/pemesanan/saya`,
      headers: auth('token-palsu-tidak-valid')
    }).then((response) => {
      expect(response.status).to.eq(401);
      expect(response.body.pesan).to.include('Token otentikasi tidak valid');
    });

    cy.getToken(USERS.admin.email, USERS.admin.password).then((adminToken) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemesanan/saya`,
        headers: auth(adminToken)
      }).then((response) => {
        expect(response.status).to.eq(403);
        expect(response.body.pesan).to.include('tidak memiliki izin');
      });

      cy.apiRequest({
        method: 'POST',
        url: `${API_URL}/pemesanan`,
        headers: auth(adminToken),
        body: {}
      }).then((response) => {
        expect(response.status).to.eq(403);
      });
    });

    cy.getToken(USERS.pemilik.email, USERS.pemilik.password).then((pemilikToken) => {
      cy.apiRequest({
        method: 'GET',
        url: `${API_URL}/pemesanan/saya`,
        headers: auth(pemilikToken)
      }).then((response) => {
        expect(response.status).to.eq(403);
      });
    });
  });

  it('BE-16 - GET /api/pemesanan/saya hanya menampilkan booking milik pelanggan', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.outbound).then((paket) => {
        cy.createBooking(token, paket.id, { jumlah_peserta: 2 }).then((created) => {
          expect(created.status, 'booking untuk BE-16').to.eq(201);
          const kode = created.body.data.kode;

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/pemesanan/saya`,
            headers: auth(token)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.sukses).to.eq(true);
            expect(response.body.data).to.be.an('array');
            expect(response.body.total).to.be.at.least(1);

            const booking = response.body.data.find((item) => item.kode === kode);
            expect(booking, `booking ${kode} pada daftar milik sendiri`).to.exist;
            expect(booking.paket.nama).to.eq(PAKET.outbound);
            expect(booking.pembayaran.status_pembayaran).to.eq('BELUM_BAYAR');
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/pemesanan/saya?status_pembayaran=BELUM_BAYAR`,
            headers: auth(token)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data.some((item) => item.kode === kode)).to.eq(true);
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/pemesanan/saya?status_pembayaran=LUNAS`,
            headers: auth(token)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data.some((item) => item.kode === kode)).to.eq(false);
          });

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/pemesanan/saya?page=1&limit=1`,
            headers: auth(token)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.page).to.eq(1);
            expect(response.body.limit).to.eq(1);
            expect(response.body.data).to.have.length(1);
          });

          cy.getToken(USERS.pelanggan2.email, USERS.pelanggan2.password).then(
            (otherToken) => {
              cy.apiRequest({
                method: 'GET',
                url: `${API_URL}/pemesanan/saya`,
                headers: auth(otherToken)
              }).then((response) => {
                expect(response.status).to.eq(200);
                expect(
                  response.body.data.some((item) => item.kode === kode),
                  'booking pelanggan lain tidak boleh terlihat'
                ).to.eq(false);
              });
            }
          );
        });
      });
    });
  });

  it('BE-17 - GET /api/pemesanan/:id memeriksa kepemilikan dan id tidak ditemukan', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        cy.createBooking(token, paket.id, { jumlah_peserta: 1 }).then((created) => {
          expect(created.status).to.eq(201);
          const { id, kode } = created.body.data;

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/pemesanan/${id}`,
            headers: auth(token)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.data.kode).to.eq(kode);
            expect(response.body.data.paket.nama).to.eq(PAKET.kopi);
            expect(response.body.data.pembayaran).to.include.keys(
              'id',
              'status_pembayaran'
            );
          });

          cy.getToken(USERS.pelanggan2.email, USERS.pelanggan2.password).then(
            (otherToken) => {
              cy.apiRequest({
                method: 'GET',
                url: `${API_URL}/pemesanan/${id}`,
                headers: auth(otherToken)
              }).then((response) => {
                expect(response.status).to.eq(404);
                expect(response.body.pesan).to.include('Pemesanan tidak ditemukan');
              });
            }
          );

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/pemesanan/999999`,
            headers: auth(token)
          }).then((response) => {
            expect(response.status).to.eq(404);
            expect(response.body.pesan).to.include('Pemesanan tidak ditemukan');
          });

          cy.getToken(USERS.admin.email, USERS.admin.password).then((adminToken) => {
            cy.apiRequest({
              method: 'GET',
              url: `${API_URL}/pemesanan/${id}`,
              headers: auth(adminToken)
            }).then((response) => {
              expect(response.status).to.eq(403);
            });
          });
        });
      });
    });
  });

  it('BE-18 - Method PUT/DELETE pada /api/pemesanan tidak didukung', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        cy.createBooking(token, paket.id, { jumlah_peserta: 1 }).then((created) => {
          const id = created.body.data.id;

          cy.apiRequest({
            method: 'PUT',
            url: `${API_URL}/pemesanan/${id}`,
            headers: auth(token),
            body: { jumlah_peserta: 5 }
          }).then((response) => {
            expect(response.status).to.be.oneOf([404, 405]);
            expect(response.body.sukses).to.eq(false);
          });

          cy.apiRequest({
            method: 'DELETE',
            url: `${API_URL}/pemesanan/${id}`,
            headers: auth(token)
          }).then((response) => {
            expect(response.status).to.be.oneOf([404, 405]);
            expect(response.body.sukses).to.eq(false);
          });

          cy.apiRequest({
            method: 'PATCH',
            url: `${API_URL}/pemesanan/${id}`,
            headers: auth(token),
            body: { status_booking: 'SELESAI' }
          }).then((response) => {
            expect(response.status).to.be.oneOf([404, 405]);
          });
        });
      });
    });
  });
});
