# Full-stack CRUD interview questions and answers

Questions below cover HTML/browser JavaScript, Node.js/Express, HTTP APIs, validation, CORS, security, and MySQL, with answers tied to this project.

For setup and architecture, see [README.md](./README.md). For schema and SQL details, see [DATABASE.md](./DATABASE.md).

## Project and architecture

### 1. What does CRUD mean?

CRUD means Create, Read, Update, and Delete. This app maps those actions to HTTP `POST`, `GET`, `PUT`, and `DELETE` requests for `/api/users`.

### 2. Describe the request flow through this application.

The form in `index.html` captures input. `script.js` validates browser constraints, creates a JavaScript object, serializes it as JSON, and sends it with `fetch()`. Express parses the JSON; `server.js` validates it again, executes a parameterized MySQL statement through `mysql2/promise`, then returns JSON and an HTTP status. The browser handles the response and updates the same page.

### 3. What role does each layer play?

- **HTML/CSS:** form fields, table, accessible status output, and layout.
- **Browser JavaScript:** client-side checks, API calls, page state, rendering, and interaction.
- **Node.js/Express:** HTTP server, routes, JSON/CORS middleware, backend validation, password hashing, and error responses.
- **MySQL:** durable storage, primary key, required columns, and unique email constraint.

### 4. Why does the project need a Node server instead of opening the HTML directly?

The browser can display a `file://` HTML document, but it cannot use that as the application server or safely make relative API requests to it. Node serves the page at `http://localhost:3000/` and handles the `/api/users` routes. Opening the local file redirects to the server URL, but the server must already be running.

## Browser JavaScript and data handling

### 5. What is the difference between frontend and backend validation?

Frontend validation improves usability: the browser checks required fields, email format, and input lengths before the request. Backend validation is authoritative because clients can bypass or alter browser code. `validateUser()` checks request types, trims and bounds names, normalizes/checks email, and enforces password rules. Database constraints provide an additional integrity layer.

### 6. How is user data serialized for the API?

The frontend reads the controls into a plain object and calls `JSON.stringify(userData)`. It sends that string as the request body with the `Content-Type: application/json` header. Express's `express.json()` middleware parses it into `req.body`.

### 7. How do you prevent cross-site scripting when showing names?

The renderer creates DOM nodes and assigns user-provided strings through `textContent`. It does not concatenate them into `innerHTML`, so strings such as `<script>` are displayed as text instead of being interpreted as markup.

### 8. Where is the frontend data stored?

The currently fetched directory is held in the JavaScript `users` array while the page is open. It is temporary UI state, not persistent browser storage. MySQL stores the durable records. The API does not send password hashes to the page.

### 9. How do conditions and loops support CRUD interactions?

Conditions stop invalid form submission, choose between `POST` and `PUT`, omit a password update when the password is blank, handle API errors, and show an empty-state view. A `for...of` loop renders one table row per user; another loop creates each row's Edit and Delete buttons. `users.find()` locates the selected record, and delete only proceeds after confirmation.

### 10. How does the page handle an API failure?

`requestJson()` handles a failed network connection, invalid JSON, and non-success HTTP statuses. It raises a readable error that the page puts into its accessible `role="status"` element. After a successful mutation, the page fetches the latest list rather than assuming the local copy is authoritative.

## HTTP APIs, Node.js, and Express

### 11. Why use `GET`, `POST`, `PUT`, and `DELETE`?

They express the intent of each operation: retrieve without changing data (`GET`), create (`POST`), replace/update the specified record (`PUT`), and remove (`DELETE`). This makes the API predictable and easy to test.

### 12. What do the API status codes mean here?

- `200`: read, update, or delete succeeded.
- `201`: a record was created.
- `400`: invalid JSON/body/input/ID.
- `404`: the requested user ID does not exist.
- `409`: the email address conflicts with the unique index.
- `413`: request body exceeds 10 KB.
- `500`: unexpected server or database failure.

### 13. What does Express middleware do in this project?

Middleware runs during request handling before a route (or after a route for error handling). `cors()` sets permitted cross-origin response headers, `express.json()` parses and limits request JSON, and the final error middleware maps parsing/database errors to JSON responses.

### 14. What is CORS? Does it secure an API?

CORS (Cross-Origin Resource Sharing) is a browser-enforced policy that controls which web origins may read responses. The project allows its local origins by default and optional exact origins from `CORS_ORIGINS`. CORS does not authenticate users, authorize operations, or stop non-browser clients from calling an API.

### 15. What is the difference between HTTP and HTTPS in this app?

The local development app uses HTTP, for example `http://localhost:3000/`. HTTPS adds TLS encryption and server identity verification. This project does not configure TLS; a deployed application handling real user data should use HTTPS, usually through a correctly configured production web server or reverse proxy.

### 16. Why does the server use environment variables for its port and DB connection?

They let the same code run with different ports and database credentials without hardcoding machine-specific or secret values. `PORT`, `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, and `MYSQL_PASSWORD` are read from the Node process environment.

## MySQL and security

### 17. Why use parameterized SQL?

The application passes values separately to `db.execute()` using `?` placeholders. MySQL treats these values as data rather than executable SQL, which protects against SQL injection and avoids unsafe string concatenation.

### 18. Why is email unique in both application logic and the database?

The table has a unique index on `emailId`, which is the final authority and protects against two concurrent requests inserting the same email. The API translates the resulting `ER_DUP_ENTRY` error into a `409 Conflict` response.

### 19. How are passwords stored?

The backend generates a random salt and derives a hash with Node's `crypto.scrypt`. The salt and hash are persisted; the original password is not returned or needed to list a user. Password hashes are not reversible encryption. The current project does not implement login or password verification.

### 20. Why does an update with an empty password not clear the password?

The UI defines an empty edit password to mean “keep the current password.” The backend adds the password column to its `UPDATE` SQL only when a non-empty new password passes validation and is hashed.

### 21. What is a primary key and why use auto-increment?

A primary key uniquely identifies each row. `id` is the primary key; `AUTO_INCREMENT` lets MySQL generate a distinct ID for inserts, which becomes the record identifier in `/api/users/:id`.

### 22. What is `package.json` used for?

It is the npm manifest: it declares package dependencies and convenient scripts. `npm install` installs dependencies, `npm start` runs `node server.js`, and `npm run check` performs syntax checks. `package-lock.json` records exact resolved package versions. The app uses Express, CORS, and `mysql2`; the manifest also lists a legacy `mysql` dependency that the source code does not import.

## Testing and design trade-offs

### 23. How would you test the API independently of the UI?

Use an HTTP client such as `curl`, Postman, or an automated test to send the same JSON requests to `http://localhost:3000/api/users`. Verify response bodies and status codes for valid input, malformed/invalid input, duplicate emails, missing IDs, and each CRUD operation. Then verify the database state and remove test data.

### 24. What limitations should be addressed before production?

There is no authentication or authorization, and the database account defaults to `root` with an empty password unless configured. The app uses HTTP locally and one DB connection. Production work should add authentication, authorization, HTTPS, secure configuration, a least-privilege DB user, migrations, structured logging, rate limits, tests, and an appropriate connection-pool/lifecycle strategy.
