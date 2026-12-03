// All the "when X happens, do Y" code is here (event driven part of the lab).

const events = require('./appEvents');

function registerListeners(io) {
  // ----- user events -----
  events.on('user:signup', (user) => {
    console.log('[event] new user signed up: ' + user.username + ' (' + user.role + ')');
  });

  events.on('user:login', (user) => {
    console.log('[event] user logged in: ' + user.username);
  });

  // ----- note events (also pushes a real time notification to the owner) -----
  function notify(ownerId, text, note) {
    io.to('user:' + ownerId).emit('notification', { message: text, note: note });
  }

  events.on('note:created', (note) => {
    console.log('[event] note created: "' + note.title + '"');
    notify(note.owner, 'Note created: ' + note.title, note);
  });

  events.on('note:updated', (note) => {
    console.log('[event] note updated: "' + note.title + '"');
    notify(note.owner, 'Note updated: ' + note.title, note);
  });

  events.on('note:deleted', (note) => {
    console.log('[event] note deleted: "' + note.title + '"');
    notify(note.owner, 'Note deleted: ' + note.title, note);
  });

  // ----- socket / chat events (these print the console output of Fig 3) -----
  events.on('socket:connected', (socket) => {
    console.log('User connected: ' + socket.id);
  });

  events.on('socket:disconnected', (socket) => {
    console.log('User disconnected: ' + socket.id);
  });

  events.on('chat:join', (info) => {
    console.log(info.socketId + ' joined room ' + info.room);
  });

  events.on('chat:leave', (info) => {
    console.log(info.socketId + ' left room ' + info.room);
  });

  events.on('chat:message', (msg) => {
    console.log('[' + msg.room + '] ' + msg.user + ': ' + msg.message);
  });
}

module.exports = registerListeners;
