const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Paket = sequelize.define('Paket', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  kategori_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'kategori',
      key: 'id'
    }
  },
  nama: {
    type: DataTypes.STRING,
    allowNull: false
  },
  deskripsi: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  harga: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: true
  },
  satuan: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'per orang'
  },
  fasilitas: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  tersedia: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true
  }
}, {
  tableName: 'paket',
  indexes: [
    {
      name: 'idx_paket_kategori_id',
      fields: ['kategori_id']
    }
  ]
});

module.exports = Paket;
