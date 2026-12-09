require('dotenv').config();
const { Sequelize } = require('sequelize');
const mysql = require('mysql2/promise');

const isTestEnv = process.env.NODE_ENV === 'test';
const dbHost = process.env.DB_HOST || 'localhost';
const dbPort = process.env.DB_PORT || 3306;
const dbUser = process.env.DB_USER || 'root';
const dbPass = process.env.DB_PASS || '';
const dbName = isTestEnv
  ? (process.env.DB_NAME_TEST || 'travel_agent_test').trim()
  : (process.env.DB_NAME || 'travel_agent').trim();

const isValidTestDatabaseName = (name) => {
  const normalized = String(name || '').trim();
  return Boolean(normalized) && /test/i.test(normalized) && normalized.toLowerCase() !== 'travel_agent';
};

if (isTestEnv && !isValidTestDatabaseName(dbName)) {
  throw new Error(
    `PENOLAKAN KEAMANAN TES: Database "${dbName}" bukan database khusus tes. ` +
      'Set DB_NAME_TEST dengan nama database tes (mis. travel_agent_test) agar data asli tidak tersentuh.'
  );
}

const sequelize = new Sequelize(dbName, dbUser, dbPass, {
  host: dbHost,
  port: dbPort,
  dialect: 'mysql',
  logging: false,
  timezone: '+07:00',
  dialectOptions: {
    timezone: '+07:00'
  },
  define: {
    timestamps: true,
    underscored: true
  }
});

async function ensureDatabaseExists() {
  const connection = await mysql.createConnection({
    host: dbHost,
    port: dbPort,
    user: dbUser,
    password: dbPass
  });
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\`;`);
  await connection.end();
}

module.exports = {
  sequelize,
  ensureDatabaseExists,
  dbName,
  isValidTestDatabaseName
};
