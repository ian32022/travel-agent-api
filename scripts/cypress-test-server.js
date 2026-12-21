/**
 * Menjalankan backend memakai .env.test (NODE_ENV=test + database khusus Cypress).
 * Tidak mengubah server.js; seluruh override dilakukan lewat environment.
 */
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env.test') });
process.env.NODE_ENV = 'test';

const { dbName } = require('../config/database');

if (!/test/i.test(dbName) || !/cypress/i.test(dbName)) {
  console.error(`[cypress-server] Ditolak: database "${dbName}" bukan database Cypress.`);
  process.exit(1);
}

console.log(`[cypress-server] NODE_ENV=${process.env.NODE_ENV}`);
console.log(`[cypress-server] Database=${dbName}`);
console.log(`[cypress-server] Port=${process.env.PORT || 5000}`);

require('../server').startServer();
