# Lab 4 - Secure Connect and Communication Platform

Course: Web Dev III | Unit 4

A Node.js + Express backend where users can sign up, log in, use a protected Notes API
and chat in real time with Socket.IO.

Only the libraries from the lab sheet are used: **express, jsonwebtoken, bcrypt, dotenv, socket.io**
(plus Node's own `events`, `fs`, `crypto`, `http`, `path`). No auth boilerplate, no starter kit.

## How to run

1. Install Node.js (version 18 or newer).
2. Open a terminal in this folder and run:

```
npm install
npm start
```

3. You should see:

```
[server] listening on http://localhost:5000
```

Create your local `.env` from `.env.example` and replace `JWT_SECRET` with a long random value. The real `.env` is intentionally not included in the ZIP.

Open **http://localhost:5000**. The Stitch-designed interface includes account signup/login, authenticated real-time rooms, private Notes CRUD, theme switching, and admin user-role controls. Open a second browser/private window and log in with another account to test live chat.

## .env values (dotenv)

| Name | What it does |
| --- | --- |
| PORT | port of the server (5000) |
| JWT_SECRET | secret used to sign the tokens |
| JWT_EXPIRES_IN | how long a token is valid, for example `1d` or `2h` |
| SALT_ROUNDS | bcrypt cost (10) |
| ADMIN_EMAIL | the account that signs up with this email gets the `admin` role |
| DB_FILE | file where the data is saved |

## Database

The lab allows "MongoDB / any preferred database". I used a small JSON file database
(`config/db.js`, saved in `data/db.json`) so the project runs anywhere without installing a
database server. Every record has an `_id`, `createdAt` and `updatedAt` like MongoDB documents.
Data stays saved after the server restarts.

## API

Token: after login send it as `Authorization: Bearer <token>` **or** as the `token` cookie
(the login response sets this cookie automatically, Postman keeps it).

| Method | URL | Needs token | Description |
| --- | --- | --- | --- |
| POST | /api/auth/signup | no | create account |
| POST | /api/auth/login | no | returns the JWT token |
| POST | /api/auth/logout | no | clears the token cookie |
| GET | /api/auth/me | yes | shows the logged in user |
| POST | /api/notes | yes | create a note |
| GET | /api/notes | yes | list my notes |
| GET | /api/notes/:id | yes | get one note |
| PUT | /api/notes/:id | yes | update a note |
| DELETE | /api/notes/:id | yes | delete a note |
| GET | /api/admin/users | admin | list all users |
| PUT | /api/admin/users/:id/role | admin | change role (`admin` / `user`) |
| DELETE | /api/admin/users/:id | admin | delete a user and their notes |
| GET | /api/admin/notes | admin | list all notes |
| DELETE | /api/admin/notes/:id | admin | delete any note |

Status codes used: 200, 201, 400 (bad input), 401 (wrong / expired token or wrong password),
403 (no token, not your note, not an admin), 404, 409 (email or username already used).

## Test it like the lab figures

**Fig 1 - Signup and login** (Postman)

`POST http://localhost:5000/api/auth/signup`, Body -> raw -> JSON

```json
{ "username": "victor", "email": "victor@example.com", "password": "123456" }
```

Response `201 Created`:

```json
{ "message": "User registered", "id": "...", "username": "victor", "email": "victor@example.com" }
```

Then `POST http://localhost:5000/api/auth/login` with the email and password.
The response has the `token`.

**Fig 2 - Notes API blocked without a token**

`GET http://localhost:5000/api/notes` with no token returns `403 Forbidden`:

```json
{ "message": "No token provided" }
```

After login (cookie saved by Postman, or add the header `Authorization: Bearer <token>`)
create a note with `POST /api/notes`:

```json
{ "title": "My First Note", "content": "This is my first note of web dev -III" }
```

and then `GET /api/notes` returns `200 OK` with the list of your notes.

**Fig 3 - Real time chat logged in the server console**

Open http://localhost:5000 in two tabs, sign up / log in with two users and send messages.
The server console prints:

```
User connected: <socket id>
<socket id> joined room general
[general] Aditi: Hey team, backend is ready
[general] Rohan: Testing chat now...
```

## Socket.IO events

Connect with the token: `io({ auth: { token } })` (a Bearer header or the cookie also work).
A connection without a valid token is rejected.

| Direction | Event | Data |
| --- | --- | --- |
| client -> server | `joinRoom` | room name |
| client -> server | `leaveRoom` | room name |
| client -> server | `chatMessage` | `{ room, message }` |
| server -> client | `chatMessage` | `{ room, user, message, time }` |
| server -> client | `systemMessage` | `{ room, message, time }` (someone joined / left) |
| server -> client | `chatError` | error text |
| server -> client | `notification` | `{ message, note }` (when your note is created / updated / deleted) |

Everyone joins the room `general` automatically.

## Event driven part (EventEmitter)

`events/appEvents.js` is one shared Node `EventEmitter`. The routes and the chat code only
call `events.emit(...)`, and `events/listeners.js` decides what happens:

- `user:signup`, `user:login` - print a log line
- `note:created`, `note:updated`, `note:deleted` - print a log line and send a live
  `notification` to all open sockets of the note owner
- `socket:connected`, `socket:disconnected`, `chat:join`, `chat:leave`, `chat:message` -
  print the chat log lines of Fig 3

## Where each lab topic is

| Topic | File |
| --- | --- |
| bcrypt hashing / compare | `routes/auth.js` |
| JWT create + verify | `routes/auth.js`, `middleware/auth.js` |
| Protected routes | `middleware/auth.js` (`verifyToken`) |
| RBAC | `middleware/auth.js` (`requireRole`), `routes/admin.js` |
| Notes CRUD | `routes/notes.js` |
| dotenv | `server.js`, `.env` |
| Socket.IO | `socket/chat.js` |
| EventEmitter | `events/` |

## Folder structure

```
secure-connect/
  server.js
  .env  .env.example  .gitignore  package.json
  config/db.js
  middleware/auth.js
  routes/auth.js  routes/notes.js  routes/admin.js
  events/appEvents.js  events/listeners.js
  socket/chat.js
  public/index.html
```

## Notes

- Passwords are never saved in plain text, only the bcrypt hash.
- Login gives the same error for a wrong email and a wrong password.
- Tokens are stateless, so logout only removes the cookie; an old token stays valid until it expires.
- The role is read from the database on every request, so removing someone's admin role works immediately.
- Change `JWT_SECRET` in `.env` before using this anywhere real.


## Integrated Stitch interface

The original Stitch UI is integrated at `public/index.html` and wired to the existing Express APIs and Socket.IO server. It uses the existing JWT authentication, role-based admin routes, and per-user protected notes routes. Chat messages are delivered live; notes are private to the signed-in account. The four color themes are persisted in the browser.

### First-time setup (Windows PowerShell)

```powershell
npm install
Copy-Item .env.example .env
# Edit .env and set a long random JWT_SECRET
npm start
```

Then visit http://localhost:5000. Sign up with the email configured as `ADMIN_EMAIL` in `.env` to create the first admin account. Other accounts are regular users.

**Security:** `.env`, `node_modules`, and local database contents are excluded from this ZIP. Never commit your real JWT secret. The included `data/db.json` starts empty.
