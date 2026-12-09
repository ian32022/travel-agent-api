const { sequelize } = require('../config/database');
const User = require('./User');
const Kategori = require('./Kategori');
const Paket = require('./Paket');
const Pemesanan = require('./Pemesanan');
const Pembayaran = require('./Pembayaran');

// Relasi Kategori - Paket
Kategori.hasMany(Paket, { foreignKey: 'kategori_id', as: 'paket' });
Paket.belongsTo(Kategori, { foreignKey: 'kategori_id', as: 'kategori' });

// Relasi User - Pemesanan
User.hasMany(Pemesanan, { foreignKey: 'user_id', as: 'pemesanan' });
Pemesanan.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// Relasi Paket - Pemesanan
Paket.hasMany(Pemesanan, { foreignKey: 'paket_id', as: 'pemesanan' });
Pemesanan.belongsTo(Paket, { foreignKey: 'paket_id', as: 'paket' });

// Relasi Pemesanan - Pembayaran
Pemesanan.hasOne(Pembayaran, { foreignKey: 'pemesanan_id', as: 'pembayaran' });
Pembayaran.belongsTo(Pemesanan, { foreignKey: 'pemesanan_id', as: 'pemesanan' });

module.exports = {
  sequelize,
  User,
  Kategori,
  Paket,
  Pemesanan,
  Pembayaran
};
