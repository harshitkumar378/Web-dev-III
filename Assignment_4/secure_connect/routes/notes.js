// Notes API - every route needs a valid token, and you only see your own notes.
//
// POST   /api/notes       - create a note
// GET    /api/notes       - list my notes
// GET    /api/notes/:id   - get one note
// PUT    /api/notes/:id   - update a note
// DELETE /api/notes/:id   - delete a note

const express = require('express');
const db = require('../config/db');
const events = require('../events/appEvents');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// every route below needs login
router.use(verifyToken);

// finds the note from :id and checks that it belongs to the logged in user
function loadMyNote(req, res, next) {
  const note = db.notes.findById(req.params.id);
  if (!note) {
    return res.status(404).json({ message: 'Note not found' });
  }
  if (note.owner !== req.user.id) {
    return res.status(403).json({ message: 'You can only access your own notes' });
  }
  req.note = note;
  next();
}

// returns an error text, or null if the value is fine
function checkText(value, fieldName, maxLength) {
  if (typeof value !== 'string' || value.trim() === '') {
    return fieldName + ' must be a non-empty text';
  }
  if (value.trim().length > maxLength) {
    return fieldName + ' must be at most ' + maxLength + ' characters';
  }
  return null;
}

router.post('/', (req, res) => {
  const { title, content } = req.body || {};

  const problem = checkText(title, 'title', 100) || checkText(content, 'content', 5000);
  if (problem) {
    return res.status(400).json({ message: problem });
  }

  const note = db.notes.create({ title: title.trim(), content: content.trim(), owner: req.user.id });
  events.emit('note:created', note);

  res.status(201).json(note);
});

router.get('/', (req, res) => {
  const myNotes = db.notes.find((n) => n.owner === req.user.id);
  res.status(200).json(myNotes);
});

router.get('/:id', loadMyNote, (req, res) => {
  res.status(200).json(req.note);
});

router.put('/:id', loadMyNote, (req, res) => {
  const { title, content } = req.body || {};

  if (title === undefined && content === undefined) {
    return res.status(400).json({ message: 'Send a title or content to update' });
  }

  const changes = {};
  if (title !== undefined) {
    const problem = checkText(title, 'title', 100);
    if (problem) return res.status(400).json({ message: problem });
    changes.title = title.trim();
  }
  if (content !== undefined) {
    const problem = checkText(content, 'content', 5000);
    if (problem) return res.status(400).json({ message: problem });
    changes.content = content.trim();
  }

  const updated = db.notes.update(req.note._id, changes);
  events.emit('note:updated', updated);

  res.status(200).json(updated);
});

router.delete('/:id', loadMyNote, (req, res) => {
  db.notes.remove(req.note._id);
  events.emit('note:deleted', req.note);

  res.status(200).json({ message: 'Note deleted' });
});

module.exports = router;
