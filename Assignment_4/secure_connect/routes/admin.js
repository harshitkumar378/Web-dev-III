// Admin only routes (RBAC). A normal user gets 403 here.
//
// GET    /api/admin/users            - list all users
// PUT    /api/admin/users/:id/role   - make someone admin / user
// DELETE /api/admin/users/:id        - delete a user (and their notes)
// GET    /api/admin/notes            - list every note
// DELETE /api/admin/notes/:id        - delete any note

const express = require('express');
const db = require('../config/db');
const events = require('../events/appEvents');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// first check the token, then check the role
router.use(verifyToken, requireRole('admin'));

// users without the password hash
function publicUser(user) {
  return {
    _id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

router.get('/users', (req, res) => {
  res.json(db.users.all().map(publicUser));
});

router.put('/users/:id/role', (req, res) => {
  const { role } = req.body || {};

  if (role !== 'admin' && role !== 'user') {
    return res.status(400).json({ message: 'Role must be "admin" or "user"' });
  }
  if (req.params.id === req.user.id) {
    return res.status(400).json({ message: 'You cannot change your own role' });
  }

  const user = db.users.update(req.params.id, { role: role });
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }
  res.json(publicUser(user));
});

router.delete('/users/:id', (req, res) => {
  if (req.params.id === req.user.id) {
    return res.status(400).json({ message: 'You cannot delete your own account' });
  }

  const user = db.users.findById(req.params.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  // remove the notes of that user too
  db.notes.find((n) => n.owner === user._id).forEach((n) => db.notes.remove(n._id));
  db.users.remove(user._id);

  res.json({ message: 'User deleted' });
});

router.get('/notes', (req, res) => {
  res.json(db.notes.all());
});

router.delete('/notes/:id', (req, res) => {
  const note = db.notes.findById(req.params.id);
  if (!note) {
    return res.status(404).json({ message: 'Note not found' });
  }

  db.notes.remove(note._id);
  events.emit('note:deleted', note);

  res.json({ message: 'Note deleted' });
});

module.exports = router;
