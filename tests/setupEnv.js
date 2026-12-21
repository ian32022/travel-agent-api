const dotenv = require('dotenv');

dotenv.config();

// Paksa mode test dan database khusus tes agar data asli tidak tersentuh.
process.env.NODE_ENV = 'test';
if (!process.env.DB_NAME_TEST) {
  process.env.DB_NAME_TEST = 'travel_agent_test';
}

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test_jwt_secret_travel_agent_cv_sahabat_2026';
}

if (!process.env.MIDTRANS_SERVER_KEY) {
  process.env.MIDTRANS_SERVER_KEY = 'SB-Mid-server-jest-test-key';
}

if (!process.env.MIDTRANS_CLIENT_KEY) {
  process.env.MIDTRANS_CLIENT_KEY = 'SB-Mid-client-jest-test-key';
}

if (!process.env.MIDTRANS_SIGNATURE_SECRET_KEY) {
  process.env.MIDTRANS_SIGNATURE_SECRET_KEY = process.env.MIDTRANS_SERVER_KEY;
}

if (!process.env.MIDTRANS_IS_PRODUCTION) {
  process.env.MIDTRANS_IS_PRODUCTION = 'false';
}
