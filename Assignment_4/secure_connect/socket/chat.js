// Real time chat with Socket.IO.
//
// Client -> server events:   joinRoom (room)   leaveRoom (room)   chatMessage ({ room, message })
// Server -> client events:   chatMessage   systemMessage   chatError   notification

const events = require('../events/appEvents');
const { getToken, getUserFromToken } = require('../middleware/auth');

// room names: letters, numbers, - and _ only (max 30)
function cleanRoom(room) {
  if (typeof room !== 'string') return null;
  const name = room.trim().toLowerCase();
  return /^[a-z0-9_-]{1,30}$/.test(name) ? name : null;
}

function setupChat(io) {
  // Only logged in users can connect. The token can be sent as
  // io({ auth: { token } }), as a Bearer header, or from the "token" cookie.
  io.use((socket, next) => {
    const authToken = socket.handshake.auth ? socket.handshake.auth.token : null;
    const token = (typeof authToken === 'string' && authToken) || getToken(socket.handshake.headers);

    if (!token) {
      return next(new Error('No token provided'));
    }

    const user = getUserFromToken(token);
    if (!user) {
      return next(new Error('Invalid or expired token'));
    }

    socket.user = user;
    next();
  });

  function joinRoom(socket, room) {
    if (socket.rooms.has(room)) return;

    socket.join(room);
    events.emit('chat:join', { socketId: socket.id, room: room, user: socket.user.username });

    io.to(room).emit('systemMessage', {
      room: room,
      message: socket.user.username + ' joined the room',
      time: new Date().toISOString(),
    });
  }

  io.on('connection', (socket) => {
    events.emit('socket:connected', socket);

    // personal room, used to send notifications (for example when a note is created)
    socket.join('user:' + socket.user.id);

    // everybody starts in the general room
    joinRoom(socket, 'general');

    socket.on('joinRoom', (roomName) => {
      const room = cleanRoom(roomName);
      if (!room) {
        return socket.emit('chatError', 'Room name can only have letters, numbers, - and _ (max 30)');
      }
      joinRoom(socket, room);
    });

    socket.on('leaveRoom', (roomName) => {
      const room = cleanRoom(roomName);
      if (!room || !socket.rooms.has(room)) {
        return socket.emit('chatError', 'You are not in that room');
      }

      socket.leave(room);
      events.emit('chat:leave', { socketId: socket.id, room: room, user: socket.user.username });

      io.to(room).emit('systemMessage', {
        room: room,
        message: socket.user.username + ' left the room',
        time: new Date().toISOString(),
      });
      socket.emit('systemMessage', {
        room: room,
        message: 'You left the room',
        time: new Date().toISOString(),
      });
    });

    socket.on('chatMessage', (data) => {
      if (!data || typeof data !== 'object') {
        return socket.emit('chatError', 'Send an object like { room, message }');
      }

      const room = cleanRoom(data.room);
      const text = typeof data.message === 'string' ? data.message.trim() : '';

      if (!room) return socket.emit('chatError', 'Invalid room name');
      if (!socket.rooms.has(room)) return socket.emit('chatError', 'Join the room first');
      if (!text) return socket.emit('chatError', 'Message cannot be empty');
      if (text.length > 500) return socket.emit('chatError', 'Message is too long (max 500 characters)');

      const msg = {
        room: room,
        user: socket.user.username,
        message: text,
        time: new Date().toISOString(),
      };

      io.to(room).emit('chatMessage', msg);
      events.emit('chat:message', msg);
    });

    // tell the other people in the rooms that this user is leaving
    socket.on('disconnecting', () => {
      for (const room of socket.rooms) {
        if (room === socket.id || room.startsWith('user:')) continue;
        socket.to(room).emit('systemMessage', {
          room: room,
          message: socket.user.username + ' went offline',
          time: new Date().toISOString(),
        });
      }
    });

    socket.on('disconnect', () => {
      events.emit('socket:disconnected', socket);
    });
  });
}

module.exports = setupChat;
