const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  nama_lengkap: {
    type: DataTypes.STRING,
    allowNull: false
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    set(value) {
      this.setDataValue('email', String(value || '').trim().toLowerCase());
    },
    validate: {
      isEmail: true
    }
  },
  no_telepon: {
    type: DataTypes.STRING,
    allowNull: false
  },
  password_hash: {
    type: DataTypes.STRING,
    allowNull: false
  },
  role: {
    type: DataTypes.ENUM('PELANGGAN', 'ADMIN', 'PEMILIK'),
    allowNull: false,
    defaultValue: 'PELANGGAN'
  }
}, {
  tableName: 'users'
});

module.exports = User;
