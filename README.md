# People Desk: Full-stack CRUD application

People Desk is a single-page user directory built with HTML, CSS, browser JavaScript, Node.js, Express, CORS, and MySQL. The application lets you register, read, update, and delete people from the same `index.html` screen. The browser sends JSON requests to the Node.js API; the API validates each request and stores records in MySQL.

Related guides:

- [Database guide](./DATABASE.md) — schema, SQL statements, keys, and persistence.
- [Interview questions and answers](./INTERVIEW_QA.md) — full-stack CRUD and project-specific review questions.

## What the application does

- **Create:** register a person with first name, last name, email (`emailId`), and password.
- **Read:** load or refresh the people directory.
- **Update:** edit a person's name and email, and optionally replace the password.
- **Delete:** delete a person after confirmation.
- Validate user input in the browser and validate API input again on the server.
- Hash new passwords with Node's `scrypt`; do not include passwords in read API results.
- Use parameterized MySQL statements and show API feedback in the page without navigating away.

## Files and responsibilities

| File | Responsibility |
| --- | --- |
| `index.html` | Registration/edit form, directory table, status and empty states. |
| `styles.css` | Responsive visual design, focus styles, and reduced-motion behavior. |
| `script.js` | Form validation, in-memory page state, API calls, DOM rendering, and API error/success feedback. |
| `server.js` | Express setup, CORS and JSON middleware, API routes, validation, password hashing, MySQL connection/schema initialization, and static page routes. |
| `package.json` | Project metadata, dependencies, and npm scripts. |
| `package-lock.json` | Exact dependency tree used by `npm install`. |
| `DATABASE.md` | Detailed schema and SQL guide. |
| `INTERVIEW_QA.md` | Interview practice questions and answers. |

## Requirements

- Node.js 18 or newer and npm.
- MySQL Server running on the computer.
- A MySQL account that can create a database and table.

## Install and run

1. Start MySQL Server.
2. Open Git Bash in the project directory. For this Windows checkout:

   ```bash
   cd /c/Users/HP/CRUD-tasks-using-html-js-Nodejs-MySQL-without-AI
   ```

   In PowerShell, use:

   ```powershell
   Set-Location C:\Users\HP\CRUD-tasks-using-html-js-Nodejs-MySQL-without-AI
   ```

   Run `node server.js` from this folder (the folder containing `server.js`). If you run it from `~`, Node looks for `C:\Users\HP\server.js` and reports `MODULE_NOT_FOUND`.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Configure MySQL if necessary. Defaults are `localhost`, port `3306`, user `root`, and an empty password. For example, in Git Bash:

   ```bash
   export MYSQL_HOST=localhost
   export MYSQL_PORT=3306
   export MYSQL_USER=root
   export MYSQL_PASSWORD='your-mysql-password'
   ```

   In PowerShell:

   ```powershell
   $env:MYSQL_HOST = "localhost"
   $env:MYSQL_PORT = "3306"
   $env:MYSQL_USER = "root"
   $env:MYSQL_PASSWORD = "your-mysql-password"
   ```

   These settings apply to the current terminal session. Do not put database credentials in frontend files or commit real passwords.
5. Start the server:

   ```bash
   node server.js
   ```

   Or use the npm script:

   ```bash
   npm start
   ```

   The server connects to MySQL, creates the `crud tasks` database and `users` table if needed, and then begins listening.
6. Open **http://localhost:3000/** in a browser. Use this URL for the application; do not use a `file://` URL for API calls. Opening `index.html` from disk displays a short message and forwards to `http://localhost:3000/`, but the Node server must already be running. Use **Ctrl+C** in the server terminal to stop it.
7. Check JavaScript syntax with:

   ```bash
   npm run check
   ```

### Host, port, and HTTP

- The Node/Express process is the web server and API server. By default it listens on port **3000**.
- The page and API use **HTTP** locally: `http://localhost:3000/`. `localhost` refers to this computer. The API URL is same-origin relative to the page, for example `/api/users`.
- Port 3000 can be changed with `PORT`, e.g. in PowerShell `$env:PORT = "3001"` and then `node server.js`; browse to `http://localhost:3001/`.
- The app does not set up HTTPS or TLS. For a public production deployment, serve it behind HTTPS and use secure database credentials, least-privilege database access, and an appropriate deployment configuration.
- CORS allows `http://localhost:<PORT>` and `http://127.0.0.1:<PORT>` by default. To allow another frontend origin, set `CORS_ORIGINS` to its exact origin. Multiple origins are comma-separated. A different origin is not granted CORS permission unless configured.

  Git Bash example:

  ```bash
  export CORS_ORIGINS='http://localhost:5500,https://frontend.example.com'
  ```

  PowerShell example:

  ```powershell
  $env:CORS_ORIGINS = "http://localhost:5500,https://frontend.example.com"
  ```

- The server uses one `mysql2` connection created during startup. If MySQL is unavailable or credentials are invalid, startup logs an error and does not start listening.

## How data travels through the application

1. **Capture in HTML:** controls in the `index.html` form have IDs/names `firstname`, `lastname`, `emailId`, and `password`. A user types into the browser's form controls.
2. **Check in the browser:** HTML constraints (`required`, `type="email"`, `minlength`, `maxlength`) are checked by `form.reportValidity()`. JavaScript trims the first name, last name, and email, then creates a plain JavaScript object.
3. **Serialize and send:** `JSON.stringify(userData)` serializes the object into a JSON request body. `fetch()` sends it to the Node server using `Content-Type: application/json`.
4. **Parse and check on the server:** `express.json()` parses JSON bodies (up to 10 KB). The API validates the parsed body again; browser-side validation alone is not trusted.
5. **Transform and persist:** `server.js` normalizes the email to lowercase, hashes the password with a random salt using `scrypt`, and sends values to MySQL with prepared statements (`?` placeholders).
6. **Respond:** Express sends JSON and an HTTP status code. The frontend checks `response.ok`, parses JSON, displays the message, and reloads the directory after a successful change.
7. **Render safely:** The browser stores the retrieved rows in a JavaScript array named `users` for the current page session. `renderUsers()` builds table elements and puts database values into `textContent`. The database, not that in-memory array, is the persistent store.

Example form-to-request logic from `script.js`:

```js
const userData = {
  firstname: document.getElementById("firstname").value.trim(),
  lastname: document.getElementById("lastname").value.trim(),
  emailId: document.getElementById("emailId").value.trim(),
  password: passwordInput.value
};

const isEditing = editingUserId !== null;
const response = await fetch(
  isEditing ? `/api/users/${editingUserId}` : "/api/users",
  {
    method: isEditing ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(userData)
  }
);
```

The code catches connection failures, invalid JSON responses, and non-2xx statuses. It shows messages in the page's `role="status"` element rather than silently ignoring a failed API call.

## Validation and conditions

### Browser checks

- First name, last name, email, and password are required when creating a person.
- Email uses `type="email"`; names and email have maximum lengths in the HTML.
- Password uses a minimum length of 8 and maximum length of 128.
- During update the password is optional: an empty value keeps the current password; a non-empty value must meet server rules.
- `reportValidity()` prevents submission when browser constraints fail.

### Server checks

The `validateUser()` function does the authoritative validation for both `POST` and `PUT`:

- The body must be a JSON object and not an array.
- First and last names must be strings, trimmed, non-empty, and at most 100 characters.
- Email must be a string, is trimmed and lowercased, must pass the server's email-pattern check, and may not exceed 255 characters.
- A create password must be 8–128 characters; an optional update password must also be 8–128 characters.
- `parseUserId()` accepts only a positive integer in a safe JavaScript number range.
- The MySQL unique constraint prevents duplicate email addresses even if two requests arrive close together.
- The JSON parser limits request size to 10 KB. Malformed JSON returns `400`; oversized requests return `413`.

### How `if` conditions and loops control the flow

- `if (!form.reportValidity()) return` stops invalid browser input before a request is sent.
- `isEditing` selects `POST` (create) or `PUT` (update); `editingUserId` is set by the Edit button.
- In the backend `if (error)` returns `400` before running a database query.
- The update route adds a password field to its SQL only when `value.password` is non-empty; otherwise the existing password stays unchanged.
- The backend checks MySQL results to distinguish a missing ID (`404`) from an existing record that already contained the submitted values.
- A `for...of` loop in `renderUsers()` creates one table row for each returned person. A nested action loop creates Edit and Delete buttons for each row.
- `users.find(...)` finds the selected row when an action is clicked. Delete proceeds only if the user confirms the browser dialog.
- The empty-state condition shows the “Your directory is ready” panel when there are no rows.
- Try/catch blocks turn network, JSON, or database failures into an API/page error message. The server error middleware maps duplicate email to `409` and unexpected errors to `500`.

## API routes and frontend interaction

All API routes start with `/api/users`. Requests/responses use JSON.

| Operation | HTTP request | Result |
| --- | --- | --- |
| Read | `GET /api/users` | `{ "data": [ ... ] }`; returns ID, first name, last name, and email (never the password hash). |
| Create | `POST /api/users` | `201` and a message plus the new ID. |
| Update | `PUT /api/users/:id` | `200` and a success message. |
| Delete | `DELETE /api/users/:id` | `200` and a success message. |

The page calls `GET` on startup, after a create/update/delete, and when Refresh is clicked. The Edit button fills the same form; it does not open another HTML page. Delete asks for confirmation first.

Errors use `{ "message": "..." }`. Important status codes: `400` invalid input, `404` unknown user ID, `409` duplicate email, `413` body too large, and `500` unexpected server/database failure. If a browser cannot connect at all, the browser JavaScript displays a connection message; no HTTP response exists in that case.

## What `package.json` does

`package.json` is the project manifest used by npm (it is not a JavaScript source file). It identifies the project and declares dependencies and commands. This excerpt shows the fields relevant to running and understanding the application:

```json
{
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "check": "node --check server.js && node --check script.js"
  },
  "dependencies": {
    "cors": "^2.8.6",
    "express": "^5.3.0",
    "mysql2": "^3.27.0"
  }
}
```

- `dependencies` declare packages needed by the running application. Express handles HTTP routes/middleware; CORS controls cross-origin browser permission; `mysql2/promise` provides Promise-based MySQL access.
- The checked-in `package.json` also currently lists the older `mysql` package. The application source does **not** import it; database operations use `mysql2/promise`.
- `scripts.start` makes `npm start` run the same backend as `node server.js`.
- `scripts.check` checks JavaScript syntax without starting a server or connecting to MySQL.
- `main` names the backend entry point for tools that inspect the package.
- `package-lock.json` records exact resolved versions so installs are reproducible. Run `npm install` after cloning to install dependencies described by these files. Do not manually edit the lockfile.

## Security and practical limitations

- Passwords are never returned by `GET /api/users`. New/updated passwords are stored as salted `scrypt` hashes; the original password is not stored for those writes.
- The database table may contain older rows created by an earlier application version that stored passwords as plain text. Creating a table with `IF NOT EXISTS` does not convert existing rows. Review/migrate or remove such legacy records before using real personal data.
- This demo has no login, session management, or authentication/authorization. Anyone who can reach the API can potentially modify its records. Do not expose it publicly without adding appropriate authentication and production security controls.
- CORS is a browser permission mechanism, not user authentication or an API firewall.

## Troubleshooting

- **`Cannot find module 'C:\Users\HP\server.js'`** — The terminal is in your home folder. `cd` to the project folder above, then run `node server.js`.
- **`Cannot GET /`** — Start the current `node server.js` from the project directory. If an old server is already using the port, stop that server with **Ctrl+C** and restart this project's server.
- **`ERR_CONNECTION_REFUSED`** — The server is not running on the port in the URL. Start it and check the startup message.
- **MySQL connection or access error** — Start MySQL Server and verify host, port, username, password, and database-creation permissions.
- **Port 3000 already in use** — Stop the existing server or set `PORT` to a free port, then open that port in the browser.
- **CORS error from a separately hosted frontend** — Add its exact origin to `CORS_ORIGINS`; keep the frontend and API on the same origin when possible.
- **A direct `file://` open fails** — Start Node first; the file page forwards to `http://localhost:3000/`. If `PORT` was changed, browse directly to that port instead.
