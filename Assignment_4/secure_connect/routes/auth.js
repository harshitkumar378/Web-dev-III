// POST /api/auth/signup   - make a new account
// POST /api/auth/login    - get a JWT token
// POST /api/auth/logout   - remove the token cookie
// GET  /api/auth/me       - who am I (protected)

const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const events = require('../events/appEvents');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

router.post('/signup', async (req, res) => {
  try {
    const { username, email, password } = req.body || {};

    // ----- validation -----
    if (typeof username !== 'string' || !/^[A-Za-z0-9_.-]{3,30}$/.test(username.trim())) {
      return res.status(400).json({ message: 'Username must be 3-30 characters (letters, numbers, _ . -)' });
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ message: 'Please enter a valid email' });
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 72) {
      return res.status(400).json({ message: 'Password must be 6 to 72 characters' });
    }

    const cleanName = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    // ----- hash the password (never save the real one) -----
    const hash = await bcrypt.hash(password, Number(process.env.SALT_ROUNDS) || 10);

    // ----- duplicate check (done right before saving) -----
    if (db.users.findOne((u) => u.email === cleanEmail)) {
      return res.status(409).json({ message: 'Email is already registered' });
    }
    if (db.users.findOne((u) => u.username.toLowerCase() === cleanName.toLowerCase())) {
      return res.status(409).json({ message: 'Username is already taken' });
    }

    // the email written in .env as ADMIN_EMAIL becomes admin, everybody else is a normal user
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const role = cleanEmail === adminEmail ? 'admin' : 'user';

    const user = db.users.create({ username: cleanName, email: cleanEmail, password: hash, role: role });
    events.emit('user:signup', user);

    res.status(201).json({
      message: 'User registered',
      id: user._id,
      username: user.username,
      email: user.email,
    });
  } catch (err) {
    console.error('[signup error]', err);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = db.users.findOne((u) => u.email === email.trim().toLowerCase());
    const passwordOk = user ? await bcrypt.compare(password, user.password) : false;

    // same message for wrong email and wrong password
    if (!passwordOk) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { id: user._id, username: user.username, role: user.role },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    );

    // also keep the token in a cookie (the Postman screenshot uses a "token" cookie)
    const expiresAt = new Date(jwt.decode(token).exp * 1000);
    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      expires: expiresAt,
    });

    events.emit('user:login', user);

    res.status(200).json({
      message: 'Login successful',
      token: token,
      user: { id: user._id, username: user.username, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error('[login error]', err);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out' });
});

router.get('/me', verifyToken, (req, res) => {
  const user = db.users.findById(req.user.id);
  res.json({ id: user._id, username: user.username, email: user.email, role: user.role });
});

module.exports = router;
