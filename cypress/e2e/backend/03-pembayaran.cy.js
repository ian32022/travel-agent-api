import { API_URL, PAKET, USERS } from '../../support/constants';

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const uploadProof = (token, pemesananId, overrides = {}) =>
  cy.task('payment:uploadBukti', {
    token,
    pemesananId,
    filePath: 'cypress/fixtures/bukti-cypress.png',
    ...overrides
  });

const createBookingWithProof = (token, paketId) =>
  cy.createBooking(token, paketId, { jumlah_peserta: 2 }).then((created) => {
    expect(created.status, 'booking untuk pembayaran').to.eq(201);
    const booking = created.body.data;
    return uploadProof(token, booking.id).then((upload) => ({ booking, upload }));
  });

describe('Back End - Pembayaran dan Midtrans', () => {
  beforeEach(() => {
    cy.visitBlank();
  });

  it('BE-19 - POST /api/pembayaran/:id/bukti menyimpan bukti dan mengubah status', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        cy.createBooking(token, paket.id, { jumlah_peserta: 2 }).then((created) => {
          expect(created.status).to.eq(201);
          const pemesananId = created.body.data.id;

          uploadProof(token, pemesananId).then((upload) => {
            expect(upload.status).to.eq(200);
            expect(upload.body.sukses).to.eq(true);
            expect(upload.body.pesan).to.include('Bukti pembayaran berhasil diunggah');
            expect(upload.body.data.status_pembayaran).to.eq('SEDANG_DIKONFIRMASI');
            expect(upload.body.data.bukti_path).to.include('uploads/bukti/');
            expect(upload.body.data.uploaded_at).to.be.a('string');

            cy.task('db:getPayment', { pemesananId }).then((payment) => {
              expect(payment.status_pembayaran).to.eq('SEDANG_DIKONFIRMASI');
              expect(payment.bukti_path).to.include('uploads/bukti/');
              expect(payment.uploaded_at).to.not.be.null;
            });

            uploadProof(token, pemesananId).then((secondUpload) => {
              expect(secondUpload.status).to.eq(400);
              expect(secondUpload.body.pesan).to.include(
                'hanya diperbolehkan saat status pembayaran BELUM_BAYAR atau DITOLAK'
              );
            });
          });
        });
      });
    });
  });

  it('BE-20 - Unggah bukti menolak file kosong, format salah, dan booking orang lain', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        cy.createBooking(token, paket.id, { jumlah_peserta: 1 }).then((created) => {
          const pemesananId = created.body.data.id;

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/pembayaran/${pemesananId}/bukti`,
            headers: auth(token),
            body: {}
          }).then((response) => {
            expect(response.status).to.eq(400);
            expect(response.body.pesan).to.include('File bukti pembayaran wajib diunggah');
          });

          uploadProof(token, pemesananId, {
            filePath: 'cypress/fixtures/bukti-cypress.txt',
            filename: 'bukti-cypress.txt',
            mimeType: 'text/plain'
          }).then((response) => {
            expect(response.status).to.eq(400);
            expect(response.body.pesan).to.include('Format file tidak didukung');
          });

          cy.getToken(USERS.pelanggan2.email, USERS.pelanggan2.password).then(
            (otherToken) => {
              uploadProof(otherToken, pemesananId).then((response) => {
                expect(response.status).to.eq(404);
                expect(response.body.pesan).to.include('Pemesanan tidak ditemukan');
              });

              cy.task('db:getPayment', { pemesananId }).then((payment) => {
                expect(payment.status_pembayaran).to.eq('BELUM_BAYAR');
                expect(payment.bukti_path).to.be.null;
              });
            }
          );

          uploadProof(token, 999999).then((response) => {
            expect(response.status).to.eq(404);
          });

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/pembayaran/${pemesananId}/bukti`,
            body: {}
          }).then((response) => {
            expect(response.status).to.eq(401);
            expect(response.body.pesan).to.include('Token otentikasi tidak disediakan');
          });
        });
      });
    });
  });

  it('BE-21 - GET /api/pembayaran/:id/bukti menghormati hak akses', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        createBookingWithProof(token, paket.id).then(({ booking, upload }) => {
          expect(upload.status).to.eq(200);

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/pembayaran/${booking.id}/bukti`,
            headers: auth(token)
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.headers['content-type']).to.include('image/png');
          });

          cy.getToken(USERS.admin.email, USERS.admin.password).then((adminToken) => {
            cy.apiRequest({
              method: 'GET',
              url: `${API_URL}/pembayaran/${booking.id}/bukti`,
              headers: auth(adminToken)
            }).then((response) => {
              expect(response.status).to.eq(200);
            });
          });

          cy.getToken(USERS.pelanggan2.email, USERS.pelanggan2.password).then(
            (otherToken) => {
              cy.apiRequest({
                method: 'GET',
                url: `${API_URL}/pembayaran/${booking.id}/bukti`,
                headers: auth(otherToken)
              }).then((response) => {
                expect(response.status).to.eq(404);
                expect(response.body.pesan).to.include('Pemesanan tidak ditemukan');
              });
            }
          );

          cy.apiRequest({
            method: 'GET',
            url: `${API_URL}/pembayaran/999999/bukti`,
            headers: auth(token)
          }).then((response) => {
            expect(response.status).to.eq(404);
            expect(response.body.pesan).to.include('Pemesanan tidak ditemukan');
          });

          cy.createBooking(token, paket.id, { jumlah_peserta: 1 }).then((otherCreated) => {
            cy.apiRequest({
              method: 'GET',
              url: `${API_URL}/pembayaran/${otherCreated.body.data.id}/bukti`,
              headers: auth(token)
            }).then((response) => {
              expect(response.status).to.eq(404);
              expect(response.body.pesan).to.include('File bukti pembayaran belum diunggah');
            });
          });
        });
      });
    });
  });

  it('BE-22 - ADMIN memverifikasi pembayaran LUNAS dan transisi booking ikut berubah', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        createBookingWithProof(token, paket.id).then(({ booking, upload }) => {
          expect(upload.status).to.eq(200);

          cy.getToken(USERS.admin.email, USERS.admin.password).then((adminToken) => {
            cy.apiRequest({
              method: 'GET',
              url: `${API_URL}/admin/booking/${booking.id}`,
              headers: auth(adminToken)
            }).then((detail) => {
              expect(detail.status).to.eq(200);
              const pembayaranId = detail.body.data.pembayaran.id;

              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/admin/pembayaran/${pembayaranId}/verifikasi`,
                headers: auth(adminToken),
                body: { status: 'LUNAS', catatan: 'Diverifikasi pada BE-22' }
              }).then((response) => {
                expect(response.status).to.eq(200);
                expect(response.body.sukses).to.eq(true);
                expect(response.body.data.status_pembayaran).to.eq('LUNAS');
                expect(response.body.data.verified_at).to.be.a('string');
                expect(response.body.data.pemesanan.status_booking).to.eq('DIKONFIRMASI');

                cy.apiRequest({
                  method: 'POST',
                  url: `${API_URL}/admin/pembayaran/${pembayaranId}/verifikasi`,
                  headers: auth(adminToken),
                  body: { status: 'LUNAS' }
                }).then((reverify) => {
                  expect(reverify.status).to.eq(400);
                  expect(reverify.body.pesan).to.include('SEDANG_DIKONFIRMASI');

                  // Baru setelah verifikasi admin selesai, pelanggan melihat
                  // status pembayaran dan booking yang sudah diperbarui.
                  cy.apiRequest({
                    method: 'GET',
                    url: `${API_URL}/pemesanan/${booking.id}`,
                    headers: auth(token)
                  }).then((customerView) => {
                    expect(customerView.status).to.eq(200);
                    expect(customerView.body.data.pembayaran.status_pembayaran).to.eq('LUNAS');
                    expect(customerView.body.data.status_booking).to.eq('DIKONFIRMASI');
                  });
                });
              });

              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/admin/pembayaran/${pembayaranId}/verifikasi`,
                headers: auth(adminToken),
                body: { status: 'MENUNGGU' }
              }).then((response) => {
                expect(response.status).to.eq(400);
                expect(response.body.pesan).to.include('LUNAS atau DITOLAK');
              });

              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/admin/pembayaran/999999/verifikasi`,
                headers: auth(adminToken),
                body: { status: 'LUNAS' }
              }).then((response) => {
                expect(response.status).to.eq(404);
                expect(response.body.pesan).to.include('Data pembayaran tidak ditemukan');
              });

              cy.getToken(USERS.pemilik.email, USERS.pemilik.password).then(
                (pemilikToken) => {
                  cy.apiRequest({
                    method: 'POST',
                    url: `${API_URL}/admin/pembayaran/${pembayaranId}/verifikasi`,
                    headers: auth(pemilikToken),
                    body: { status: 'LUNAS' }
                  }).then((response) => {
                    expect(response.status).to.eq(403);
                  });
                }
              );

              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/admin/pembayaran/${pembayaranId}/verifikasi`,
                body: { status: 'LUNAS' }
              }).then((response) => {
                expect(response.status).to.eq(401);
              });
            });
          });

        });
      });
    });
  });

  it('BE-23 - Verifikasi DITOLAK memungkinkan pelanggan mengunggah bukti ulang', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.outbound).then((paket) => {
        createBookingWithProof(token, paket.id).then(({ booking, upload }) => {
          expect(upload.status).to.eq(200);

          cy.getToken(USERS.admin.email, USERS.admin.password).then((adminToken) => {
            cy.task('db:getPayment', { pemesananId: booking.id }).then((payment) => {
              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/admin/pembayaran/${payment.id}/verifikasi`,
                headers: auth(adminToken),
                body: { status: 'DITOLAK', catatan: 'Bukti tidak terbaca' }
              }).then((response) => {
                expect(response.status).to.eq(200);
                expect(response.body.data.status_pembayaran).to.eq('DITOLAK');
                expect(response.body.data.pemesanan.status_booking).to.eq('MENUNGGU');
              });

              cy.apiRequest({
                method: 'GET',
                url: `${API_URL}/pemesanan/${booking.id}`,
                headers: auth(token)
              }).then((response) => {
                expect(response.status).to.eq(200);
                expect(response.body.data.pembayaran.status_pembayaran).to.eq('DITOLAK');
                expect(response.body.data.status_booking).to.eq('MENUNGGU');
              });

              uploadProof(token, booking.id).then((reupload) => {
                expect(reupload.status).to.eq(200);
                expect(reupload.body.data.status_pembayaran).to.eq('SEDANG_DIKONFIRMASI');
              });

              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/admin/pembayaran/${payment.id}/verifikasi`,
                headers: auth(adminToken),
                body: { status: 'LUNAS' }
              }).then((response) => {
                expect(response.status).to.eq(200);
                expect(response.body.data.status_pembayaran).to.eq('LUNAS');
              });
            });
          });
        });
      });
    });
  });

  it('BE-24 - Notifikasi Midtrans menolak payload tidak lengkap, signature salah, order asing, dan nominal salah', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        cy.createBooking(token, paket.id, { jumlah_peserta: 2 }).then((created) => {
          const booking = created.body.data;
          const orderId = `${booking.kode}-1`;
          const grossAmount = String(booking.total_biaya);

          cy.task('db:setMidtransSession', {
            pemesananId: booking.id,
            orderId,
            token: 'token-pending-uji'
          }).then(() => {
            cy.apiRequest({
              method: 'POST',
              url: `${API_URL}/pembayaran/midtrans/notifikasi`,
              body: {}
            }).then((response) => {
              expect(response.status).to.eq(400);
              expect(response.body.pesan).to.include('Payload notifikasi Midtrans tidak lengkap');
            });

            cy.apiRequest({
              method: 'POST',
              url: `${API_URL}/pembayaran/midtrans/notifikasi`,
              body: {
                order_id: orderId,
                status_code: '200',
                gross_amount: grossAmount,
                signature_key: 'a'.repeat(128),
                transaction_status: 'settlement'
              }
            }).then((response) => {
              expect(response.status).to.eq(403);
              expect(response.body.pesan).to.include('Signature notifikasi Midtrans tidak valid');
            });

            cy.task('midtrans:signature', {
              orderId: 'TRV-TIDAK-ADA-1',
              statusCode: '200',
              grossAmount: '10000.00'
            }).then((signature) => {
              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/pembayaran/midtrans/notifikasi`,
                body: {
                  order_id: 'TRV-TIDAK-ADA-1',
                  status_code: '200',
                  gross_amount: '10000.00',
                  signature_key: signature,
                  transaction_status: 'settlement'
                }
              }).then((response) => {
                expect(response.status).to.eq(404);
                expect(response.body.pesan).to.include('tidak ditemukan');
              });
            });

            const wrongAmount = '1.00';
            cy.task('midtrans:signature', {
              orderId,
              statusCode: '200',
              grossAmount: wrongAmount
            }).then((signature) => {
              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/pembayaran/midtrans/notifikasi`,
                body: {
                  order_id: orderId,
                  status_code: '200',
                  gross_amount: wrongAmount,
                  signature_key: signature,
                  transaction_status: 'settlement'
                }
              }).then((response) => {
                expect(response.status).to.eq(400);
                expect(response.body.pesan).to.include('Nominal notifikasi Midtrans tidak sesuai');
              });
            });

            cy.task('db:getPayment', { pemesananId: booking.id }).then((payment) => {
              expect(payment.status_pembayaran).to.eq('BELUM_BAYAR');
              expect(payment.midtrans_order_id).to.eq(orderId);
            });
          });
        });
      });
    });
  });

  it('BE-25 - Notifikasi Midtrans valid melunasi pembayaran dan idempoten saat diulang', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.outbound).then((paket) => {
        cy.createBooking(token, paket.id, { jumlah_peserta: 2 }).then((created) => {
          const booking = created.body.data;
          const orderId = `${booking.kode}-1`;
          const grossAmount = String(booking.total_biaya);

          cy.task('db:setMidtransSession', {
            pemesananId: booking.id,
            orderId,
            token: 'token-pending-uji'
          }).then(() => {
            cy.task('midtrans:signature', {
              orderId,
              statusCode: '200',
              grossAmount
            }).then((signature) => {
              const payload = {
                order_id: orderId,
                status_code: '200',
                gross_amount: grossAmount,
                signature_key: signature,
                transaction_status: 'settlement',
                fraud_status: 'accept',
                transaction_id: 'midtrans-test-be25',
                payment_type: 'bank_transfer'
              };

              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/pembayaran/midtrans/notifikasi`,
                body: payload
              }).then((response) => {
                expect(response.status).to.eq(200);
                expect(response.body.sukses).to.eq(true);
              });

              cy.task('db:getPayment', { pemesananId: booking.id }).then((payment) => {
                expect(payment.status_pembayaran).to.eq('LUNAS');
                expect(payment.midtrans_status).to.eq('settlement');
                expect(payment.verified_at).to.not.be.null;
              });

              cy.apiRequest({
                method: 'GET',
                url: `${API_URL}/pemesanan/${booking.id}`,
                headers: auth(token)
              }).then((response) => {
                expect(response.status).to.eq(200);
                expect(response.body.data.pembayaran.status_pembayaran).to.eq('LUNAS');
                expect(response.body.data.status_booking).to.eq('DIKONFIRMASI');
              });

              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/pembayaran/midtrans/notifikasi`,
                body: payload
              }).then((replay) => {
                expect(replay.status).to.eq(200);
                expect(replay.body.sukses).to.eq(true);
              });

              cy.task('midtrans:signature', {
                orderId,
                statusCode: '201',
                grossAmount
              }).then((pendingSignature) => {
                cy.apiRequest({
                  method: 'POST',
                  url: `${API_URL}/pembayaran/midtrans/notifikasi`,
                  body: {
                    order_id: orderId,
                    status_code: '201',
                    gross_amount: grossAmount,
                    signature_key: pendingSignature,
                    transaction_status: 'pending'
                  }
                }).then((response) => {
                  expect(response.status).to.eq(200);
                });

                cy.task('db:getPayment', { pemesananId: booking.id }).then((payment) => {
                  expect(payment.status_pembayaran).to.eq('LUNAS');
                });
              });
            });
          });
        });
      });
    });
  });

  it('BE-26 - POST transaksi Midtrans dan sinkronisasi status berjalan untuk pemilik booking', () => {
    cy.getToken(USERS.pelanggan.email, USERS.pelanggan.password).then((token) => {
      cy.getPackageByName(PAKET.kopi).then((paket) => {
        cy.createBooking(token, paket.id, { jumlah_peserta: 2 }).then((created) => {
          const booking = created.body.data;

          cy.apiRequest({
            method: 'POST',
            url: `${API_URL}/pembayaran/${booking.id}/midtrans`,
            headers: auth(token),
            timeout: 30000
          }).then((response) => {
            expect(response.status).to.eq(200);
            expect(response.body.sukses).to.eq(true);
            expect(response.body.data.token).to.be.a('string').and.not.be.empty;
            expect(response.body.data.redirect_url).to.include('midtrans');
            expect(response.body.data.client_key).to.be.a('string').and.not.be.empty;

            const tokenValue = response.body.data.token;

            cy.apiRequest({
              method: 'POST',
              url: `${API_URL}/pembayaran/${booking.id}/midtrans`,
              headers: auth(token),
              timeout: 30000
            }).then((reused) => {
              expect(reused.status).to.eq(200);
              expect(reused.body.pesan).to.include('masih aktif');
              expect(reused.body.data.token).to.eq(tokenValue);
            });

            // Jalur positif: setelah transaksi Snap dibuat, sinkronisasi harus
            // mengembalikan status pending. Pada eksekusi final, Midtrans sandbox
            // mengembalikan 404 dari Core API sehingga skenario ini gagal secara
            // jujur; penyebabnya dicatat pada laporan, bukan diubah menjadi asersi
            // yang menerima respons 500.
            cy.apiRequest({
              method: 'POST',
              url: `${API_URL}/pembayaran/${booking.id}/midtrans/sinkron`,
              headers: auth(token),
              timeout: 30000
            }).then((sync) => {
              expect(sync.status).to.eq(200);
              expect(sync.body.sukses).to.eq(true);
              expect(sync.body.data.status_pembayaran).to.eq('BELUM_BAYAR');
              expect(sync.body.data.midtrans_status).to.eq('pending');
            });
          });

          cy.getToken(USERS.pelanggan2.email, USERS.pelanggan2.password).then(
            (otherToken) => {
              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/pembayaran/${booking.id}/midtrans`,
                headers: auth(otherToken)
              }).then((response) => {
                expect(response.status).to.eq(404);
                expect(response.body.pesan).to.include('Pemesanan tidak ditemukan');
              });

              cy.apiRequest({
                method: 'POST',
                url: `${API_URL}/pembayaran/${booking.id}/midtrans/sinkron`,
                headers: auth(otherToken)
              }).then((response) => {
                expect(response.status).to.eq(404);
                expect(response.body.pesan).to.include('Pemesanan tidak ditemukan');
              });
            }
          );

          cy.createBooking(token, paket.id, { jumlah_peserta: 1 }).then((fresh) => {
            cy.apiRequest({
              method: 'POST',
              url: `${API_URL}/pembayaran/${fresh.body.data.id}/midtrans/sinkron`,
              headers: auth(token)
            }).then((response) => {
              expect(response.status).to.eq(400);
              expect(response.body.pesan).to.include('Belum ada transaksi Midtrans');
            });
          });

          cy.getToken(USERS.admin.email, USERS.admin.password).then((adminToken) => {
            cy.apiRequest({
              method: 'POST',
              url: `${API_URL}/pembayaran/${booking.id}/midtrans`,
              headers: auth(adminToken)
            }).then((response) => {
              expect(response.status).to.eq(403);
            });
          });
        });
      });
    });
  });
});
