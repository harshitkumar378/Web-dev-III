// A very small database that saves everything in a JSON file.
// (The lab says "MongoDB / any preferred database", so this is my pick.)
// Every document gets a 24 character _id, createdAt and updatedAt,
// so the output looks the same as MongoDB documents.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let dbFile;
let data = { users: [], notes: [] };

function save() {
  fs.writeFileSync(dbFile, JSON.stringify(data, null, 2));
}

// call this once when the server starts
function connectDB() {
  dbFile = path.resolve(process.env.DB_FILE || './data/db.json');
  fs.mkdirSync(path.dirname(dbFile), { recursive: true });

  if (fs.existsSync(dbFile)) {
    try {
      const saved = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
      data.users = saved.users || [];
      data.notes = saved.notes || [];
    } catch (err) {
      throw new Error('Database file is damaged: ' + dbFile + ' (delete it to start fresh)');
    }
  } else {
    save();
  }
}

function newId() {
  return crypto.randomBytes(12).toString('hex');
}

function collection(name) {
  return {
    all() {
      return data[name];
    },
    findById(id) {
      return data[name].find((doc) => doc._id === id) || null;
    },
    findOne(test) {
      return data[name].find(test) || null;
    },
    find(test) {
      return data[name].filter(test);
    },
    create(fields) {
      const now = new Date().toISOString();
      const doc = { _id: newId(), ...fields, createdAt: now, updatedAt: now };
      data[name].push(doc);
      save();
      return doc;
    },
    update(id, changes) {
      const doc = data[name].find((d) => d._id === id);
      if (!doc) return null;
      Object.assign(doc, changes, { updatedAt: new Date().toISOString() });
      save();
      return doc;
    },
    remove(id) {
      const index = data[name].findIndex((d) => d._id === id);
      if (index === -1) return false;
      data[name].splice(index, 1);
      save();
      return true;
    },
  };
}

module.exports = {
  connectDB,
  users: collection('users'),
  notes: collection('notes'),
};
