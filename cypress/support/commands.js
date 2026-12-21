import { API_URL } from './constants';
import { setLastApiSummary } from './testContext';
import { futureDate } from './utils';

Cypress.Commands.add('apiRequest', (options = {}) => {
  const method = String(options.method || 'GET').toUpperCase();

  return cy
    .request({
      failOnStatusCode: false,
      ...options
    })
    .then((response) => {
      setLastApiSummary({
        method,
        url: options.url,
        status: response.status,
        duration: response.duration
      });
      return response;
    });
});

Cypress.Commands.add('apiLogin', (email, password) => {
  return cy
    .request({
      method: 'POST',
      url: `${API_URL}/auth/login`,
      failOnStatusCode: false,
      body: { email, password }
    })
    .then((response) => {
      expect(response.status, `login ${email}`).to.eq(200);
      expect(response.body.sukses, `login ${email} sukses`).to.eq(true);
      return response.body.data;
    });
});

Cypress.Commands.add('getToken', (email, password) => {
  return cy.apiLogin(email, password).then((data) => data.token);
});

Cypress.Commands.add('loginViaApi', (email, password, visitPath = '/') => {
  cy.apiLogin(email, password).then(({ token, user }) => {
    cy.visit(visitPath, {
      onBeforeLoad(win) {
        win.localStorage.setItem('token', token);
        win.localStorage.setItem('user', JSON.stringify(user));
      }
    });
  });
});

Cypress.Commands.add('visitBlank', () => {
  cy.visit('/cypress-blank.html');
});

Cypress.Commands.add('getPackageByName', (nama) => {
  return cy
    .request({
      method: 'GET',
      url: `${API_URL}/paket`,
      failOnStatusCode: false
    })
    .then((response) => {
      expect(response.status, 'GET /paket').to.eq(200);
      const paket = (response.body.data || []).find((item) => item.nama === nama);
      if (!paket) {
        throw new Error(`Paket "${nama}" tidak ditemukan pada database uji.`);
      }
      return paket;
    });
});

Cypress.Commands.add('createBooking', (token, paketId, overrides = {}) => {
  return cy.request({
    method: 'POST',
    url: `${API_URL}/pemesanan`,
    failOnStatusCode: false,
    headers: { Authorization: `Bearer ${token}` },
    body: {
      paket_id: Number(paketId),
      jumlah_peserta: 2,
      tanggal_kegiatan: futureDate(14),
      metode_pembayaran: 'MIDTRANS',
      ...overrides
    }
  });
});
