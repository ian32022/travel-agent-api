const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Pemesanan = sequelize.define('Pemesanan', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  kode: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  paket_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'paket',
      key: 'id'
    }
  },
  jumlah_peserta: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  tanggal_kegiatan: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  catatan: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  metode_pembayaran: {
    type: DataTypes.STRING,
    allowNull: true
  },
  total_biaya: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  status_booking: {
    type: DataTypes.ENUM('MENUNGGU', 'DIKONFIRMASI', 'SELESAI', 'DIBATALKAN'),
    allowNull: false,
    defaultValue: 'MENUNGGU'
  }
}, {
  tableName: 'pemesanan',
  indexes: [
    {
      name: 'idx_pemesanan_created_at',
      fields: ['created_at']
    },
    {
      name: 'idx_pemesanan_user_id',
      fields: ['user_id']
    },
    {
      name: 'idx_pemesanan_status_booking',
      fields: ['status_booking']
    },
    {
      name: 'idx_pemesanan_paket_id',
      fields: ['paket_id']
    }
  ]
});

module.exports = Pemesanan;
