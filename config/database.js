require('dotenv').config();
const { Sequelize } = require('sequelize');

const isTestEnv = process.env.NODE_ENV === 'test';
const dbHost = process.env.DB_HOST || 'localhost';
const parsedDbPort = Number.parseInt(process.env.DB_PORT || '5432', 10);
const dbPort = Number.isInteger(parsedDbPort) && parsedDbPort > 0 ? parsedDbPort : 5432;
const dbUser = process.env.DB_USER || 'postgres';
const dbPass = process.env.DB_PASS || '';
const dbName = isTestEnv
  ? (process.env.DB_NAME_TEST || 'travel_agent_test').trim()
  : (process.env.DB_NAME || 'postgres').trim();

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

const useSsl = String(process.env.DB_SSL || 'true').trim().toLowerCase() !== 'false';
const dialectOptions = useSsl
  ? {
      ssl: {
        require: true,
        rejectUnauthorized: false
      }
    }
  : {};

const commonOptions = {
  dialect: 'postgres',
  dialectModule: require('pg'),
  logging: false,
  timezone: '+07:00',
  dialectOptions,
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000
  },
  define: {
    timestamps: true,
    underscored: true
  }
};

// Mode tes selalu memakai kredensial DB_* dan DB_NAME_TEST yang dijaga guard,
// bukan DATABASE_URL milik production.
const stripSslModeParams = (rawUrl) => {
  try {
    const url = new URL(rawUrl);
    url.searchParams.delete('sslmode');
    url.searchParams.delete('ssl');
    return url.toString();
  } catch (error) {
    return rawUrl;
  }
};

const rawDatabaseUrl = !isTestEnv ? (process.env.DATABASE_URL || '').trim() : '';
const databaseUrl = rawDatabaseUrl ? stripSslModeParams(rawDatabaseUrl) : '';

const sequelize = databaseUrl
  ? new Sequelize(databaseUrl, commonOptions)
  : new Sequelize(dbName, dbUser, dbPass, {
      ...commonOptions,
      host: dbHost,
      port: dbPort
    });

module.exports = {
  sequelize,
  dbName,
  isValidTestDatabaseName
};
