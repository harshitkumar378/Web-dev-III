// Everything about checking the JWT token lives here.

const jwt = require('jsonwebtoken');
const db = require('../config/db');

// read one cookie from the "Cookie" header (no cookie-parser library allowed)
function readCookie(headers, name) {
  const header = headers.cookie;
  if (!header) return null;

  const parts = header.split(';');
  for (const part of parts) {
    const pieces = part.trim().split('=');
    if (pieces[0] === name) {
      const value = pieces.slice(1).join('=');
      try {
        return decodeURIComponent(value);
      } catch (err) {
        return value;
      }
    }
  }
  return null;
}

// token can come from "Authorization: Bearer <token>" or from the "token" cookie
function getToken(headers) {
  const auth = headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return readCookie(headers, 'token');
}

// returns the user for a good token, or null for a bad / expired token
function getUserFromToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    return null;
  }

  const user = db.users.findById(payload.id);
  if (!user) return null; // user was deleted after the token was made

  return { id: user._id, username: user.username, role: user.role };
}

// protects a route: user must be logged in
function verifyToken(req, res, next) {
  const token = getToken(req.headers);
  if (!token) {
    return res.status(403).json({ message: 'No token provided' });
  }

  const user = getUserFromToken(token);
  if (!user) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  req.user = user;
  next();
}

// RBAC: only let some roles in, example requireRole('admin')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied: ' + roles.join(' or ') + ' only' });
    }
    next();
  };
}

module.exports = { getToken, getUserFromToken, verifyToken, requireRole };
