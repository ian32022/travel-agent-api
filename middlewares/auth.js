const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({
      sukses: false,
      pesan: 'Akses ditolak. Token otentikasi tidak disediakan.'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({
      sukses: false,
      pesan: 'Token otentikasi tidak valid atau telah kedaluwarsa.'
    });
  }
};

const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        sukses: false,
        pesan: 'Akses ditolak. Anda tidak memiliki izin untuk mengakses resource ini.'
      });
    }
    next();
  };
};

module.exports = {
  authenticateToken,
  authorizeRoles
};
