// One shared EventEmitter for the whole app.
// Routes and chat code just call events.emit('something', data)
// and the listeners in events/listeners.js react to it.

const EventEmitter = require('events');

module.exports = new EventEmitter();
