const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Sequelize } = require('sequelize');
const { User } = require('../models');

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const register = async (req, res) => {
  try {
    const { nama_lengkap, email, no_telepon, password } = req.body;
    const normalizedEmail = normalizeEmail(email);

    const existingUser = await User.findOne({ where: { email: normalizedEmail } });
    if (existingUser) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Email sudah terdaftar.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Role selalu PELANGGAN untuk pendaftaran mandiri
    const newUser = await User.create({
      nama_lengkap,
      email: normalizedEmail,
      no_telepon,
      password_hash,
      role: 'PELANGGAN'
    });

    return res.status(201).json({
      sukses: true,
      pesan: 'Registrasi berhasil.',
      data: {
        id: newUser.id,
        nama_lengkap: newUser.nama_lengkap,
        email: newUser.email,
        no_telepon: newUser.no_telepon,
        role: newUser.role
      }
    });
  } catch (error) {
    if (error instanceof Sequelize.UniqueConstraintError) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Email sudah terdaftar.'
      });
    }

    console.error('Error saat registrasi:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat registrasi.'
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = normalizeEmail(email);

    const user = await User.findOne({ where: { email: normalizedEmail } });
    if (!user) {
      return res.status(401).json({
        sukses: false,
        pesan: 'Email atau kata sandi salah.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        sukses: false,
        pesan: 'Email atau kata sandi salah.'
      });
    }

    const payload = {
      id: user.id,
      email: user.email,
      role: user.role
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: '1d'
    });

    return res.status(200).json({
      sukses: true,
      pesan: 'Login berhasil.',
      data: {
        token,
        role: user.role,
        user: {
          id: user.id,
          nama_lengkap: user.nama_lengkap,
          email: user.email,
          no_telepon: user.no_telepon,
          role: user.role
        }
      }
    });
  } catch (error) {
    console.error('Error saat login:', error);
    return res.status(500).json({
      sukses: false,
      pesan: 'Terjadi kesalahan pada server saat login.'
    });
  }
};

module.exports = {
  register,
  login
};
