// Secure Connect and Communication Platform - Lab 4 (Web Dev III)
// Start with:  node server.js   (or  npm start)

require('dotenv').config({ quiet: true });

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const db = require('./config/db');
const registerListeners = require('./events/listeners');
const setupChat = require('./socket/chat');
const authRoutes = require('./routes/auth');
const notesRoutes = require('./routes/notes');
const adminRoutes = require('./routes/admin');

const PORT = process.env.PORT || 5000;

// the app cannot run safely without a secret
if (!process.env.JWT_SECRET) {
  console.error('[server] JWT_SECRET is missing. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

try {
  db.connectDB();
} catch (err) {
  console.error('[server] ' + err.message);
  process.exit(1);
}

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'))); // small chat test page

app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/admin', adminRoutes);

// unknown url
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// any error that was not handled in a route
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON in request body' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large' });
  }

  console.error('[server error]', err);
  res.status(500).json({ message: 'Something went wrong' });
});

registerListeners(io);
setupChat(io);

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error('[server] port ' + PORT + ' is already in use. Change PORT in .env');
  } else {
    console.error('[server] ' + err.message);
  }
  process.exit(1);
});

server.listen(PORT, () => {
  console.log('[server] listening on http://localhost:' + PORT);
});
