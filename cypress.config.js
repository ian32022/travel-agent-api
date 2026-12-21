const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const dotenv = require('dotenv');
const { defineConfig } = require('cypress');
const { uploadBuktiObject } = require('./config/supabaseStorage');

// Cypress tasks memakai database uji yang sama dengan backend Cypress.
dotenv.config({ path: path.join(__dirname, '.env.test') });
process.env.NODE_ENV = 'test';

const projectRoot = __dirname;
const apiUrl = 'http://localhost:5000/api';
const signatureSecret =
  process.env.MIDTRANS_SIGNATURE_SECRET_KEY || 'cypress_midtrans_signature_secret_2026';

const getPaymentByOrder = async (pemesananId) => {
  const { Pembayaran } = require('./models');
  return Pembayaran.findOne({ where: { pemesanan_id: pemesananId } });
};

module.exports = defineConfig({
  projectId: '9upwmk',
  video: false,
  screenshotOnRunFailure: true,
  screenshotsFolder: 'cypress/reports/screenshots',
  videosFolder: 'cypress/reports/videos',
  downloadsFolder: 'cypress/downloads',
  viewportWidth: 1366,
  viewportHeight: 768,
  defaultCommandTimeout: 12000,
  requestTimeout: 30000,
  responseTimeout: 30000,
  pageLoadTimeout: 60000,
  expose: {
    apiUrl,
    frontendUrl: 'http://localhost:5173'
  },
  reporter: 'cypress-mochawesome-reporter',
  reporterOptions: {
    reportDir: 'cypress/reports/mochawesome',
    reportFilename: 'index',
    reportPageTitle: 'Automation Testing Sahabat Wisata',
    charts: true,
    html: true,
    json: true,
    saveJson: true,
    embeddedScreenshots: true,
    inlineAssets: true,
    saveAllAttempts: false,
    overwrite: true,
    removeJsonsFolderAfterMerge: false
  },
  e2e: {
    baseUrl: 'http://localhost:5173',
    specPattern: 'cypress/e2e/**/*.cy.js',
    supportFile: 'cypress/support/e2e.js',
    testIsolation: true,
    setupNodeEvents(on, config) {
      require('cypress-mochawesome-reporter/plugin')(on);

      on('task', {
        async 'db:getPayment'({ pemesananId }) {
          const pembayaran = await getPaymentByOrder(pemesananId);
          return pembayaran ? pembayaran.toJSON() : null;
        },

        async 'db:setPaymentStatus'({ pemesananId, status }) {
          const pembayaran = await getPaymentByOrder(pemesananId);
          if (!pembayaran) throw new Error(`Pembayaran untuk pemesanan ${pemesananId} tidak ada.`);
          await pembayaran.update({ status_pembayaran: status });
          return pembayaran.toJSON();
        },

        async 'db:setMidtransSession'({ pemesananId, orderId, token, midtransStatus = 'pending' }) {
          const pembayaran = await getPaymentByOrder(pemesananId);
          if (!pembayaran) throw new Error(`Pembayaran untuk pemesanan ${pemesananId} tidak ada.`);
          await pembayaran.update({
            midtrans_order_id: orderId,
            snap_token: token,
            midtrans_status: midtransStatus,
            midtrans_transaction_id: null,
            midtrans_payment_type: null,
            midtrans_raw: null
          });
          return pembayaran.toJSON();
        },

        async 'db:setPaymentProof'({ pemesananId, status = 'SEDANG_DIKONFIRMASI' }) {
          const pembayaran = await getPaymentByOrder(pemesananId);
          if (!pembayaran) throw new Error(`Pembayaran untuk pemesanan ${pemesananId} tidak ada.`);

          const source = path.join(projectRoot, 'cypress', 'fixtures', 'bukti-cypress.png');
          const objectPath = 'uploads/bukti/cypress-test-bukti.png';
          await uploadBuktiObject({
            objectPath,
            buffer: fs.readFileSync(source),
            contentType: 'image/png',
            upsert: true
          });

          await pembayaran.update({
            bukti_path: objectPath,
            status_pembayaran: status,
            uploaded_at: new Date()
          });
          return pembayaran.toJSON();
        },

        'crypto:sha512'(value) {
          return crypto.createHash('sha512').update(String(value)).digest('hex');
        },

        async 'payment:uploadBukti'({
          token,
          pemesananId,
          filePath,
          filename = 'bukti-cypress.png',
          mimeType = 'image/png'
        }) {
          const absolutePath = path.resolve(projectRoot, filePath);
          const buffer = fs.readFileSync(absolutePath);
          const form = new FormData();
          form.append('bukti', new Blob([buffer], { type: mimeType }), filename);

          const response = await fetch(`${apiUrl}/pembayaran/${pemesananId}/bukti`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: form
          });

          let body = null;
          const text = await response.text();
          try {
            body = JSON.parse(text);
          } catch {
            body = text;
          }

          return { status: response.status, body };
        },

        'midtrans:signature'({ orderId, statusCode, grossAmount }) {
          const raw = `${orderId}${statusCode}${grossAmount}${signatureSecret}`;
          return crypto.createHash('sha512').update(raw).digest('hex');
        }
      });

      return config;
    }
  }
});
