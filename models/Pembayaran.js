const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Pembayaran = sequelize.define('Pembayaran', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  pemesanan_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'pemesanan',
      key: 'id'
    }
  },
  status_pembayaran: {
    type: DataTypes.ENUM('BELUM_BAYAR', 'SEDANG_DIKONFIRMASI', 'LUNAS', 'DITOLAK'),
    allowNull: false,
    defaultValue: 'BELUM_BAYAR'
  },
  bukti_path: {
    type: DataTypes.STRING,
    allowNull: true
  },
  uploaded_at: {
    type: DataTypes.DATE,
    allowNull: true
  },
  verified_at: {
    type: DataTypes.DATE,
    allowNull: true
  },
  diverifikasi_oleh: {
    type: DataTypes.STRING,
    allowNull: true
  },
  midtrans_order_id: {
    type: DataTypes.STRING,
    allowNull: true
  },
  snap_token: {
    type: DataTypes.STRING,
    allowNull: true
  },
  midtrans_transaction_id: {
    type: DataTypes.STRING,
    allowNull: true
  },
  midtrans_payment_type: {
    type: DataTypes.STRING,
    allowNull: true
  },
  midtrans_status: {
    type: DataTypes.STRING,
    allowNull: true
  },
  midtrans_raw: {
    type: DataTypes.JSON,
    allowNull: true
  }
}, {
  tableName: 'pembayaran',
  indexes: [
    {
      name: 'idx_pembayaran_status',
      fields: ['status_pembayaran']
    },
    {
      name: 'idx_pembayaran_verified_at',
      fields: ['verified_at']
    },
    {
      // Satu pemesanan hanya boleh memiliki satu pembayaran.
      // Index eksplisit agar sequelize.sync() juga menerapkannya pada tabel yang sudah ada.
      name: 'uniq_pembayaran_pemesanan_id',
      unique: true,
      fields: ['pemesanan_id']
    },
    {
      name: 'uniq_pembayaran_midtrans_order_id',
      unique: true,
      fields: ['midtrans_order_id']
    }
  ]
});

module.exports = Pembayaran;
